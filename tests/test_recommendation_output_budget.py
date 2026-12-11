"""Output-budget regression coverage; no paid/live provider requests."""
import io
import json
import os
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient
from api.index import app
from test_ai_server import response_data


class RecommendationOutputBudgetTests(unittest.TestCase):
    def setUp(self):
        self.env = patch.dict(os.environ, {
            'VERCEL_ENV': 'production',
            'WEEKEND_PUBLIC_ORIGIN': 'https://weekend.example.com',
            'OPENROUTER_API_KEY': 'test-key',
            'OPENROUTER_MODEL': 'openrouter/free',
        }, clear=True)
        self.env.start()
        self.addCleanup(self.env.stop)
        self.payload = {'mode': 'initial', 'entries': [], 'policyVersion': 3, 'excludedHobbies': []}

    def request(self, upstream):
        sent = []
        def transport(request, timeout):
            sent.append(json.loads(request.data))
            return io.BytesIO(json.dumps(upstream).encode())
        with patch('ai_server.urlopen', side_effect=transport):
            with TestClient(app) as client:
                response = client.post('/api/recommend', json=self.payload,
                                       headers={'Origin': 'https://weekend.example.com'})
        return response, sent

    def test_openrouter_preserves_complete_contract_with_bounded_nonreasoning_output(self):
        result = response_data()
        response, sent = self.request({
            'status': 'completed',
            'output': [{'type': 'message', 'status': 'completed', 'content': [
                {'type': 'output_text', 'text': json.dumps(result)}]}],
            'usage': {'input_tokens': 1491, 'output_tokens': 4000},
        })
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['a'], result['a'])
        self.assertEqual(response.json()['b'], result['b'])
        self.assertEqual(len(sent), 1)
        self.assertEqual(sent[0].get('reasoning'), {'enabled': False})
        self.assertEqual(sent[0]['max_output_tokens'], 16000)
        self.assertNotIn('models', sent[0], 'do not add potentially paid fallbacks')
        schema = sent[0]['text']['format']['schema']
        topic = schema['properties']['a']['items']['properties']
        guide = topic['guides']['items']['properties']
        self.assertLessEqual(guide['introduction']['maxLength'], 80)
        self.assertEqual(guide['steps']['maxItems'], 2)
        self.assertLessEqual(guide['steps']['items']['properties']['description']['maxLength'], 80)
        self.assertEqual(guide['tips']['maxItems'], 1)

    def test_truncated_output_is_reported_without_retry_or_accepting_partial_json(self):
        response, sent = self.request({
            'status': 'incomplete',
            'incomplete_details': {'reason': 'max_output_tokens'},
            'output': [{'type': 'message', 'status': 'incomplete', 'content': [
                {'type': 'output_text', 'text': '{"summary":"unfinished'}]}],
            'usage': {'input_tokens': 1491, 'output_tokens': 16000},
        })
        self.assertEqual(response.status_code, 502)
        self.assertEqual(response.json(), {'error': 'provider_output_limit'})
        self.assertEqual(len(sent), 1)

    def test_other_incomplete_reason_remains_generic_and_does_not_leak_provider_data(self):
        response, sent = self.request({
            'status': 'incomplete', 'incomplete_details': {'reason': 'unknown private detail'},
            'output': [], 'usage': {'input_tokens': 1, 'output_tokens': 2},
        })
        self.assertEqual(response.json(), {'error': 'provider_unavailable'})
        self.assertEqual(len(sent), 1)


if __name__ == '__main__':
    unittest.main()
