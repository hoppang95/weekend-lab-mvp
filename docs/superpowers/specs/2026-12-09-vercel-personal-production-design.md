# WEEKEND LAB Vercel Personal Production Design

## Intent

Deploy WEEKEND LAB as a private, single-owner web application on Vercel while preserving the current mobile UI and all functional flows: password login, activity journal, summaries, saved activities, generated missions, achievements, AI recommendations, and first-experience guides.

## Goals

- Serve the existing frontend from a Vercel production deployment over HTTPS.
- Replace loopback-only Python HTTP serving with Vercel API functions while retaining the current request validation and client-visible behavior where possible.
- Support exactly one configured owner account; do not add signup, account recovery, multi-user access, sharing, or public profiles.
- Persist the owner’s records, saved plans, mission catalogs, AI cache, and AI usage metadata in Postgres so they survive browser changes and Vercel function restarts.
- Store session state and rate-limit counters in Redis so session rotation and logout revocation are durable across Vercel functions.
- Call OpenAI Responses directly from server-only Vercel functions. Do not deploy, proxy, or expose the local Sophie instance.
- Provide a deliberate, one-time import path from the four existing localStorage values: `records`, `weekend-plans`, `weekend-ai-cache`, and `weekend-mission-catalogs`.
- Keep all activity data and OpenAI credentials server-side except the browser request payload needed for a user-initiated AI operation.

## Non-goals

- Multi-user accounts, registration, password reset, social features, public sharing, or an admin console.
- Automatic extraction from the old localhost browser profile or silent migration of browser data.
- Physical-mobile-only support beyond normal HTTPS browser access.
- A public Sophie endpoint, browser access to an OpenAI key, model streaming, automatic AI retries, or background AI generation.
- Preview deployments that can use production AI credentials or write production data.

## Architecture

The static frontend remains in the repository root. Vercel routes `/api/*` to Python functions under `api/`, which share focused modules for validation, OpenAI transport, authentication, persistence, and response headers. The existing pure validation and recommendation-policy modules remain the canonical contract and are reused or extracted rather than duplicated.

Postgres is the durable source of truth for the single owner. A `state_documents` table stores each of the four validated app documents as a separate versioned JSONB value, with an immutable integer `revision`; `ai_usage_events` stores only request category, timestamp, token counts, and outcome; and `state_imports` records a unique requested import ID and completion time. These rows are written in the same transaction for an import. They never store API keys or raw prompts. Redis keeps only hashed session IDs, owner-wide and IP-scoped rolling rate-limit counters, and short-lived AI quota reservations.

A signed, host-only `__Host-weekend_session` cookie carries an opaque random session ID, uses `Secure; HttpOnly; SameSite=Strict; Path=/`, expires after eight hours, and is checked against Redis on every protected request. Login creates a new session and deletes the previous owner session. Logout deletes the Redis session before clearing the cookie.

## Provider choices

- Hosting/functions: Vercel.
- Relational database: Neon Postgres provisioned through Vercel Marketplace.
- Session and rate-limit store: Upstash Redis provisioned through Vercel Marketplace.
- AI: OpenAI Responses API using the existing structured-output schemas and a Vercel Production environment variable.

These are implementation defaults, selected for a one-owner deployment. Provider credentials must be attached in the Vercel dashboard or CLI and never committed.

## Runtime configuration

Production environment variables, configured only in Vercel Production:

- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `WEEKEND_OWNER_USERNAME`
- `WEEKEND_OWNER_PASSWORD_SCRYPT` (serialized scrypt parameters, salt, and digest; no plaintext password)
- `WEEKEND_SESSION_SECRET`
- `DATABASE_URL` (Neon-managed)
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `WEEKEND_PUBLIC_ORIGIN` (exact `https://` production origin)
- `WEEKEND_AI_DAILY_REQUEST_LIMIT`
- `WEEKEND_AI_MONTHLY_TOKEN_LIMIT`

Preview deployments must not receive OpenAI, Neon, Upstash, owner-password, or production session variables. Their `/api/*` endpoints return a clear unavailable response.

## API contracts

Authentication endpoints retain the current shapes:

