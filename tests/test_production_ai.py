"""Production OpenRouter route contracts; external network calls are never made."""
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from api.index import app


class ProductionAIRouteTests(unittest.TestCase):
    def production_env(self):
        return {
            'VERCEL_ENV': 'production',
            'WEEKEND_PUBLIC_ORIGIN': 'https://weekend.example.com',
            'OPENROUTER_API_KEY': 'test-key',
            'OPENROUTER_MODEL': 'openrouter/free',
            'DATABASE_URL': 'postgresql://example',
            'UPSTASH_REDIS_REST_URL': 'https://example.upstash.io',
            'UPSTASH_REDIS_REST_TOKEN': 'test-token',
            'WEEKEND_AI_DAILY_REQUEST_LIMIT': '5',
            'WEEKEND_AI_MONTHLY_TOKEN_LIMIT': '50000',
        }

    def test_provider_metadata_confirms_openrouter_when_server_key_is_configured(self):
        with patch.dict(os.environ, self.production_env(), clear=True):
            with TestClient(app) as client:
                response = client.get('/api/provider')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'provider': 'openrouter'})
        self.assertEqual(response.headers['Cache-Control'], 'no-store')
    def test_provider_metadata_needs_no_database_or_redis_configuration(self):
        env = self.production_env()
        del env['DATABASE_URL']; del env['UPSTASH_REDIS_REST_URL']; del env['UPSTASH_REDIS_REST_TOKEN']
        with patch.dict(os.environ, env, clear=True):
            with TestClient(app) as client:
                response = client.get('/api/provider')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {'provider': 'openrouter'})


if __name__ == '__main__':
    unittest.main()
