"""Postgres schema used by the production state repository."""

SCHEMA = """
CREATE TABLE IF NOT EXISTS state_documents (
  document TEXT PRIMARY KEY,
  revision BIGINT NOT NULL,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS state_imports (
  import_id UUID PRIMARY KEY,
  result JSONB NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS ai_usage_events (
  id BIGSERIAL PRIMARY KEY,
  kind TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  input_tokens BIGINT NOT NULL DEFAULT 0,
  output_tokens BIGINT NOT NULL DEFAULT 0,
  outcome TEXT NOT NULL
);
"""
