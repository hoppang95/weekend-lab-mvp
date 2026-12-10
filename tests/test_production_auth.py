"""Production one-owner authentication contracts without real Redis credentials."""
import hashlib
import json
import os
import unittest
from dataclasses import replace
from unittest.mock import patch

from fastapi.testclient import TestClient

try:
    from api.index import app
    from api.lib.auth import AuthService
    from api.lib.config import ProductionConfig
    from api.routes.auth import get_auth_service
except ImportError:
    app = AuthService = ProductionConfig = get_auth_service = None


class FakeRedis:
    def __init__(self):
        self.values = {}
        self.expiries = {}

    def get(self, key):
        return self.values.get(key)

    def set(self, key, value, ex=None):
        self.values[key] = value
        self.expiries[key] = ex

    def delete(self, key):
        self.values.pop(key, None)
        self.expiries.pop(key, None)

    def increment(self, key, ex):
        value = int(self.values.get(key, 0)) + 1
        self.set(key, str(value), ex)
        return value


def password_record(password):
    salt = bytes(range(16))
    digest = hashlib.scrypt(password.encode('utf-8'), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f'scrypt$n=16384,r=8,p=1${salt.hex()}${digest.hex()}'


class ProductionAuthTests(unittest.TestCase):
    def setUp(self):
        self.config = ProductionConfig(
            public_origin='https://weekend.example.com', openai_model='gpt-4o-mini', owner_username='owner',
            owner_password_scrypt=password_record('synthetic-owner-password'), session_secret='x' * 32,
            database_url='postgresql://example', redis_url='https://redis.example', redis_token='token',
            ai_daily_request_limit=4, ai_monthly_token_limit=50000,
        )
        self.redis = FakeRedis()
        self.auth = AuthService(self.config, self.redis)

    def test_login_rotates_single_redis_session_and_sets_host_cookie(self):
        first = self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, '203.0.113.5', self.config.public_origin)
        second = self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, '203.0.113.5', self.config.public_origin)
        self.assertTrue(first.authenticated)
        self.assertTrue(second.authenticated)
        self.assertNotEqual(first.session_id, second.session_id)
        self.assertIsNone(self.auth.current(first.session_id))
        self.assertEqual(self.auth.current(second.session_id).username, 'owner')
        self.assertIn('__Host-weekend_session=', second.cookie)
        self.assertIn('Secure', second.cookie)
        self.assertIn('HttpOnly', second.cookie)
        self.assertIn('SameSite=Strict', second.cookie)

    def test_logout_revokes_server_session_before_expiring_cookie(self):
        result = self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, '203.0.113.5', self.config.public_origin)
        self.auth.logout(result.session_id)
        self.assertIsNone(self.auth.current(result.session_id))
        self.assertEqual(self.auth.clear_cookie(), '__Host-weekend_session=; Path=/; HttpOnly; SameSite=Strict; Secure; Max-Age=0')

    def test_login_enforces_owner_and_trusted_single_forwarded_ip_limits(self):
        for _ in range(5):
            self.assertFalse(self.auth.login({'username': 'wrong', 'password': 'wrong'}, '203.0.113.5', self.config.public_origin).authenticated)
        self.assertEqual(self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, '203.0.113.5', self.config.public_origin).status, 429)
        self.assertEqual(self.auth.client_ip('203.0.113.5'), '203.0.113.5')

    def test_malformed_or_multi_value_forwarded_ip_is_not_trusted(self):
        self.assertIsNone(self.auth.client_ip('203.0.113.5, 198.51.100.1'))
        self.assertIsNone(self.auth.client_ip('not-an-ip'))
        self.assertIsNone(self.auth.client_ip(''))

    def test_login_rejects_non_owner_origin_before_storing_a_session(self):
        result = self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, '203.0.113.5', 'https://evil.example')
        self.assertEqual(result.status, 403)
        self.assertFalse(result.authenticated)
        self.assertEqual(self.redis.values, {})

    def test_auth_responses_are_no_store_and_generic_on_invalid_credentials(self):
        self.assertIsNotNone(app)
        app.dependency_overrides[get_auth_service] = lambda: self.auth
        try:
            with TestClient(app) as client:
                response = client.post('/api/auth/login', headers={'Origin': self.config.public_origin}, json={'username': 'wrong', 'password': 'wrong'})
                self.assertEqual(response.status_code, 401)
                self.assertEqual(response.json(), {'error': 'login_failed'})
                self.assertEqual(response.headers['Cache-Control'], 'no-store')
                self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
        finally:
            app.dependency_overrides.clear()


if __name__ == '__main__':
    unittest.main()
