"""Single-account authentication. No credentials or tokens are logged."""
import hashlib
import hmac
import json
import os
import re
import secrets
import stat
import threading
import time
from http.cookies import SimpleCookie, CookieError
from pathlib import Path
from urllib.parse import urlsplit

TTL = 8 * 60 * 60

def password_record(password):
    salt = secrets.token_bytes(16)
    return {'algorithm': 'scrypt', 'n': 16384, 'r': 8, 'p': 1, 'salt': salt.hex(),
            'digest': hashlib.scrypt(password.encode('utf-8'), salt=salt, n=16384, r=8, p=1, dklen=32).hex()}

def load_config():
    mode = os.environ.get('WEEKEND_ENV')
    if mode not in {'development', 'production'}:
        raise ValueError('Set WEEKEND_ENV to development or production explicitly')
    path = Path(os.environ.get('WEEKEND_AUTH_FILE', str(Path.home() / '.local/share/weekend-lab/auth.json')))
    try:
        # O_NOFOLLOW plus fstat avoids a check/open symlink race.
        fd = os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK)
        with os.fdopen(fd) as stream:
            info = os.fstat(stream.fileno())
            if not stat.S_ISREG(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600 or info.st_uid != os.getuid() or info.st_size > 8192:
                raise ValueError()
            config = json.load(stream)
        p = config['password']
        if (type(config['version']) is not int or config['version'] != 1 or config['mode'] not in {'development', 'production'} or
            (mode == 'production' and config['mode'] != 'production') or
            not isinstance(config['username'], str) or not 1 <= len(config['username']) <= 64 or
            p['algorithm'] != 'scrypt' or any(type(p[k]) is not int or p[k] != v for k, v in [('n', 16384), ('r', 8), ('p', 1)]) or
            not isinstance(p['salt'], str) or not re.fullmatch('[0-9a-fA-F]{32}', p['salt']) or
            not isinstance(p['digest'], str) or not re.fullmatch('[0-9a-fA-F]{64}', p['digest'])):
            raise ValueError()
    except (OSError, ValueError, KeyError, TypeError):
        raise ValueError('Private auth configuration invalid; provision with scripts/setup_auth.py (owner-only 0600, no symlink)') from None
    return mode, config

class Auth:
    def __init__(self):
        self.mode, self.config = load_config()
        self.origin = None
        self.proxy_peer = None
        if self.mode == 'production':
            self.origin = os.environ.get('WEEKEND_PUBLIC_ORIGIN', '')
            parts = urlsplit(self.origin)
            self.proxy_peer = os.environ.get('WEEKEND_PROXY_PEER')
            if (parts.scheme != 'https' or not parts.hostname or parts.username or parts.password or
                parts.path or parts.query or parts.fragment or self.origin != 'https://' + parts.netloc or
                os.environ.get('WEEKEND_TLS_MODE') != 'trusted-loopback-proxy' or self.proxy_peer != '127.0.0.1'):
                raise ValueError('Production requires canonical WEEKEND_PUBLIC_ORIGIN HTTPS and trusted-loopback-proxy TLS mode/127.0.0.1 proxy peer')
        self.cookie_name = '__Host-weekend_session' if self.mode == 'production' else 'weekend_session'
        self.lock = threading.Lock()
        self.work = threading.BoundedSemaphore(2)
        self.account = []
        self.peers = {}
        self.session = None
    def host_valid(self, request):
        hosts = request.headers.get_all('Host', [])
        if len(hosts) != 1: return False
        if self.mode == 'development':
            return hosts[0] in {f'127.0.0.1:{request.server.server_port}', f'localhost:{request.server.server_port}'}
        return (hosts[0] == urlsplit(self.origin).netloc and request.client_address[0] == self.proxy_peer and
                request.headers.get_all('X-Forwarded-Proto', []) == ['https'])
    def same_origin(self, request):
        expected = self.origin if self.mode == 'production' else 'http://' + request.headers.get('Host', '')
        return self.host_valid(request) and request.headers.get_all('Origin', []) == [expected]
    def token(self, request):
        try:
            cookie = SimpleCookie(); cookie.load(request.headers.get('Cookie', ''))
            token = cookie[self.cookie_name].value
            if not re.fullmatch('[A-Za-z0-9_-]{43}', token): return None
            return hashlib.sha256(token.encode()).digest()
        except (KeyError, CookieError): return None
    def authenticated(self, request):
        token = self.token(request)
        with self.lock:
            if self.session and time.monotonic() >= self.session[1]: self.session = None
            return bool(token and self.session and hmac.compare_digest(token, self.session[0]))
    def admit(self, peer):
        now = time.monotonic()
        with self.lock:
            self.account = [t for t in self.account if now - t < 60]
            self.peers = {p: [t for t in ts if now-t < 60] for p, ts in self.peers.items() if ts and now-ts[-1] < 60}
            if len(self.account) >= 5 or len(self.peers.get(peer, [])) >= 10 or (peer not in self.peers and len(self.peers) >= 256): return False
            self.account.append(now); self.peers.setdefault(peer, []).append(now)
            return True
    def login(self, data, peer):
        if (not isinstance(data, dict) or set(data) != {'username', 'password'} or
            not isinstance(data['username'], str) or not 1 <= len(data['username']) <= 64 or
            not isinstance(data['password'], str)):
            return 400, None
        try:
            data['username'].encode('utf-8')
            valid = 0 < len(data['password'].encode('utf-8')) <= 256
        except UnicodeEncodeError: valid = False
        if not valid: return 400, None
        if not self.admit(peer) or not self.work.acquire(blocking=False): return 429, None
        try:
            p = self.config['password']
            digest = hashlib.scrypt(data['password'].encode(), salt=bytes.fromhex(p['salt']), n=16384, r=8, p=1, dklen=32)
            matched = hmac.compare_digest(digest, bytes.fromhex(p['digest']))
            username = hmac.compare_digest(data['username'].encode(), self.config['username'].encode())
            if not (matched and username): return 401, None
            token = secrets.token_urlsafe(32)
            with self.lock: self.session = (hashlib.sha256(token.encode()).digest(), time.monotonic() + TTL)
            return 200, token
        finally: self.work.release()
    def logout(self, request):
        token = self.token(request)
        with self.lock:
            if self.session and token and hmac.compare_digest(token, self.session[0]): self.session = None
    def cookie(self, token=None):
        return (f'{self.cookie_name}={token or ""}; Path=/; HttpOnly; SameSite=Strict; Max-Age={TTL if token else 0}' +
                ('; Secure' if self.mode == 'production' else ''))
