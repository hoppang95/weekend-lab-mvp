# Vercel Personal Production Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy WEEKEND LAB as a secure, single-owner Vercel application with durable account data, server-only OpenAI calls, explicit local-data import, and all current product flows.

**Architecture:** Vercel statically serves the existing frontend and routes `/api/*` to a FastAPI Python function. Neon Postgres stores four versioned state documents and immutable import/AI-usage records; Upstash Redis stores opaque sessions, rate limits, and atomic AI quota reservations. A `RemoteState` browser owner replaces direct authenticated-app localStorage usage with per-document, revision-checked API writes.

**Tech Stack:** Vercel Python Functions + FastAPI, Neon Postgres through `psycopg`, Upstash Redis REST, OpenAI Responses API through existing stdlib transport, vanilla browser JavaScript, Node test runner, Python unittest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-09-vercel-personal-production-design.md`

## Global Constraints

- Support exactly one configured owner; do not add signup, sharing, multiple users, or password recovery.
- Production secrets are Vercel Production environment variables only; never commit secrets or expose them to browser JavaScript.
- Use `__Host-weekend_session; Secure; HttpOnly; SameSite=Strict; Path=/` with an opaque Redis-backed eight-hour session.
- Use Neon Postgres for durable state and Upstash Redis for session, rate-limit, and quota-reservation state.
- Use only the approved HTTPS OpenAI Responses authority and preserve existing structured-output validation, `store:false`, and no automatic retries.
- Use per-document optimistic concurrency through returned revisions and `If-Match`; stale writes return 409 without overwriting newer state.
- Cap each serialized document at 1,000,000 UTF-8 bytes; reject oversize input without truncation.
- Preview deployments receive no secrets and show an explicit unavailable state instead of entering the auth lifecycle.
- Preserve existing activity, recommendation, mission, summary, and achievement behavior; do not install sample records.
- The implementation must not read, export, or mutate the user’s live localhost records during tests.

## Review Focus

- Two browser tabs update the same document: the stale tab receives 409 and reloads rather than erasing the newer write (Task 5).
- A repeated or concurrent local import cannot partially apply or silently replace nonempty cloud data (Task 4).
- Concurrent recommendation/mission requests cannot bypass daily/monthly limits or leave a failed request’s token reservation charged (Task 7).
- A preview deployment never redirects in an auth loop and never receives production credentials (Task 9).
- Logout, login rotation, malformed forwarding headers, and cache headers keep protected data inaccessible (Task 3).

---

### Task 1: Vercel runtime and production configuration foundation

**Files:**
- Create: `requirements.txt`
- Create: `vercel.json`
- Create: `api/index.py`
- Create: `api/lib/config.py`
- Create: `api/lib/http.py`
- Create: `tests/test_vercel_config.py`
- Modify: `.gitignore`
- Modify: `README.md`

**Interfaces:**
- Produces `api.index.app`, a FastAPI ASGI application for Vercel.
- Produces `config.production() -> ProductionConfig`, which validates required Production settings without returning secret values.
- Produces `http.json_response(status: int, body: dict, *, headers: dict[str,str] | None = None) -> Response` with `Cache-Control: no-store` for API/auth responses.

- [ ] **Step 1: Write failing runtime/config tests**

```python
def test_preview_has_unavailable_response_without_production_secrets(): ...
def test_production_config_rejects_missing_or_non_https_public_origin(): ...
def test_api_response_has_no_store_and_nosniff_headers(): ...
```

- [ ] **Step 2: Run the focused tests to verify they fail**

Run: `python3 -m unittest tests.test_vercel_config -v`
Expected: FAIL because Vercel app/config modules do not exist.

- [ ] **Step 3: Add FastAPI/psycopg runtime requirements and `vercel.json` routing**

Route all `/api/*` requests to `api/index.py`; retain root static assets and add a preview-only unavailable route that does not load `auth-ui.js`. Do not add any secret-bearing `.env` file.

- [ ] **Step 4: Implement `ProductionConfig` and the HTTP response helpers**

Use exact runtime keys from the spec. Validate the exact `https://` origin, positive quota limits, valid OpenAI model name, and a 32-byte-or-longer session secret. Expose only boolean/redacted diagnostic information.

- [ ] **Step 5: Re-run focused tests**

Run: `python3 -m unittest tests.test_vercel_config -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add requirements.txt vercel.json api/index.py api/lib/config.py api/lib/http.py tests/test_vercel_config.py .gitignore README.md
git commit -m "feat(deploy): add Vercel runtime foundation"
```

### Task 2: Durable database schema and transactional document repository

**Files:**
- Create: `api/lib/db.py`
- Create: `api/lib/state_repo.py`
- Create: `scripts/migrate_production.py`
- Create: `tests/test_state_repo.py`
- Modify: `api/lib/config.py`

**Interfaces:**
- `StateRepository.read(document: DocumentName) -> StateDocument`
- `StateRepository.replace(document: DocumentName, value: object, expected_revision: int) -> StateDocument | StaleRevision`
- `StateRepository.import_once(import_id: UUID, documents: dict[DocumentName, object], confirm_replace: bool) -> ImportResult`
- `StateDocument = {document: str, revision: int, value: object}`

- [ ] **Step 1: Write repository tests against a disposable Postgres database**

```python
def test_replace_requires_matching_revision_and_never_overwrites_stale_value(): ...
def test_import_records_id_and_four_documents_in_one_transaction(): ...
def test_repeated_import_id_returns_original_result_without_second_write(): ...
def test_document_over_one_megabyte_is_rejected_before_database_write(): ...
```

- [ ] **Step 2: Run repository tests to verify they fail**

Run: `DATABASE_URL=<temporary-test-db> python3 -m unittest tests.test_state_repo -v`
Expected: FAIL because repository/schema code does not exist.

- [ ] **Step 3: Implement migration and parameterized repository queries**

Create `state_documents(document primary key, revision bigint, value jsonb, updated_at)`; `state_imports(import_id primary key, completed_at)`; and `ai_usage_events`. Create four empty version-1 documents on first owner read. Make import a single database transaction that inserts the import row and replaces all four documents, rolling back all changes on any error.

- [ ] **Step 4: Implement document-size and existing validator adapters**

Reuse/extract the current `core.js`, mission-catalog, recommendation-cache, and mission validation rules into testable server-side validators or a shared schema fixture. Do not accept fields that current validators reject.

- [ ] **Step 5: Re-run repository tests**

Run: `DATABASE_URL=<temporary-test-db> python3 -m unittest tests.test_state_repo -v`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add api/lib/db.py api/lib/state_repo.py scripts/migrate_production.py tests/test_state_repo.py api/lib/config.py
git commit -m "feat(data): add versioned production state repository"
```

### Task 3: Redis-backed single-owner authentication and request limits

**Files:**
- Create: `api/lib/redis_store.py`
- Create: `api/lib/auth.py`
- Create: `api/routes/auth.py`
- Create: `tests/test_production_auth.py`
- Modify: `api/index.py`
- Modify: `login.html`
- Modify: `login.js`
- Modify: `auth-ui.js`
- Modify: `login.css`

**Interfaces:**
- `AuthService.login(credentials, client_ip, origin) -> LoginResult`
- `AuthService.current(request) -> AuthenticatedOwner | None`
- `AuthService.logout(session_id) -> None`
- Routes: `GET /api/auth/session`, `POST /api/auth/login`, `POST /api/auth/logout`.

- [ ] **Step 1: Write failing security tests**

```python
def test_login_rotates_single_redis_session_and_sets_host_cookie(): ...
def test_logout_revokes_server_session_before_expiring_cookie(): ...
def test_login_enforces_owner_and_trusted_single_forwarded_ip_limits(): ...
def test_malformed_or_multi_value_forwarded_ip_is_not_trusted(): ...
def test_auth_responses_are_no_store_and_generic_on_invalid_credentials(): ...
```

- [ ] **Step 2: Run auth tests to verify they fail**

Run: `python3 -m unittest tests.test_production_auth -v`
Expected: FAIL because production auth routes/services do not exist.

- [ ] **Step 3: Implement credential verification, Redis sessions, and limits**

Verify `WEEKEND_OWNER_PASSWORD_SCRYPT` with constant-time comparison. Hash opaque random session IDs before Redis storage. Use `x-forwarded-for` only when exactly one syntactically valid IP is supplied by Vercel; use the owner-wide limiter otherwise. Preserve 5 owner attempts/60 seconds, 10 IP attempts/60 seconds, 8-hour absolute TTL, same-origin JSON rules, and generic failures.

- [ ] **Step 4: Update login/auth lifecycle UI for production and preview**

Remove the hardcoded `test010` value. Replace browser-only-storage copy with account-backed-storage copy. Make a non-200 `/api/auth/session` render an explicit unavailable state in preview instead of `location.replace('/')` looping. Preserve no token access in JavaScript.

- [ ] **Step 5: Re-run auth tests and existing auth lifecycle tests**

Run: `python3 -m unittest tests.test_production_auth -v && TZ=Asia/Seoul node --test tests/auth-*.test.cjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add api/lib/redis_store.py api/lib/auth.py api/routes/auth.py api/index.py login.html login.js auth-ui.js login.css tests/test_production_auth.py
git commit -m "feat(auth): add durable single-owner sessions"
```

### Task 4: State and explicit local import API

**Files:**
- Create: `api/routes/state.py`
- Create: `api/routes/import_state.py`
- Create: `tests/test_state_api.py`
- Modify: `api/index.py`
- Modify: `api/lib/state_repo.py`

**Interfaces:**
- `GET /api/state/{document}` returns `StateDocument`.
- `PUT /api/state/{document}` reads `If-Match` and returns 200 document or 409 `{error:"stale_state"}`.
- `POST /api/import` accepts `{version:1,importId,confirmReplace,documents}`.

- [ ] **Step 1: Write failing route tests**

```python
def test_state_route_requires_authenticated_same_origin_owner(): ...
def test_put_returns_409_for_stale_if_match_without_losing_newer_document(): ...
def test_import_requires_confirm_replace_for_nonempty_remote_state(): ...
def test_import_is_atomic_when_one_document_is_invalid(): ...
def test_import_is_idempotent_for_same_uuid(): ...
```

- [ ] **Step 2: Run route tests to verify they fail**

Run: `python3 -m unittest tests.test_state_api -v`
Expected: FAIL because state/import endpoints do not exist.

- [ ] **Step 3: Implement authenticated state and import routes**

Validate exact document names, origin, content type, content-length, JSON shape, `If-Match`, UTF-8 serialized size, and existing document schemas before calling the repository. Never echo raw state into server logs or error messages.

- [ ] **Step 4: Re-run state route tests**

Run: `python3 -m unittest tests.test_state_api -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/routes/state.py api/routes/import_state.py api/index.py api/lib/state_repo.py tests/test_state_api.py
git commit -m "feat(data): expose revision-safe state APIs"
```

### Task 5: Remote browser state owner and cross-tab concurrency behavior

**Files:**
- Create: `remote-state.js`
- Create: `import-ui.js`
- Create: `tests/remote-state.test.cjs`
- Create: `tests/import-ui.test.cjs`
- Modify: `index.html`
- Modify: `app.js`
- Modify: `core.js`
- Modify: `mission-catalogs.js`
- Modify: `mission-generation.js`
- Modify: `home-ui.js`
- Modify: `summary-ui.js`
- Modify: `achievements-ui.js`

**Interfaces:**
- `window.WeekendRemoteState.load() -> Promise<void>`
- `read(document: DocumentName) -> object`
- `mutate(document: DocumentName, updater: (value: object) => object) -> Promise<object>`
- `refresh(document: DocumentName) -> Promise<object>`
- `importLocal(confirmReplace: boolean) -> Promise<ImportResult>`

- [ ] **Step 1: Write failing browser tests for remote ownership**

```javascript
test('serializes mutations per document and renders only acknowledged server state', async () => { /* ... */ });
test('409 reloads the document and does not overwrite another tab', async () => { /* ... */ });
test('explicit import previews counts, preserves localStorage, and uses a stable UUID on retry', async () => { /* ... */ });
test('oversize local document stops before network upload', async () => { /* ... */ });
```

- [ ] **Step 2: Run remote state tests to verify they fail**

Run: `TZ=Asia/Seoul node --test tests/remote-state.test.cjs tests/import-ui.test.cjs`
Expected: FAIL because remote-state/import UI modules do not exist.

- [ ] **Step 3: Implement `RemoteState` as the only authenticated-app persistence owner**

Load all four documents after successful auth. Maintain `{value,revision}` in memory and a per-document promise queue. Send exact revision in `If-Match`; on 409 refresh, notify the visible view, and require the user to retry rather than replaying a mutator with unknown intent. Broadcast completed writes by document name only, then readers fetch current state.

- [ ] **Step 4: Convert state-owning UI modules one document at a time**

Replace direct localStorage writes in records, plans, AI cache, and mission catalogs with `RemoteState.mutate`. Preserve local validators, mission identity checks, and existing data event behavior. Keep localStorage available only to read an explicit import candidate; do not clear it.

- [ ] **Step 5: Implement import screen and copy changes**

Show “기존 기록 가져오기” only until first import/clean-state acknowledgment. Preview counts only, require confirmation before overwriting nonempty cloud state, and render a recoverable message on invalid or oversize data.

- [ ] **Step 6: Run focused and existing browser tests**

Run: `TZ=Asia/Seoul node --test tests/remote-state.test.cjs tests/import-ui.test.cjs tests/core.test.cjs tests/generated-missions.test.cjs tests/hobby-summary.test.cjs`
Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add remote-state.js import-ui.js tests/remote-state.test.cjs tests/import-ui.test.cjs index.html app.js core.js mission-catalogs.js mission-generation.js home-ui.js summary-ui.js achievements-ui.js
git commit -m "feat(state): synchronize personal data to cloud state"
```