- `GET /api/auth/session` returns `{authenticated:false}` or `{authenticated:true,username}`.
- `POST /api/auth/login` accepts exactly `{username,password}`; it requires exact same-origin JSON, preserves current input limits, returns generic 401 for invalid credentials, rotates the single active session, and applies owner/IP limits.
- `POST /api/auth/logout` requires the current session and same-origin JSON; it revokes the Redis session and returns `{authenticated:false}`.

State endpoints are owner-only and same-origin:

- `GET /api/state/<document>` returns `{version:1,document,revision,value}` after validating the stored document. `document` is exactly one of `records`, `plans`, `aiCache`, or `missionCatalogs`.
- `PUT /api/state/<document>` accepts `{version:1,value}` and an `If-Match` header containing the revision returned by `GET`. It validates the one document before updating it in a transaction and returns the persisted document with its incremented revision. A stale revision returns 409 with no overwrite.
- Each accepted document body is limited to 1,000,000 UTF-8 bytes after JSON serialization. The client performs a local size check before upload and shows an export-required error instead of silently truncating data.
- `POST /api/import` accepts `{version:1,importId,confirmReplace,documents}`. It validates each per-document size and value, requires `confirmReplace:true` if any remote document is nonempty, and atomically inserts `state_imports(importId)` plus all four document writes. A repeated `importId` returns the originally stored result; a different import ID cannot overwrite nonempty state without another explicit confirmation.

AI endpoints retain current request and result schemas:

- `POST /api/recommend`
- `POST /api/missions`

They require an authenticated current session, validate data before provider calls, enforce daily request and monthly token limits before calls, use the existing OpenAI allowlist and structured schemas, record token counts/outcome after each completed attempt, and never retry automatically. A Redis Lua operation reserves a configured worst-case token budget before an upstream call, rejecting concurrent over-budget requests atomically; success reconciles the reservation to actual input plus output tokens and failure releases it. The monthly boundary is UTC midnight on the first day of the month. Responses never contain provider keys, upstream bodies, raw error messages, or raw journal content beyond the requested result.

## Frontend behavior

The app hydrates the four documents from their individual `/api/state/<document>` endpoints only after `WeekendAuth.validate()` succeeds. A single client-side `RemoteState` owner maintains `{value,revision}` per document and exposes async read/mutate operations. It serializes mutations per document, applies only server-acknowledged writes, and reloads the document after a 409 rather than overwriting a newer tab's update. Existing synchronous modules are refactored at their ownership boundaries to consume immutable snapshots and submit explicit mutations; direct `localStorage` reads, merge/writes, and localStorage-based cross-tab events are removed from authenticated app flow. Cross-tab updates use `BroadcastChannel` followed by a fresh server read.

Before the first successful remote import, the app offers an explicit “기존 기록 가져오기” action. It validates the four local values with the existing validators, checks serialized sizes, previews only item counts, creates one UUID import ID, sends one requested import, then verifies the returned documents. It never deletes local values automatically. After import or a clean first run, server data is canonical.

Existing recommendation caching behavior is retained, but cache and generated catalogs are stored in Postgres through `/api/state`.

## Security and privacy constraints

- Never log passwords, cookies, tokens, activity text, reviews, raw OpenAI request/response bodies, or database connection strings.
- Reject unexpected fields, oversized bodies, ambiguous framing, cross-origin state changes, and unapproved OpenAI authorities.
- Trust the single public client address supplied by Vercel's `x-forwarded-for` request header only on Vercel production functions; reject a comma-separated or malformed value and use a separate owner-wide limit if it is absent.
- Keep current validation caps for journals, recommendation payloads, generated missions, and OpenAI structured outputs.
- Use parameterized SQL only.
- Publish the existing AI transmission and possible-cost notice before each billable operation.
- Logout, 401, and server-side session revocation hide protected UI and do not replay AI requests.

## Deployment and verification

Deploy through the connected GitHub `feat/week-navigation-demo-data` branch first as a Vercel Preview without secrets; preview routing serves a static unavailable page and never invokes the normal auth lifecycle. Enable the Production deployment only after a user-owned Vercel project, Neon database, Upstash Redis instance, and required secrets are configured. Production verification uses a separate deployment password and a controlled test record; it must not use the user's local journal or create billable AI requests except where separately approved. Login/storage copy must describe account-backed cloud storage rather than browser-only storage, and the login username field must not hardcode `test010`.
