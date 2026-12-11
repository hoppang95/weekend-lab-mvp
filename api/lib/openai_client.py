"""Server-only OpenAI-compatible Responses client for the Vercel API."""
from __future__ import annotations

from types import SimpleNamespace

import ai_missions
import ai_server


class ProviderTimeout(RuntimeError):
    """The approved OpenAI endpoint did not answer before the deadline."""


class ProviderUnavailable(RuntimeError):
    """OpenAI rejected the request or returned an invalid response."""


class ProviderOutputLimit(RuntimeError):
    """The provider exhausted its output budget before completing JSON."""


class OpenAIClient:
    def __init__(self, *, api_key: str, model: str, base_url: str = 'https://api.openai.com/v1/responses', provider: str = 'openai'):
        self._server = SimpleNamespace(
            provider=provider, api_key=api_key, model=model,
            api_url=base_url,
        )

    def recommend(self, data: dict) -> dict:
        return self._request(ai_server.request_provider, data)

    def missions(self, data: dict) -> dict:
        return self._request(ai_missions.request_provider, data)

    def _request(self, operation, data: dict) -> dict:
        try:
            return operation(self._server, data)
        except ai_server.ProviderOutputLimit:
            raise ProviderOutputLimit() from None
        except ValueError as error:
            if str(error) == 'provider_timeout':
                raise ProviderTimeout() from None
            raise ProviderUnavailable() from None
