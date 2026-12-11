"""Versioned durable document repository for the one-owner account."""
from __future__ import annotations

import json
from dataclasses import dataclass
from typing import Final
from uuid import UUID

from psycopg.types.json import Jsonb

DOCUMENTS: Final = ('records', 'plans', 'aiCache', 'missionCatalogs')
MAX_DOCUMENT_BYTES: Final = 1_000_000


class InvalidDocument(ValueError):
    pass


class DocumentTooLarge(InvalidDocument):
    pass


@dataclass(frozen=True)
class StateDocument:
    document: str
    revision: int
    value: object


@dataclass(frozen=True)
class StaleRevision:
    document: str
    revision: int


@dataclass(frozen=True)
class ImportResult:
    imported: bool
    documents: dict[str, StateDocument]


def _empty(document: str) -> object:
    return {'version': 1, 'catalogs': [], 'links': []} if document == 'missionCatalogs' else ([] if document in {'records', 'plans'} else None)


def _valid_shape(document: str, value: object) -> bool:
    if document in {'records', 'plans'}:
        return isinstance(value, list)
    if document == 'aiCache':
        return value is None or isinstance(value, dict)
    return (isinstance(value, dict) and value.get('version') == 1
            and isinstance(value.get('catalogs'), list) and isinstance(value.get('links'), list))


def validate_document(document: str, value: object) -> None:
    if document not in DOCUMENTS or not _valid_shape(document, value):
        raise InvalidDocument('invalid_state_document')
    try:
        size = len(json.dumps(value, ensure_ascii=False, separators=(',', ':')).encode('utf-8'))
    except (TypeError, ValueError) as exc:
        raise InvalidDocument('invalid_state_document') from exc
    if size > MAX_DOCUMENT_BYTES:
        raise DocumentTooLarge('document_too_large')


class StateRepository:
    """State repository with an in-memory test adapter and transaction boundary."""

    def __init__(self, store):
        self.store = store

    def _read_memory(self, document: str) -> StateDocument:
        if document not in DOCUMENTS:
            raise InvalidDocument('invalid_state_document')
        row = self.store.documents.get(document)
        if row is None:
            row = StateDocument(document, 1, _empty(document))
            self.store.documents[document] = row
        return row

    def read(self, document: str) -> StateDocument:
        return self._read_memory(document)

    def replace(self, document: str, value: object, expected_revision: int) -> StateDocument | StaleRevision:
        validate_document(document, value)
        with self.store.transaction():
            current = self._read_memory(document)
            if current.revision != expected_revision:
                return StaleRevision(document, current.revision)
            saved = StateDocument(document, current.revision + 1, value)
            self.store.documents[document] = saved
            return saved

    def _nonempty(self, document: StateDocument) -> bool:
        return document.value != _empty(document.document)

    def import_once(self, import_id: UUID, documents: dict[str, object], confirm_replace: bool) -> ImportResult:
        if set(documents) != set(DOCUMENTS):
            raise InvalidDocument('invalid_import_documents')
        for document, value in documents.items():
            validate_document(document, value)
        key = str(import_id)
        with self.store.transaction():
            if key in self.store.imports:
                return self.store.imports[key]
            current = {document: self._read_memory(document) for document in DOCUMENTS}
            if not confirm_replace and any(self._nonempty(row) for row in current.values()):
                raise InvalidDocument('confirmation_required')
            saved = {
                document: StateDocument(document, current[document].revision + 1, documents[document])
                for document in DOCUMENTS
            }
            self.store.documents.update(saved)
            result = ImportResult(True, saved)
            self.store.imports[key] = result
            return result


