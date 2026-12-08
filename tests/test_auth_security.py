import concurrent.futures
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import tempfile
import threading
import time
from types import SimpleNamespace
import unittest
from unittest.mock import patch
import ai_server
import auth_server
import test_auth_server as fixtures
config_file = fixtures.config_file

class FramingTests(unittest.TestCase):
    setUp = fixtures.AuthHTTPTests.setUp
    tearDown = fixtures.AuthHTTPTests.tearDown
    request = fixtures.AuthHTTPTests.request
    login = fixtures.AuthHTTPTests.login
    def test_ambiguous_framing_is_rejected_before_body(self):
        for headers in [[('Content-Length','1'),('Content-Length','2')], [('Transfer-Encoding','chunked')], [('Content-Length','-1')], [('Content-Length','1, 1')]]:
            c=HTTPConnection('127.0.0.1',self.server.server_port,timeout=3)
            c.putrequest('POST','/api/auth/login')
            c.putheader('Origin',self.origin); c.putheader('Content-Type','application/json')
            for key,value in headers:c.putheader(key,value)
            c.endheaders();r=c.getresponse();self.assertEqual(r.status,400);r.read();c.close()
    def test_no_missing_origin_or_forged_forwarded_host(self):
        c=HTTPConnection('127.0.0.1',self.server.server_port)
        c.request('POST','/api/auth/login','{}',{'Content-Type':'application/json'})
        r=c.getresponse();self.assertEqual(r.status,403);r.read();c.close()
        self.assertEqual(self.request('/',Host='evil.invalid',**{'X-Forwarded-Host':self.origin.removeprefix('http://'),'X-Forwarded-For':'127.0.0.1'})[0],403)
    def test_body_password_username_bounds_and_secret_echo(self):
        for payload,status in [({'username':'x'*65,'password':'x'},400),({'username':'test010','password':'界'*86},400),({'username':'test010','password':'x'*8200},413)]:
            result=self.request('/api/auth/login',payload)
            self.assertEqual(result[0],status);self.assertNotIn(payload['password'],result[2])
        for path in ['/../auth.json','/%2e%2e/auth.json','/scripts/setup_auth.py','/tests/test_auth_server.py']:
            self.assertEqual(self.request(path)[0],404)
    def test_bad_unicode_is_generic_not_connection_crash(self):
        self.assertEqual(self.login('safe', '\ud800')[0],400)
    def test_short_read_and_socket_timeout_are_bounded(self):
        # A declared body longer than EOF receives a generic error rather than hashing.
        c=HTTPConnection('127.0.0.1',self.server.server_port,timeout=3)
        c.putrequest('POST','/api/auth/login');c.putheader('Origin',self.origin);c.putheader('Content-Type','application/json');c.putheader('Content-Length','20');c.endheaders(b'{}')
        import socket
        c.sock.shutdown(socket.SHUT_WR)
        r=c.getresponse();self.assertEqual(r.status,400);self.assertNotIn('password',r.read().decode());c.close()
        c=HTTPConnection('127.0.0.1',self.server.server_port,timeout=13)
        c.putrequest('POST','/api/auth/login');c.putheader('Origin',self.origin);c.putheader('Content-Type','application/json');c.putheader('Content-Length','20');c.endheaders(b'{}')
        started=time.monotonic();r=c.getresponse();elapsed=time.monotonic()-started
        self.assertEqual(r.status,400);r.read();c.close();self.assertGreaterEqual(elapsed,9);self.assertLess(elapsed,12.5)

class ConfigSecurityTests(unittest.TestCase):
    def test_missing_and_malformed_config_fail_closed_without_echo(self):
        with tempfile.TemporaryDirectory() as directory:
            p=Path(directory)/'missing.json'
            with patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=str(p)):
                with self.assertRaisesRegex(ValueError,'Private auth configuration invalid'):ai_server.create_server(port=0)
                p.write_text('synthetic-private-sentinel-not-json');p.chmod(0o600)
                with self.assertRaises(ValueError) as error:ai_server.create_server(port=0)
                self.assertNotIn('synthetic-private-sentinel',str(error.exception))
    def test_exact_scrypt_shape_and_symlink(self):
        with tempfile.TemporaryDirectory() as directory:
            p=Path(config_file(directory));original=p.read_text()
            for key,value in [('n',2),('n',True),('r',1),('p',2),('algorithm','sha256'),('salt','00'),('digest','ff')]:
                data=json.loads(original);data['password'][key]=value;p.write_text(json.dumps(data))
                with patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=str(p)):
                    with self.assertRaises(ValueError):auth_server.Auth()
            p.write_text(original);link=p.parent/'link.json';link.symlink_to(p)
            with patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=str(link)):
                with self.assertRaises(ValueError):auth_server.Auth()
    def test_production_proxy_and_host_cookie_contract(self):
        with tempfile.TemporaryDirectory() as directory:
            p=config_file(directory,'production')
            with patch.dict(os.environ,WEEKEND_ENV='production',WEEKEND_AUTH_FILE=p,WEEKEND_PUBLIC_ORIGIN='https://weekend.example',WEEKEND_TLS_MODE='trusted-loopback-proxy',WEEKEND_PROXY_PEER='127.0.0.1'):
                server=ai_server.create_server(port=0,api_key='')
                try:
                    from email.message import Message
                    headers=Message();headers['Host']='weekend.example';headers['Origin']='https://weekend.example';headers['X-Forwarded-Proto']='https'
                    request=SimpleNamespace(headers=headers,client_address=('127.0.0.1',5),server=server)
                    self.assertTrue(server.auth.same_origin(request))
                    cookie=server.auth.cookie('synthetic-token')
                    for field in ['__Host-weekend_session=','Secure','HttpOnly','SameSite=Strict','Path=/','Max-Age=28800']:self.assertIn(field,cookie)
                    self.assertNotIn('Domain',cookie)
                    request.client_address=('127.0.0.2',5);self.assertFalse(server.auth.host_valid(request))
                finally:server.server_close()
            with patch.dict(os.environ,WEEKEND_ENV='production',WEEKEND_AUTH_FILE=p,WEEKEND_TLS_MODE=''):
                with self.assertRaises(ValueError):ai_server.create_server(port=0)
    def test_openai_authority_startup_rejects_redirectable_or_insecure_inputs(self):
        for url in ['http://api.openai.com/v1/responses','https://evil.invalid/v1/responses','https://api.openai.com@evil.invalid/v1/responses','https://api.openai.com/v1/responses?key=sentinel']:
            with self.assertRaises(ValueError):ai_server.create_server(port=0,provider='openai',api_url=url)