### Task 6: Production OpenAI recommendation and mission routes

**Files:**
- Create: `api/lib/openai_client.py`
- Create: `api/routes/recommend.py`
- Create: `api/routes/missions.py`
- Create: `tests/test_production_ai.py`
- Modify: `ai_server.py`
- Modify: `ai_missions.py`
- Modify: `api/index.py`

**Interfaces:**
- `OpenAIClient.recommend(data: dict) -> dict`
- `OpenAIClient.missions(data: dict) -> dict`
- Routes retain `POST /api/recommend` and `POST /api/missions` request/result contracts.

- [ ] **Step 1: Write failing AI-route tests**

```python
def test_routes_reject_unauthenticated_or_cross_origin_calls_before_provider(): ...
def test_openai_request_uses_only_approved_https_authority_and_store_false(): ...
def test_invalid_structured_output_and_upstream_body_never_reach_browser(): ...
def test_success_validates_result_and_returns_usage_only(): ...
```

- [ ] **Step 2: Run AI-route tests to verify they fail**

Run: `python3 -m unittest tests.test_production_ai -v`
Expected: FAIL because production provider client/routes do not exist.

- [ ] **Step 3: Extract shared pure validation and implement the Vercel OpenAI client**

Reuse the current schemas, `request_valid`, `result_valid`, mission validation, hobby filtering, transport allowlist, `store:false`, response-size caps, and 180-second provider timeout. Remove Sophie as a deployment provider; keep local Sophie runner isolated for local development only.

