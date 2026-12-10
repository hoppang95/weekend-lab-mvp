"""Authenticated revision-safe state document routes."""
from __future__ import annotations

import re

import psycopg
from fastapi import APIRouter, Depends, Request

from api.lib.auth import AuthService
from api.lib.config import production
from api.lib.http import json_response
from api.lib.state_repo import InvalidDocument, PostgresStateRepository, StaleRevision
from api.routes.auth import get_auth_service

router = APIRouter()
MAX_BODY_BYTES = 1_050_000


def get_state_repository():
    connection = psycopg.connect(production().database_url)
    try:
        yield PostgresStateRepository(connection)
    finally:
        connection.close()


def owner_request(request: Request, service: AuthService):
    if request.headers.get('origin') != service.config.public_origin:
        return None, json_response(403, {'error': 'forbidden'})
    owner = service.current(request.cookies.get('__Host-weekend_session'))
    if owner is None:
        return None, json_response(401, {'error': 'authentication_required'})
    return owner, None


def json_content_type(request: Request) -> bool:
    return request.headers.get('content-type', '').split(';', 1)[0].lower() == 'application/json'


def body_within_limit(request: Request) -> bool:
    raw = request.headers.get('content-length')
    return raw is None or (raw.isdigit() and int(raw) <= MAX_BODY_BYTES)


def document_body(document) -> dict:
    return {'version': 1, 'document': document.document, 'revision': document.revision, 'value': document.value}


@router.get('/api/state/{document}')
async def get_document(document: str, request: Request, service: AuthService = Depends(get_auth_service), repository=Depends(get_state_repository)):
    _, error = owner_request(request, service)
    if error: return error
    try:
        return json_response(200, document_body(repository.read(document)))
    except InvalidDocument:
        return json_response(404, {'error': 'unknown_document'})


@router.put('/api/state/{document}')
async def put_document(document: str, request: Request, service: AuthService = Depends(get_auth_service), repository=Depends(get_state_repository)):
    _, error = owner_request(request, service)
    if error: return error
    if not json_content_type(request) or not body_within_limit(request):
        return json_response(400, {'error': 'invalid_request'})
    match = request.headers.get('if-match', '')
    if not re.fullmatch(r'[1-9][0-9]*', match):
        return json_response(400, {'error': 'invalid_revision'})
    try:
        payload = await request.json()
    except Exception:
        return json_response(400, {'error': 'invalid_request'})
    if not isinstance(payload, dict) or set(payload) != {'version', 'value'} or payload['version'] != 1:
        return json_response(400, {'error': 'invalid_request'})
    try:
        result = repository.replace(document, payload['value'], int(match))
    except InvalidDocument as exc:
        return json_response(400 if str(exc) != 'invalid_state_document' or document in {'records', 'plans', 'aiCache', 'missionCatalogs'} else 404, {'error': str(exc)})
    if isinstance(result, StaleRevision):
        return json_response(409, {'error': 'stale_state', 'revision': result.revision})
    return json_response(200, document_body(result))
