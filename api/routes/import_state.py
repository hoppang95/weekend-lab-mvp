"""One-time, explicit local browser-state import route."""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Request

from api.lib.auth import AuthService
from api.lib.http import json_response
from api.lib.state_repo import InvalidDocument
from api.routes.auth import get_auth_service
from api.routes.state import body_within_limit, document_body, get_state_repository, json_content_type, owner_request

router = APIRouter()


@router.post('/api/import')
async def import_state(request: Request, service: AuthService = Depends(get_auth_service), repository=Depends(get_state_repository)):
    _, error = owner_request(request, service)
    if error: return error
    if not json_content_type(request) or not body_within_limit(request):
        return json_response(400, {'error': 'invalid_request'})
    try:
        payload = await request.json()
        if not isinstance(payload, dict) or set(payload) != {'version', 'importId', 'confirmReplace', 'documents'} or payload['version'] != 1:
            raise ValueError()
        if not isinstance(payload['confirmReplace'], bool) or not isinstance(payload['documents'], dict):
            raise ValueError()
        import_id = UUID(payload['importId'])
    except (ValueError, TypeError, AttributeError):
        return json_response(400, {'error': 'invalid_request'})
    try:
        result = repository.import_once(import_id, payload['documents'], payload['confirmReplace'])
    except InvalidDocument as exc:
        if str(exc) == 'confirmation_required':
            return json_response(409, {'error': 'confirmation_required'})
        return json_response(400, {'error': str(exc)})
    return json_response(200, {'version': 1, 'imported': result.imported, 'documents': {name: document_body(value) for name, value in result.documents.items()}})
