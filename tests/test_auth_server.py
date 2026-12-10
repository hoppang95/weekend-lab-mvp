"""Isolated authentication contracts; never use the user's private config."""
import hashlib
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from unittest.mock import patch
import ai_server

FIXTURE_PASSWORD = 'synthetic-fixture-only-not-user-account'

def config_file(directory, mode='development'):
    p = Path(directory) / 'auth.json'
    salt = os.urandom(16)
    p.write_text(json.dumps({'version': 1, 'mode': mode, 'username': 'test010', 'password': {
        'algorithm': 'scrypt', 'n': 16384, 'r': 8, 'p': 1, 'salt': salt.hex(),
        'digest': hashlib.scrypt(FIXTURE_PASSWORD.encode(), salt=salt, n=16384, r=8, p=1, dklen=32).hex()}}))
    p.chmod(0o600)
    return str(p)

class AuthHTTPTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.env = patch.dict(os.environ, WEEKEND_ENV='development', WEEKEND_AUTH_FILE=config_file(self.tmp.name))
        self.env.start()
        self.server = ai_server.create_server(port=0, api_key='synthetic-provider-sentinel')
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.origin = f'http://127.0.0.1:{self.server.server_port}'
    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join()
        self.env.stop(); self.tmp.cleanup()
    def request(self, path, data=None, cookie=None, **extra):
        c = HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)
        headers = {'Origin': self.origin, 'Content-Type': 'application/json', **extra}
        if cookie: headers['Cookie'] = cookie
        c.request('POST' if data is not None else 'GET', path, json.dumps(data) if data is not None else None, headers)
        r = c.getresponse(); result = r.status, dict(r.getheaders()), r.read().decode(); c.close(); return result
    def login(self, password=FIXTURE_PASSWORD, username='test010'):
        return self.request('/api/auth/login', {'username': username, 'password': password})
    def test_anonymous_boundary_no_upstream(self):
        with patch.object(ai_server, 'request_provider') as provider, patch.object(ai_server.missions, 'request_provider') as mission:
            self.assertIn('current-password', self.request('/')[2])
            status, _, login_body = self.request('/login.html')
            self.assertEqual(status, 200)
            self.assertIn('current-password', login_body)
            for path in ['/api/provider', '/api/recommend', '/api/missions']:
                self.assertEqual(self.request(path, {} if path != '/api/provider' else None)[0], 401)
            provider.assert_not_called(); mission.assert_not_called()
    def test_login_rotation_logout_and_no_store(self):
        self.assertEqual(self.login('incorrect')[0], 401)
        status, headers, body = self.login(); self.assertEqual(status, 200)
        cookie = headers['Set-Cookie'].split(';')[0]
        self.assertIn('HttpOnly', headers['Set-Cookie']); self.assertIn('SameSite=Strict', headers['Set-Cookie'])
        self.assertEqual(headers['Cache-Control'], 'no-store'); self.assertNotIn(cookie, body)
        self.assertEqual(self.request('/api/provider', cookie=cookie)[0], 200)
        second = self.login()[1]['Set-Cookie'].split(';')[0]
        self.assertEqual(self.request('/api/provider', cookie=cookie)[0], 401)
        self.assertEqual(self.request('/api/auth/logout', {}, cookie=second)[0], 200)
        self.assertEqual(self.request('/api/provider', cookie=second)[0], 401)
    def test_host_origin_bounds_and_generic_failures(self):
        self.assertEqual(self.request('/', Host='attacker.invalid')[0], 403)
        self.assertEqual(self.request('/api/auth/login', {}, Origin='null')[0], 403)
        a = self.login('bad')[2]; b = self.login('bad', 'unknown')[2]; self.assertEqual(a, b)
        self.assertEqual(self.login('x' * 257)[0], 400)
        self.assertEqual(self.request('/auth_server.py')[0], 404)
    def test_account_admission_varied_names_and_forwarding(self):
        for i in range(5): self.assertEqual(self.login('bad', str(i))[0], 401)
        status, headers, _ = self.request('/api/auth/login', {'username': 'other', 'password': 'bad'}, **{'X-Forwarded-For': '1.2.3.4'})
        self.assertEqual(status, 429); self.assertIn('Retry-After', headers)
    def test_revoked_inflight_provider_result_is_not_delivered(self):
        cookie = self.login()[1]['Set-Cookie'].split(';')[0]
        def revoked(*args):
            with self.server.auth.lock: self.server.auth.session = None
            return {'synthetic': 'late result'}
        with patch.object(ai_server, 'request_provider', side_effect=revoked):
            status, _, body = self.request('/api/recommend', {'mode':'initial','entries':[],'policyVersion':3,'excludedHobbies':[]}, cookie=cookie)
        self.assertEqual(status, 401)
        self.assertNotIn('late result', body)
    def test_public_assets_and_minimal_status_never_expose_fixture_secrets(self):
        for path in ai_server.STATIC:
            status, _, body = self.request(path)
            self.assertEqual(status, 200)
            self.assertNotIn(FIXTURE_PASSWORD, body)
            self.assertNotIn('synthetic-provider-sentinel', body)
            self.assertNotIn(self.server.auth.config['password']['digest'], body)
        self.assertEqual(json.loads(self.request('/api/auth/session')[2]), {'authenticated': False})
        cookie = self.login()[1]['Set-Cookie'].split(';')[0]
        self.assertEqual(json.loads(self.request('/api/auth/session', cookie=cookie)[2]), {'authenticated': True, 'username': 'test010'})
    def test_absolute_expiry(self):
        cookie = self.login()[1]['Set-Cookie'].split(';')[0]
        with patch('auth_server.time.monotonic', return_value=10**12):
            self.assertEqual(self.request('/api/provider', cookie=cookie)[0], 401)

class ConfigTests(unittest.TestCase):
    def test_missing_mode_and_private_config_fail_closed(self):
        with tempfile.TemporaryDirectory() as directory:
            p = config_file(directory)
            with patch.dict(os.environ, WEEKEND_AUTH_FILE=p, WEEKEND_ENV=''):
                with self.assertRaises(ValueError): ai_server.create_server(port=0)
            with patch.dict(os.environ, WEEKEND_AUTH_FILE=p, WEEKEND_ENV='production'):
                with self.assertRaises(ValueError): ai_server.create_server(port=0)
            Path(p).chmod(0o644)
            with patch.dict(os.environ, WEEKEND_AUTH_FILE=p, WEEKEND_ENV='development'):
                with self.assertRaises(ValueError): ai_server.create_server(port=0)