class PostgresStateRepository:
    """Production repository using parameterized psycopg queries."""

    def __init__(self, connection):
        self.connection = connection

    @staticmethod
    def _row(document: str, row) -> StateDocument:
        return StateDocument(document, int(row[0]), row[1])

    def _initialize(self, cursor, document: str) -> None:
        cursor.execute(
            '''INSERT INTO state_documents (document, revision, value)
               VALUES (%s, %s, %s)
               ON CONFLICT (document) DO NOTHING''',
            (document, 1, Jsonb(_empty(document))),
        )

    def read(self, document: str) -> StateDocument:
        if document not in DOCUMENTS:
            raise InvalidDocument('invalid_state_document')
        with self.connection.transaction(), self.connection.cursor() as cursor:
            self._initialize(cursor, document)
            cursor.execute('SELECT revision, value FROM state_documents WHERE document = %s', (document,))
            row = cursor.fetchone()
            if row is None:
                raise RuntimeError('state_document_unavailable')
            return self._row(document, row)

    def replace(self, document: str, value: object, expected_revision: int) -> StateDocument | StaleRevision:
        validate_document(document, value)
        if not isinstance(expected_revision, int) or expected_revision < 1:
            raise InvalidDocument('invalid_revision')
        with self.connection.transaction(), self.connection.cursor() as cursor:
            self._initialize(cursor, document)
            cursor.execute(
                '''UPDATE state_documents SET value = %s, revision = revision + 1, updated_at = NOW()
                   WHERE document = %s AND revision = %s RETURNING revision, value''',
                (Jsonb(value), document, expected_revision),
            )
            row = cursor.fetchone()
            if row is not None:
                return self._row(document, row)
            cursor.execute('SELECT revision FROM state_documents WHERE document = %s', (document,))
            current = cursor.fetchone()
            if current is None:
                raise RuntimeError('state_document_unavailable')
            return StaleRevision(document, int(current[0]))

    @staticmethod
    def _decode_import(value: object) -> ImportResult:
        if not isinstance(value, dict) or set(value) != set(DOCUMENTS):
            raise RuntimeError('invalid_import_result')
        documents = {}
        for document in DOCUMENTS:
            row = value[document]
            if not isinstance(row, dict) or set(row) != {'revision', 'value'}:
                raise RuntimeError('invalid_import_result')
            validate_document(document, row['value'])
            if not isinstance(row['revision'], int) or row['revision'] < 1:
                raise RuntimeError('invalid_import_result')
            documents[document] = StateDocument(document, row['revision'], row['value'])
        return ImportResult(True, documents)

    @staticmethod
    def _encode_import(documents: dict[str, StateDocument]) -> dict[str, dict[str, object]]:
        return {
            document: {'revision': state.revision, 'value': state.value}
            for document, state in documents.items()
        }

    def import_once(self, import_id: UUID, documents: dict[str, object], confirm_replace: bool) -> ImportResult:
        if set(documents) != set(DOCUMENTS):
            raise InvalidDocument('invalid_import_documents')
        for document, value in documents.items():
            validate_document(document, value)
        with self.connection.transaction(), self.connection.cursor() as cursor:
            cursor.execute('SELECT result FROM state_imports WHERE import_id = %s', (import_id,))
            existing = cursor.fetchone()
            if existing is not None:
                return self._decode_import(existing[0])
            for document in DOCUMENTS:
                self._initialize(cursor, document)
            cursor.execute('SELECT document, revision, value FROM state_documents WHERE document = ANY(%s) FOR UPDATE', (list(DOCUMENTS),))
            current = {row[0]: StateDocument(row[0], int(row[1]), row[2]) for row in cursor.fetchall()}
            if set(current) != set(DOCUMENTS):
                raise RuntimeError('state_document_unavailable')
            if not confirm_replace and any(row.value != _empty(row.document) for row in current.values()):
                raise InvalidDocument('confirmation_required')
            saved = {}
            for document in DOCUMENTS:
                revision = current[document].revision + 1
                cursor.execute(
                    'UPDATE state_documents SET revision = %s, value = %s, updated_at = NOW() WHERE document = %s',
                    (revision, Jsonb(documents[document]), document),
                )
                saved[document] = StateDocument(document, revision, documents[document])
            result = ImportResult(True, saved)
            cursor.execute(
                'INSERT INTO state_imports (import_id, result) VALUES (%s, %s)',
                (import_id, Jsonb(self._encode_import(saved))),
            )
            return result
