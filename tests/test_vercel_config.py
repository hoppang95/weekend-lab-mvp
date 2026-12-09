"""Vercel runtime configuration contract."""
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

try:
    from api.index import app
    from api.lib.config import ConfigError, production
    from api.lib.http import json_response
except ImportError:
    app = None
    ConfigError = Exception
    production = None
    json_response = None


class VercelConfigurationTests(unittest.TestCase):
    def production_env(self, **overrides):
        values = {
            'VERCEL_ENV': 'production',
            'WEEKEND_PUBLIC_ORIGIN': 'https://weekend.example.com',
            'OPENAI_API_KEY': 'test-key',
            'OPENAI_MODEL': 'gpt-4o-mini',
            'WEEKEND_OWNER_USERNAME': 'owner',
            'WEEKEND_OWNER_PASSWORD_SCRYPT': 'scrypt$n=16384,r=8,p=1$salt$digest',
            'WEEKEND_SESSION_SECRET': 'x' * 32,
            'DATABASE_URL': 'postgresql://example',
            'UPSTASH_REDIS_REST_URL': 'https://example.upstash.io',
            'UPSTASH_REDIS_REST_TOKEN': 'test-token',
            'WEEKEND_AI_DAILY_REQUEST_LIMIT': '4',
            'WEEKEND_AI_MONTHLY_TOKEN_LIMIT': '50000',
        }
        values.update(overrides)
        return values

    def test_preview_has_unavailable_response_without_production_secrets(self):
        self.assertIsNotNone(app)
        with TestClient(app) as client:
            response = client.get('/api/auth/session')
        self.assertEqual(response.status_code, 503)
        self.assertEqual(response.json(), {'error': 'preview_unavailable'})
        self.assertEqual(response.headers['Cache-Control'], 'no-store')

    def test_production_config_rejects_missing_or_non_https_public_origin(self):
        self.assertIsNotNone(production)
        with patch.dict(os.environ, self.production_env(WEEKEND_PUBLIC_ORIGIN='http://weekend.example.com'), clear=True):
            with self.assertRaises(ConfigError):
                production()
        with patch.dict(os.environ, self.production_env(WEEKEND_PUBLIC_ORIGIN='https://weekend.example.com/path'), clear=True):
            with self.assertRaises(ConfigError):
                production()
        with patch.dict(os.environ, self.production_env(WEEKEND_SESSION_SECRET='too-short'), clear=True):
            with self.assertRaises(ConfigError):
                production()

    def test_api_response_has_no_store_and_nosniff_headers(self):
        self.assertIsNotNone(json_response)
        response = json_response(201, {'ok': True})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.headers['Cache-Control'], 'no-store')
        self.assertEqual(response.headers['X-Content-Type-Options'], 'nosniff')
        self.assertEqual(response.body, b'{"ok":true}')


if __name__ == '__main__':
    unittest.main()
