"""Local no-login server contracts using only synthetic test data."""
import json
from pathlib import Path
import tempfile
import threading
import unittest
from http.client import HTTPConnection
from unittest.mock import patch
import ai_server


class PublicAppHTTPTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.server = ai_server.create_server(port=0, api_key='synthetic-provider-sentinel')
        self.thread = threading.Thread(target=self.server.serve_forever, daemon=True)
        self.thread.start()
        self.origin = f'http://127.0.0.1:{self.server.server_port}'

    def tearDown(self):
        self.server.shutdown(); self.server.server_close(); self.thread.join()
        self.tmp.cleanup()

    def request(self, path, data=None, **extra):
        connection = HTTPConnection('127.0.0.1', self.server.server_port, timeout=3)
        headers = {'Origin': self.origin, 'Content-Type': 'application/json', **extra}
        connection.request('POST' if data is not None else 'GET', path, json.dumps(data) if data is not None else None, headers)
        response = connection.getresponse()
        result = response.status, dict(response.getheaders()), response.read().decode()
        connection.close()
        return result

    def test_anonymous_root_serves_application_without_password_form(self):
        status, _, body = self.request('/')
        self.assertEqual(status, 200)
        self.assertIn('WEEKEND LAB', body)
        self.assertNotIn('current-password', body)
        self.assertNotIn('auth-ui.js', body)

    def test_anonymous_ai_request_is_processed_without_cookie(self):
        payload = {'mode': 'initial', 'entries': [], 'policyVersion': 3, 'excludedHobbies': []}
        with patch.object(ai_server, 'request_provider', return_value={'summary': 'synthetic'}):
            status, _, body = self.request('/api/recommend', payload)
        self.assertEqual(status, 200)
        self.assertEqual(json.loads(body), {'summary': 'synthetic'})

    def test_origin_boundary_and_removed_login_routes(self):
        payload = {'mode': 'initial', 'entries': [], 'policyVersion': 3, 'excludedHobbies': []}
        self.assertEqual(self.request('/api/recommend', payload, Origin='null')[0], 403)
        self.assertEqual(self.request('/api/auth/login', {})[0], 404)
        self.assertEqual(self.request('/api/auth/session')[0], 404)

    def test_public_assets_never_expose_fixture_values(self):
        for path in ai_server.STATIC:
            status, _, body = self.request(path)
            self.assertEqual(status, 200)
            self.assertNotIn('synthetic-provider-sentinel', body)
            self.assertNotIn('current-password', body)


if __name__ == '__main__':
    unittest.main()