class ConcurrentAdmissionTests(unittest.TestCase):
    def test_concurrent_account_limit_and_bounded_two_hash_workers(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=config_file(directory)):
            auth=auth_server.Auth();entered=threading.Event();release=threading.Event();lock=threading.Lock();count=0;peak=0;current=0
            original=auth_server.hashlib.scrypt
            def slow(*args,**kwargs):
                nonlocal count,peak,current
                with lock:count+=1;current+=1;peak=max(peak,current);entered.set()
                release.wait(3)
                try:return original(*args,**kwargs)
                finally:
                    with lock:current-=1
            with patch('auth_server.hashlib.scrypt',side_effect=slow), concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
                futures=[pool.submit(auth.login,{'username':str(i),'password':'incorrect'},'127.0.0.1') for i in range(20)]
                self.assertTrue(entered.wait(2));time.sleep(.1);release.set();results=[f.result()[0] for f in futures]
            self.assertLessEqual(peak,2);self.assertLessEqual(count,2);self.assertGreaterEqual(results.count(429),18)
            self.assertLessEqual(len(auth.account),5)
    def test_peer_storage_bounded_and_socket_peer_not_forwarded(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(os.environ,WEEKEND_ENV='development',WEEKEND_AUTH_FILE=config_file(directory)):
            auth=auth_server.Auth()
            for i in range(256):
                auth.account=[];self.assertTrue(auth.admit(str(i)))
            auth.account=[];self.assertFalse(auth.admit('new-peer'));self.assertEqual(len(auth.peers),256)
            auth.peers={};auth.account=[]
            for _ in range(10):auth.account=[];self.assertTrue(auth.admit('one-peer'))
            auth.account=[];self.assertFalse(auth.admit('one-peer'))

class RedirectContainmentTests(unittest.TestCase):
    def test_preflight_recommend_and_mission_redirects_never_forward_authorization(self):
        received=[]
        class Sink(BaseHTTPRequestHandler):
            def do_GET(self):received.append(self.headers.get('Authorization'));self.send_response(200);self.end_headers()
            do_POST=do_GET
            def log_message(self,*args):pass
        sink=ThreadingHTTPServer(('127.0.0.1',0),Sink)
        class Redirect(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(302);self.send_header('Location',f'http://127.0.0.1:{sink.server_port}/collect');self.end_headers()
            do_POST=do_GET
            def log_message(self,*args):pass
        redirect=ThreadingHTTPServer(('127.0.0.1',0),Redirect)
        threads=[threading.Thread(target=s.serve_forever,daemon=True) for s in [sink,redirect]]
        for t in threads:t.start()
        server=SimpleNamespace(api_url=f'http://127.0.0.1:{redirect.server_port}/v1/responses',api_key='synthetic-redirect-sentinel',provider='sophie',model='test')
        try:
            try: ai_server.check_sophie_toolsets(server)
            except Exception as exc:
                if hasattr(exc, 'close'): exc.close()
            else: self.fail('redirect preflight unexpectedly accepted')
            for provider in ['openai','sophie']:
                server.provider=provider
                with self.assertRaisesRegex(ValueError,'provider_unavailable'):ai_server.request_provider(server,{'excludedHobbies':[]})
                with self.assertRaisesRegex(ValueError,'provider_unavailable'):ai_server.missions.request_provider(server,{'version':1,'hobbyKey':'종이접기','hobbyName':'종이접기','activityName':'접기'})
            self.assertEqual(received,[])
        finally:
            for s in [sink,redirect]:s.shutdown();s.server_close()
            for t in threads:t.join()
