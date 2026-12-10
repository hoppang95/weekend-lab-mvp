"""Route contracts for revision-safe production state and one-time import."""
import hashlib
import unittest

from fastapi.testclient import TestClient

from api.index import app
from api.lib.auth import AuthService
from api.lib.config import ProductionConfig
from api.lib.state_repo import StateRepository
from api.routes.auth import get_auth_service
from api.routes.state import get_state_repository


class FakeRedis:
    def __init__(self): self.values = {}
    def get(self, key): return self.values.get(key)
    def set(self, key, value, ex=None): self.values[key] = value
    def delete(self, key): self.values.pop(key, None)
    def increment(self, key, ex):
        value = int(self.values.get(key, 0)) + 1
        self.values[key] = str(value)
        return value


class MemoryStore:
    def __init__(self): self.documents = {}; self.imports = {}
    def transaction(self): return self
    def __enter__(self):
        self.old_documents, self.old_imports = dict(self.documents), dict(self.imports)
        return self
    def __exit__(self, exc_type, *_):
        if exc_type: self.documents, self.imports = self.old_documents, self.old_imports


def config():
    salt = bytes(range(16)); password = 'synthetic-owner-password'
    digest = hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1, dklen=32)
    return ProductionConfig('https://weekend.example.com', 'gpt-4o-mini', 'owner',
        f'scrypt$n=16384,r=8,p=1${salt.hex()}${digest.hex()}', 'x' * 32,
        'postgresql://example', 'https://redis.example', 'token', 4, 50000)


class StateApiTests(unittest.TestCase):
    def setUp(self):
        self.config = config(); self.auth = AuthService(self.config, FakeRedis())
        self.repo = StateRepository(MemoryStore())
        login = self.auth.login({'username': 'owner', 'password': 'synthetic-owner-password'}, None, self.config.public_origin)
        self.client = TestClient(app)
        self.client.cookies.set('__Host-weekend_session', login.session_id)
        app.dependency_overrides[get_auth_service] = lambda: self.auth
        app.dependency_overrides[get_state_repository] = lambda: self.repo
        self.headers = {'Origin': self.config.public_origin}

    def tearDown(self):
        app.dependency_overrides.clear(); self.client.close()

    def test_state_route_requires_authenticated_same_origin_owner(self):
        self.client.cookies.clear()
        response = self.client.get('/api/state/records', headers=self.headers)
        self.assertEqual(response.status_code, 401)
        self.client.cookies.set('__Host-weekend_session', 'unknown')
        response = self.client.get('/api/state/records', headers={'Origin': 'https://evil.example'})
        self.assertEqual(response.status_code, 403)

    def test_put_returns_409_for_stale_if_match_without_losing_newer_document(self):
        response = self.client.put('/api/state/records', headers={**self.headers, 'Content-Type': 'application/json', 'If-Match': '1'}, json={'version': 1, 'value': [{'id': 'first'}]})
        self.assertEqual(response.status_code, 200)
        stale = self.client.put('/api/state/records', headers={**self.headers, 'Content-Type': 'application/json', 'If-Match': '1'}, json={'version': 1, 'value': [{'id': 'stale'}]})
        self.assertEqual(stale.status_code, 409)
        self.assertEqual(stale.json(), {'error': 'stale_state', 'revision': 2})
        self.assertEqual(self.repo.read('records').value, [{'id': 'first'}])

    def test_import_requires_confirm_replace_for_nonempty_remote_state(self):
        self.repo.replace('records', [{'id': 'existing'}], 1)
        response = self.client.post('/api/import', headers={**self.headers, 'Content-Type': 'application/json'}, json=self.import_payload(False))
        self.assertEqual(response.status_code, 409)
        self.assertEqual(response.json(), {'error': 'confirmation_required'})

    def test_import_is_atomic_when_one_document_is_invalid(self):
        payload = self.import_payload(True); payload['documents']['records'] = {'not': 'a list'}
        response = self.client.post('/api/import', headers={**self.headers, 'Content-Type': 'application/json'}, json=payload)
        self.assertEqual(response.status_code, 400)
        self.assertEqual(self.repo.read('records').value, [])
        self.assertEqual(self.repo.read('plans').value, [])

    def test_import_is_idempotent_for_same_uuid(self):
        payload = self.import_payload(True)
        first = self.client.post('/api/import', headers={**self.headers, 'Content-Type': 'application/json'}, json=payload)
        second = self.client.post('/api/import', headers={**self.headers, 'Content-Type': 'application/json'}, json=payload)
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(second.json(), first.json())

    @staticmethod
    def import_payload(confirm):
        return {'version': 1, 'importId': '12345678-1234-5678-1234-567812345678', 'confirmReplace': confirm,
                'documents': {'records': [], 'plans': [], 'aiCache': None, 'missionCatalogs': {'version': 1, 'catalogs': [], 'links': []}}}


if __name__ == '__main__': unittest.main()
