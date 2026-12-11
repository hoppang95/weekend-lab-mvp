"""Same-origin Vercel routes for validated OpenAI recommendations and missions."""
from __future__ import annotations

import ai_missions
import ai_server
from fastapi import APIRouter, Depends, Request

from api.lib.config import openrouter
from api.lib.http import json_response
from api.lib.openai_client import OpenAIClient, ProviderTimeout, ProviderUnavailable, ProviderOutputLimit
from api.routes.state import body_within_limit, json_content_type, same_origin

router = APIRouter()


def get_openai_client() -> OpenAIClient:
    config = openrouter()
    return OpenAIClient(api_key=config.provider_api_key, model=config.provider_model, base_url='https://openrouter.ai/api/v1/responses', provider='openrouter')


def get_ai_public_origin() -> str:
    return openrouter().public_origin


async def request_body(request: Request):
    if not json_content_type(request) or not body_within_limit(request):
        return None
    try:
        return await request.json()
    except Exception:
        return None


def provider_error(error: Exception):
    if isinstance(error, ProviderOutputLimit):
        return json_response(502, {'error': 'provider_output_limit'})
    if isinstance(error, ProviderTimeout):
        return json_response(504, {'error': 'provider_timeout'})
    return json_response(502, {'error': 'provider_unavailable'})


@router.get('/api/provider')
async def provider(_: OpenAIClient = Depends(get_openai_client)):
    return json_response(200, {'provider': 'openrouter'})


@router.post('/api/recommend')
async def recommend(request: Request, public_origin: str = Depends(get_ai_public_origin), client: OpenAIClient = Depends(get_openai_client)):
    if error := same_origin(request, public_origin):
        return error
    data = await request_body(request)
    if data is None:
        return json_response(400, {'error': 'invalid_request'})
    if ai_server.request_over_capacity(data):
        return json_response(413, {'error': 'request_too_large'})
    if not ai_server.request_valid(data):
        return json_response(400, {'error': 'invalid_request'})
    try:
        return json_response(200, client.recommend(data))
    except (ProviderTimeout, ProviderUnavailable, ProviderOutputLimit) as error:
        return provider_error(error)


@router.post('/api/missions')
async def missions(request: Request, public_origin: str = Depends(get_ai_public_origin), client: OpenAIClient = Depends(get_openai_client)):
    if error := same_origin(request, public_origin):
        return error
    data = await request_body(request)
    if data is None or not ai_missions.request_valid(data):
        return json_response(400, {'error': 'invalid_request'})
    try:
        return json_response(200, client.missions(data))
    except (ProviderTimeout, ProviderUnavailable) as error:
        return provider_error(error)
