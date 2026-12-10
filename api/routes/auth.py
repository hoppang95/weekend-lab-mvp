"""FastAPI routes for durable single-owner authentication."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from api.lib.auth import AuthService
from api.lib.config import production
from api.lib.http import json_response
from api.lib.redis_store import RedisStore

router = APIRouter()


def get_auth_service() -> AuthService:
    config = production()
    return AuthService(config, RedisStore(config.redis_url, config.redis_token))


def same_origin(request: Request, service: AuthService) -> bool:
    return request.headers.get('origin') == service.config.public_origin


@router.get('/api/auth/session')
async def session(request: Request, service: AuthService = Depends(get_auth_service)):
    owner = service.current(request.cookies.get('__Host-weekend_session'))
    return json_response(200, {'authenticated': True, 'username': owner.username} if owner else {'authenticated': False})


@router.post('/api/auth/login')
async def login(request: Request, service: AuthService = Depends(get_auth_service)):
    if not same_origin(request, service) or request.headers.get('content-type', '').split(';')[0].lower() != 'application/json':
        return json_response(403, {'error': 'forbidden'})
    try:
        payload = await request.json()
    except Exception:
        return json_response(400, {'error': 'invalid_request'})
    result = service.login(payload, service.client_ip(request.headers.get('x-forwarded-for')), request.headers.get('origin'))
    if result.status == 200:
        return json_response(200, {'authenticated': True}, headers={'Set-Cookie': result.cookie})
    if result.status == 429:
        return json_response(429, {'error': 'try_later'}, headers={'Retry-After': '60'})
    return json_response(401, {'error': 'login_failed'})


@router.post('/api/auth/logout')
async def logout(request: Request, service: AuthService = Depends(get_auth_service)):
    if not same_origin(request, service):
        return json_response(403, {'error': 'forbidden'})
    service.logout(request.cookies.get('__Host-weekend_session'))
    return json_response(200, {'authenticated': False}, headers={'Set-Cookie': service.clear_cookie()})