- [ ] **Step 4: Re-run AI tests and current AI/missions tests**

Run: `python3 -m unittest tests.test_production_ai tests.test_ai_server tests.test_ai_missions -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/lib/openai_client.py api/routes/recommend.py api/routes/missions.py api/index.py ai_server.py ai_missions.py tests/test_production_ai.py
git commit -m "feat(ai): serve validated OpenAI requests on Vercel"
```

### Task 7: Atomic AI cost limits and usage ledger

**Files:**
- Create: `api/lib/quota.py`
- Create: `tests/test_quota.py`
- Modify: `api/lib/redis_store.py`
- Modify: `api/lib/state_repo.py`
- Modify: `api/routes/recommend.py`
- Modify: `api/routes/missions.py`

**Interfaces:**
- `Quota.reserve(kind: Literal['recommend','mission']) -> Reservation | QuotaExceeded`
- `Quota.reconcile(reservation: Reservation, usage: TokenUsage) -> None`
- `Quota.release(reservation: Reservation) -> None`

- [ ] **Step 1: Write failing quota tests**

```python
def test_atomic_concurrent_reservations_do_not_exceed_daily_request_or_monthly_token_limit(): ...
def test_failed_provider_releases_reservation(): ...
def test_success_reconciles_reserved_budget_to_actual_input_plus_output_tokens(): ...
def test_utc_month_boundary_uses_new_counter(): ...
```

