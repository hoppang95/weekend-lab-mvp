"""Single-owner password authentication backed by opaque Redis sessions."""
from __future__ import annotations

import hashlib
import hmac
import ipaddress
import secrets
from dataclasses import dataclass

from api.lib.config import ProductionConfig

SESSION_TTL = 8 * 60 * 60


@dataclass(frozen=True)
class AuthenticatedOwner:
    username: str


@dataclass(frozen=True)
class LoginResult:
    status: int
    authenticated: bool
    session_id: str | None = None
    cookie: str | None = None


class AuthService:
    def __init__(self, config: ProductionConfig, redis):
        self.config = config
        self.redis = redis

    @staticmethod
    def client_ip(value: str | None) -> str | None:
        if not value or ',' in value:
            return None
        try:
            return str(ipaddress.ip_address(value.strip()))
        except ValueError:
            return None

    @staticmethod
    def _hash(value: str) -> str:
        return hashlib.sha256(value.encode('utf-8')).hexdigest()

    def _session_key(self, session_id: str) -> str:
        return f'weekend:session:{self._hash(session_id)}'

    @staticmethod
    def _parse_password(value: str):
        try:
            algorithm, params, salt, digest = value.split('$')
            parts = dict(part.split('=', 1) for part in params.split(','))
            if algorithm != 'scrypt' or set(parts) != {'n', 'r', 'p'}:
                raise ValueError()
            return int(parts['n']), int(parts['r']), int(parts['p']), bytes.fromhex(salt), bytes.fromhex(digest)
        except (ValueError, TypeError):
            raise ValueError('invalid password configuration') from None

    def _matches(self, credentials: object) -> bool:
        if not isinstance(credentials, dict) or set(credentials) != {'username', 'password'}:
            return False
        username, password = credentials['username'], credentials['password']
        if not isinstance(username, str) or not isinstance(password, str):
            return False
        try:
            valid = 0 < len(password.encode('utf-8')) <= 256 and 1 <= len(username) <= 64
            n, r, p, salt, expected = self._parse_password(self.config.owner_password_scrypt)
            actual = hashlib.scrypt(password.encode('utf-8'), salt=salt, n=n, r=r, p=p, dklen=32)
            return bool(valid and hmac.compare_digest(username, self.config.owner_username) and hmac.compare_digest(actual, expected))
        except (UnicodeEncodeError, ValueError):
            return False

    @staticmethod
    def _cookie(session_id: str | None) -> str:
        return ('__Host-weekend_session=' + (session_id or '') + '; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=' + str(SESSION_TTL if session_id else 0))

    def clear_cookie(self) -> str:
        return self._cookie(None)

    def current(self, session_id: str | None) -> AuthenticatedOwner | None:
        if not isinstance(session_id, str) or not session_id:
            return None
        username = self.redis.get(self._session_key(session_id))
        return AuthenticatedOwner(username) if username == self.config.owner_username else None

    def login(self, credentials: object, client_ip: str | None, origin: str | None) -> LoginResult:
        if not isinstance(origin, str) or not hmac.compare_digest(origin, self.config.public_origin):
            return LoginResult(403, False)
        owner_attempts = self.redis.increment('weekend:login:owner', 60)
        ip_attempts = self.redis.increment(f'weekend:login:ip:{client_ip}', 60) if client_ip else 0
        if owner_attempts > 5 or ip_attempts > 10:
            return LoginResult(429, False)
        if not self._matches(credentials):
            return LoginResult(401, False)
        previous = self.redis.get('weekend:owner:active-session')
        if previous:
            self.redis.delete(f'weekend:session:{previous}')
        session_id = secrets.token_urlsafe(32)
        session_hash = self._hash(session_id)
        self.redis.set(f'weekend:session:{session_hash}', self.config.owner_username, ex=SESSION_TTL)
        self.redis.set('weekend:owner:active-session', session_hash, ex=SESSION_TTL)
        return LoginResult(200, True, session_id, self._cookie(session_id))

    def logout(self, session_id: str | None) -> None:
        if not session_id:
            return
        session_hash = self._hash(session_id)
        self.redis.delete(f'weekend:session:{session_hash}')
        if self.redis.get('weekend:owner:active-session') == session_hash:
            self.redis.delete('weekend:owner:active-session')
