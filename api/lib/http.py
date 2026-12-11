"""Safe HTTP response constructors shared by Vercel routes."""
from __future__ import annotations

from fastapi.responses import JSONResponse


BASE_HEADERS = {
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
}


def json_response(status: int, body: dict, *, headers: dict[str, str] | None = None) -> JSONResponse:
    merged = dict(BASE_HEADERS)
    if headers:
        merged.update(headers)
    return JSONResponse(status_code=status, content=body, headers=merged)