- [ ] **Step 2: Run quota tests to verify they fail**

Run: `python3 -m unittest tests.test_quota -v`
Expected: FAIL because quota module does not exist.

- [ ] **Step 3: Implement Redis Lua reservation and Postgres usage events**

Use configured per-kind worst-case reservations, set a short reservation TTL, reserve before provider calls, reconcile exact reported tokens on success, and release on every failed/invalid/provider-timeout path. Persist only kind, timestamp, token counts, and result category in `ai_usage_events`.

- [ ] **Step 4: Re-run quota and AI route tests**

Run: `python3 -m unittest tests.test_quota tests.test_production_ai -v`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add api/lib/quota.py api/lib/redis_store.py api/lib/state_repo.py api/routes/recommend.py api/routes/missions.py tests/test_quota.py
git commit -m "feat(ai): enforce durable personal usage limits"
```

### Task 8: Deployment-safe UI copy, error states, and end-to-end migration coverage

**Files:**
- Modify: `README.md`
- Modify: `index.html`
- Modify: `login.html`
- Modify: `app.js`
- Modify: `tests/auth-lifecycle.test.cjs`
- Modify: `tests/ai-ui.test.cjs`
- Create: `tests/production-flow.test.cjs`

**Interfaces:**
- UI states: `loading`, `sync-failed`, `preview-unavailable`, `import-ready`, `import-complete`, and quota-exceeded messages.

- [ ] **Step 1: Write failing full-flow test**

```javascript
test('production owner logs in, imports once, syncs a record, reloads, logs out, and cannot call AI after logout', async () => { /* isolated fixture only */ });
test('preview unavailable response is visible and never redirects repeatedly', async () => { /* ... */ });
```

- [ ] **Step 2: Run full-flow test to verify it fails**

Run: `TZ=Asia/Seoul node --test tests/production-flow.test.cjs`
Expected: FAIL until all production UI paths are wired.

- [ ] **Step 3: Align visible copy and recoverable states**

Remove browser-only persistence claims, describe account-backed cloud storage and AI transmission/costs accurately, retain no automatic AI retry, and make every API failure explain the next safe action without exposing internal provider/configuration details.

- [ ] **Step 4: Re-run full-flow and existing UI suites**

Run: `TZ=Asia/Seoul node --test tests/production-flow.test.cjs tests/auth-lifecycle.test.cjs tests/auth-logout.test.cjs tests/ai-ui.test.cjs tests/mobile.test.cjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add README.md index.html login.html app.js tests/auth-lifecycle.test.cjs tests/auth-logout.test.cjs tests/ai-ui.test.cjs tests/mobile.test.cjs tests/production-flow.test.cjs
git commit -m "feat(ui): prepare personal production experience"
```

### Task 9: Vercel preview and production deployment verification

**Files:**
- Create: `docs/vercel-production-setup.md`
- Create: `scripts/verify_vercel_deployment.py`
- Modify: `README.md`
- Modify: `vercel.json`

**Interfaces:**
- `scripts/verify_vercel_deployment.py --origin https://...` runs anonymous/safe HTTP checks only.
- `docs/vercel-production-setup.md` lists dashboard/CLI actions without secret values.

