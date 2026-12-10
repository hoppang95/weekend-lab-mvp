"""Vercel ASGI entry point for WEEKEND LAB."""
from fastapi import FastAPI, Request

from api.lib.config import ConfigError, preview_environment, production
from api.lib.http import json_response
from api.routes.auth import router as auth_router
from api.routes.import_state import router as import_router
from api.routes.state import router as state_router

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(auth_router)
app.include_router(state_router)
app.include_router(import_router)


@app.exception_handler(ConfigError)
async def configuration_error(_: Request, __: ConfigError):
    return json_response(503, {'error': 'preview_unavailable' if preview_environment() else 'production_unavailable'})


@app.api_route('/api/{path:path}', methods=['GET', 'POST', 'PUT', 'DELETE', 'PATCH'])
async def api_unavailable(path: str):
    if preview_environment():
        return json_response(503, {'error': 'preview_unavailable'})
    try:
        production()
    except ConfigError:
        return json_response(503, {'error': 'production_unavailable'})
    return json_response(501, {'error': 'not_implemented'})
