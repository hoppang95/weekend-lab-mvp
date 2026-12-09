"""Validated runtime configuration for the Vercel production API."""
from __future__ import annotations

import os
import re
from dataclasses import dataclass
from urllib.parse import urlsplit


class ConfigError(ValueError):
    """A required production setting is missing or unsafe."""


@dataclass(frozen=True)
class ProductionConfig:
    public_origin: str
    openai_model: str
    owner_username: str
    owner_password_scrypt: str
    session_secret: str
    database_url: str
    redis_url: str
    redis_token: str
    ai_daily_request_limit: int
    ai_monthly_token_limit: int


def preview_environment() -> bool:
    return os.environ.get('VERCEL_ENV') != 'production'


def _required(name: str) -> str:
    value = os.environ.get(name, '')
    if not value:
        raise ConfigError(f'{name} is required')
    return value


def _positive_int(name: str) -> int:
    raw = _required(name)
    if not re.fullmatch(r'[1-9][0-9]*', raw):
        raise ConfigError(f'{name} must be a positive integer')
    return int(raw)


def _https_origin(value: str) -> str:
    parsed = urlsplit(value)
    if (parsed.scheme != 'https' or not parsed.netloc or parsed.username or parsed.password
            or parsed.path or parsed.query or parsed.fragment or value != f'https://{parsed.netloc}'):
        raise ConfigError('WEEKEND_PUBLIC_ORIGIN must be one exact HTTPS origin')
    return value


def production() -> ProductionConfig:
    origin = _https_origin(_required('WEEKEND_PUBLIC_ORIGIN'))
    model = _required('OPENAI_MODEL')
    if not re.fullmatch(r'[A-Za-z0-9._-]{1,128}', model):
        raise ConfigError('OPENAI_MODEL has an invalid format')
    username = _required('WEEKEND_OWNER_USERNAME')
    if not 1 <= len(username) <= 64:
        raise ConfigError('WEEKEND_OWNER_USERNAME has an invalid length')
    password_scrypt = _required('WEEKEND_OWNER_PASSWORD_SCRYPT')
    secret = _required('WEEKEND_SESSION_SECRET')
    if len(secret.encode('utf-8')) < 32:
        raise ConfigError('WEEKEND_SESSION_SECRET must be at least 32 bytes')
    return ProductionConfig(
        public_origin=origin,
        openai_model=model,
        owner_username=username,
        owner_password_scrypt=password_scrypt,
        session_secret=secret,
        database_url=_required('DATABASE_URL'),
        redis_url=_required('UPSTASH_REDIS_REST_URL'),
        redis_token=_required('UPSTASH_REDIS_REST_TOKEN'),
        ai_daily_request_limit=_positive_int('WEEKEND_AI_DAILY_REQUEST_LIMIT'),
        ai_monthly_token_limit=_positive_int('WEEKEND_AI_MONTHLY_TOKEN_LIMIT'),
    )
