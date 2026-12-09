"""Vercel ASGI entry point for WEEKEND LAB."""
from fastapi import FastAPI

from api.lib.config import ConfigError, preview_environment, production
from api.lib.http import json_response

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)


@app.api_route('/api/{path:path}', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
async def api_unavailable(path: str):
    if preview_environment():
        return json_response(503, {'error': 'preview_unavailable'})
    try:
        production()
    except ConfigError:
        return json_response(503, {'error': 'production_unavailable'})
    return json_response(501, {'error': 'not_implemented'})
