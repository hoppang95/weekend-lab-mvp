"""Contract tests for the versioned production state repository.

These unit tests use an injected fake connection because production Neon access
is intentionally not available in the development checkout. A later Vercel
smoke test exercises the same repository against the connected database.
"""
import unittest
from contextlib import nullcontext
from unittest.mock import MagicMock
from uuid import UUID

try:
    from api.lib.state_repo import (
        DOCUMENTS,
        DocumentTooLarge,
        ImportResult,
        InvalidDocument,
        PostgresStateRepository,
        StateDocument,
        StateRepository,
        StaleRevision,
    )
except ImportError:
    DOCUMENTS = ()
    DocumentTooLarge = InvalidDocument = StaleRevision = ImportResult = StateDocument = StateRepository = PostgresStateRepository = None


class MemoryRepository:
    """Minimal transaction model used only to state repository behavior."""

    def __init__(self):
        self.documents = {}
        self.imports = {}
        self.in_transaction = False

    def transaction(self):
        return self

    def __enter__(self):
        self.in_transaction = True
        self._documents = dict(self.documents)
        self._imports = dict(self.imports)
        return self

    def __exit__(self, exc_type, *_):
        if exc_type:
            self.documents = self._documents
            self.imports = self._imports
        self.in_transaction = False


class StateRepositoryTests(unittest.TestCase):
    def setUp(self):
        self.memory = MemoryRepository()
        self.repo = StateRepository(self.memory)

    def test_replace_requires_matching_revision_and_never_overwrites_stale_value(self):
        initial = self.repo.read('records')
        self.assertEqual(initial.revision, 1)
        saved = self.repo.replace('records', [], expected_revision=1)
        self.assertEqual(saved.revision, 2)
        stale = self.repo.replace('records', [{'key': 'r1'}], expected_revision=1)
        self.assertIsInstance(stale, StaleRevision)
        self.assertEqual(self.repo.read('records').value, [])
        self.assertEqual(self.repo.read('records').revision, 2)

    def test_import_records_id_and_four_documents_in_one_transaction(self):
        import_id = UUID('12345678-1234-5678-1234-567812345678')
        documents = {'records': [], 'plans': [], 'aiCache': None, 'missionCatalogs': {'version': 1, 'catalogs': [], 'links': []}}
        result = self.repo.import_once(import_id, documents, confirm_replace=False)
        self.assertIsInstance(result, ImportResult)
        self.assertTrue(result.imported)
        self.assertEqual(set(self.memory.imports), {str(import_id)})
        self.assertEqual(set(self.memory.documents), set(DOCUMENTS))
        self.assertEqual(self.repo.read('missionCatalogs').value, documents['missionCatalogs'])

    def test_repeated_import_id_returns_original_result_without_second_write(self):
        import_id = UUID('12345678-1234-5678-1234-567812345678')
        documents = {'records': [], 'plans': [], 'aiCache': None, 'missionCatalogs': {'version': 1, 'catalogs': [], 'links': []}}
        first = self.repo.import_once(import_id, documents, confirm_replace=False)
        second = self.repo.import_once(import_id, documents, confirm_replace=False)
        self.assertEqual(second, first)
        self.assertEqual(self.repo.read('records').revision, first.documents['records'].revision)

    def test_document_over_one_megabyte_is_rejected_before_database_write(self):
        before = dict(self.memory.documents)
        with self.assertRaises(DocumentTooLarge):
            self.repo.replace('records', ['x' * 1_000_000], expected_revision=1)
        self.assertEqual(self.memory.documents, before)

    def test_postgres_read_initializes_a_document_with_parameterized_queries(self):
        connection = MagicMock()
        cursor = MagicMock()
        connection.transaction.return_value = nullcontext()
        connection.cursor.return_value = nullcontext(cursor)
        cursor.fetchone.return_value = (1, [])
        document = PostgresStateRepository(connection).read('records')
        self.assertEqual(document.document, 'records')
        self.assertEqual(document.revision, 1)
        self.assertEqual(document.value, [])
        insert, select = cursor.execute.call_args_list
        self.assertIn('INSERT INTO state_documents', insert.args[0])
        self.assertEqual(insert.args[1][:2], ('records', 1))
        self.assertEqual(insert.args[1][2].obj, [])
        self.assertIn('SELECT revision, value FROM state_documents', select.args[0])
        self.assertEqual(select.args[1], ('records',))

    def test_postgres_repeated_import_reads_its_immutable_stored_result(self):
        connection = MagicMock()
        cursor = MagicMock()
        connection.transaction.return_value = nullcontext()
        connection.cursor.return_value = nullcontext(cursor)
        stored = {
            'records': {'revision': 2, 'value': []},
            'plans': {'revision': 2, 'value': []},
            'aiCache': {'revision': 2, 'value': None},
            'missionCatalogs': {'revision': 2, 'value': {'version': 1, 'catalogs': [], 'links': []}},
        }
        cursor.fetchone.return_value = (stored,)
        result = PostgresStateRepository(connection).import_once(
            UUID('12345678-1234-5678-1234-567812345678'),
            {'records': [], 'plans': [], 'aiCache': None, 'missionCatalogs': {'version': 1, 'catalogs': [], 'links': []}},
            confirm_replace=False,
        )
        self.assertTrue(result.imported)
        self.assertEqual(result.documents['records'], StateDocument('records', 2, []))
        self.assertEqual(cursor.execute.call_count, 1)
        self.assertIn('SELECT result FROM state_imports', cursor.execute.call_args.args[0])

    def test_import_rejects_bad_document_without_partial_write(self):
        import_id = UUID('12345678-1234-5678-1234-567812345678')
        with self.assertRaises(InvalidDocument):
            self.repo.import_once(import_id, {'records': [], 'plans': []}, confirm_replace=False)
        self.assertEqual(self.memory.documents, {})
        self.assertEqual(self.memory.imports, {})


if __name__ == '__main__':
    unittest.main()