- [ ] **Step 1: Write failing safe deployment-verification tests**

```python
def test_verifier_requires_https_and_refuses_localhost(): ...
def test_verifier_checks_preview_unavailable_without_auth_or_ai_call(): ...
def test_verifier_never_accepts_secret_flags(): ...
```

- [ ] **Step 2: Run deployment verifier tests to verify they fail**

Run: `python3 -m unittest tests.test_vercel_config -v`
Expected: FAIL until the verifier/setup assets exist.

- [ ] **Step 3: Add setup guide and safe verifier**

Document: import GitHub branch into Vercel; provision Neon/Upstash; run the migration from a protected environment; add Production variables through Vercel’s secret UI/CLI; deploy Preview with no secrets; validate Preview unavailable UI; promote Production; create a separate deployment password; then run authenticated smoke only with explicit user approval because it creates state and may bill OpenAI.

- [ ] **Step 4: Run full non-billable verification suite**

Run: `TZ=Asia/Seoul node --test --test-concurrency=1 tests/*.test.cjs && python3 -m unittest discover -s tests -p 'test_*.py' -v && python3 scripts/verify_vercel_deployment.py --origin <preview-url>`
Expected: all local tests PASS; verifier confirms Preview does not expose a working authenticated/AI API.

- [ ] **Step 5: Commit**

```bash
git add docs/vercel-production-setup.md scripts/verify_vercel_deployment.py README.md vercel.json tests/test_vercel_config.py
git commit -m "docs(deploy): add Vercel production rollout guide"
```

## Self-review

- Spec coverage: Tasks 1–9 cover Vercel runtime, one-owner auth, Postgres state, Redis session/rate/quota state, OpenAI transport, frontend migration, explicit import, preview isolation, and deploy verification.
- Concurrency: Task 2 defines database revisions/import transactions; Task 4 exposes 409 behavior; Task 5 owns client write queues and cross-tab refresh; Task 7 owns Redis quota reservation.
- Security: Tasks 1, 3, 4, 6, and 9 each test a different trust boundary: secrets/config, cookie/session, state payload, provider transport, and deployed origin.
- Review focus: Each listed failure mode has an explicit owning task and test.
- Known manual gate: Vercel, Neon, Upstash, and OpenAI credentials must be entered by the account owner in their respective dashboards or secret-aware CLI prompts; they must never be pasted into chat, source, tests, or committed files.
