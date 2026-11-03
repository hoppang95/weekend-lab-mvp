# Record-Based AI Recommendation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an opt-in OpenAI recommendation flow that first reads full actual records, later reuses a preference digest, and joins both generated and custom choices to the existing journal.

**Architecture:** Keep the existing browser-owned `records`/`weekend-plans` format. Add pure snapshot/cache functions in `core.js`, a localhost-only Python stdlib server that serves the static app and proxies structured OpenAI Responses calls, and a browser recommendation controller that connects the new choice screen to existing planning and follow-up. Cache suggestions/digest locally by record fingerprints; never store source records server-side.

**Tech Stack:** Existing vanilla HTML/CSS/JS, Node built-in test runner + Playwright, Python 3 stdlib `http.server`/`urllib`/`unittest`, OpenAI Responses API structured outputs. No production dependencies.

**Spec:** `docs/superpowers/specs/2026-11-03-record-based-ai-recommendation-design.md`

## Global Constraints

- Keep C scrapbook design, A/B recommendation groups, weekly `<`/`>` arrows, regional search links, and same-date daily vs recommended experiences separate.
- First AI call includes all non-demo daily records and all completed experience reviews verbatim; never silently truncate, transmit demo entries, or treat damaged storage as empty.
- Only explicit `AI 추천받기` / `새 추천 만들기` actions may call OpenAI. No extra call on `해볼래요`; three variants plus `내 마음대로 할게요` appear for each selected topic.
- Unchanged-record re-entry reuses suggestions; a regenerate call uses digest rather than old full reviews. Only appended records can use digest + new raw records; edit/delete invalidates old digest and next request reprocesses full actual records with disclosure.
- Key remains server-side via `OPENAI_API_KEY`; never commit, print, or expose it to browser. Do not log user request bodies or reviews. Bind to 127.0.0.1.
- Never claim generated venues, schedules, prices, or availability are verified. Show actual input/output token usage after a successful request.

## Review Focus

- Storage has valid old journal but malformed AI cache: preserve old journal, show recoverable cache error, never silently overwrite corrupt raw values (Task 1 tests).
- A completed plan edited/removed between AI calls: stale digest/result never survives; next request uses current full records, not the old review (Tasks 1 and 3 tests).
- Slow or unsuccessful upstream call and rapid repeated clicks: show one request in flight, preserve existing cached result on failure, do not report success (Tasks 2 and 3 tests).
- Model returns refusal, incomplete output, malformed JSON, duplicate or wrong-sized arrays, or HTML-like strings: fail closed or render inert text, never persist unusable output (Tasks 2 and 3 tests).
- Cached results after reload, origin changes, and API server absent: reload on the same origin reuses valid cache; no automatic requests; previous journal flows work without the API server (Task 3 tests).

---

### Task 1: Canonical actual-record snapshots and local AI cache

**Files:**
- Modify: `core.js`
- Test: `tests/core.test.cjs`

**Interfaces:**
- Produce `C.aiEntries(records,plans) -> [{key, date, activityName, moods, rating, review?}]`, sorted by `key`; only actual daily entries and completed outcomes, never demo or pending plans.
- Produce `C.aiChanges(previousFingerprints, entries, digest) -> {mode:'initial'|'refresh'|'append', entriesToSend, fingerprints}`; hash canonical fields with Web Crypto SHA-256 in browser, and treat missing/changed/deleted keys as rebuild (`initial`), only new keys as `append`, unchanged as `refresh`. The JS helper may be async.
- Produce `C.readAICache(storage)`, `C.saveAICache(storage, cache)`, `C.clearAICache(storage)` for a versioned key `weekend-ai-cache`. Cache contains only result, digest, fingerprints, token usage, and no duplicated raw entries. Invalid cache reports an error; never alters `records` or `weekend-plans`.

- [ ] **Step 1: Write failing core tests** asserting demo exclusion, full original reviews, pending-plan exclusion, stable sorting, `initial`/`append`/`refresh`/edit/delete transitions, legacy records/plans untouched, corrupt AI cache reported, quota failure and explicit cache clearing.
- [ ] **Step 2: Run `TZ=Asia/Seoul node --test tests/core.test.cjs`** and observe the new tests fail because the interfaces are not implemented.
- [ ] **Step 3: Implement the three interfaces in `core.js`** using structured entries and content hashes; never infer demo provenance from its date. Reject invalid cache without overwriting it; provide an explicit clear operation for derived data.
- [ ] **Step 4: Rerun `TZ=Asia/Seoul node --test tests/core.test.cjs`**; all core tests pass.
- [ ] **Step 5: Commit** `core.js` and `tests/core.test.cjs` as `feat: snapshot actual records and cache AI recommendations`.

### Task 2: Local OpenAI endpoint and protocol validation

**Files:**
- Create: `ai_server.py`
- Create: `tests/test_ai_server.py`
- Modify: `README.md`

**Interfaces:**
- Provide `GET /` and the existing static paths, `POST /api/recommend` accepting `{mode, entries?, digest?, previousNames?}` and returning `{summary,a,b,usage}`. `a`/`b` each have exactly 3 `{name,description,reason,variants:[name,name,name]}` objects. `usage` has `input_tokens` and `output_tokens` as reported by the provider.
- `initial`: all current actual entries; `append`: existing digest plus newly added entries; `refresh`: digest and previous names only. On edits/deletes browser sends `initial` again after informing user.
- Server invokes Responses API with `store:false`, configurable `OPENAI_MODEL` (default `gpt-4o-mini`), JSON schema output, and `OPENAI_API_KEY` from environment. Never accept a model, URL, or key from the browser. Configure a test-only upstream URL via server construction (not client input).

- [ ] **Step 1: Write failing `unittest` cases** for static serving, origin/JSON/body-size restrictions, absent key, true upstream payload with full review text, all three request modes, provider timeout/error, refusal/incomplete/malformed output, exactly 3 unique variants per topic, inert string values, and usage passthrough; fake upstream locally without a real key.
- [ ] **Step 2: Run `python3 -m unittest discover -s tests -p 'test_ai_server.py' -v`** and verify the new suite fails before implementation.
- [ ] **Step 3: Implement `ai_server.py`** bound to 127.0.0.1, serving only known project assets and API path. Enforce body and string limits, no request logging, no CORS, exact same-origin POST checks and JSON content type; return safe errors with no secret/provider body leakage. Validate structured response before returning it.
- [ ] **Step 4: Rerun the unittest suite** and verify it passes, then smoke-test `GET /` on a separate free port without touching the existing origin's localStorage.
- [ ] **Step 5: Update `README.md`** with safe environment-variable setup (user sets locally, never in chat), new local server invocation, inability to perform live OpenAI calls without a key, model override, and local cache/privacy behavior.
- [ ] **Step 6: Commit** these files as `feat: proxy structured AI suggestions from localhost`.

### Task 3: Opt-in recommendation UI, 3+1 choices, and follow-up

**Files:**
- Modify: `index.html`, `styles.css`, `app.js`, `core.js` only if Task 1 interfaces require a narrow extension
- Create: `tests/ai-ui.test.cjs` (isolated browser contexts and route interception)
- Modify: `tests/ui.test.cjs` (cache-version assertion and regression expectations only)

**Interfaces:**
- Consume Task 1 snapshot/cache helpers and Task 2 `/api/recommend` protocol. UI states: local rules (accurately labeled), AI request pending, AI suggestions, variants/custom input, and recoverable failure.
- Save a plan only after selecting a concrete variant or submitting a nonblank custom activity. Preserve `recommendedName` as the original topic and `activityName` as the chosen concrete activity; legacy stored plans remain readable. On `#plan` and `#results` use concrete activity for search and later journal.

- [ ] **Step 1: Write failing Playwright tests** verifying no request on page entry; explicit initial request contains actual reviews but no demo; A/B each 3 topics and each topic 3+1 choices; blank custom input blocks; both AI and custom paths reach regional search, existing follow-up form and separate completed weekly entry.
- [ ] **Step 2: Add failing tests** for unchanged-data cache reuse after reload; explicit regenerate sending digest without old reviews; append sends only new entries; edited/deleted record invalidates result and forces full reanalysis; cache reset; failed/slow API response and repeated clicks; output token display, XSS text, keyboard and 390px layout.
- [ ] **Step 3: Run `TZ=Asia/Seoul node --test tests/ai-ui.test.cjs`** with the app on a test port and confirm the new tests fail before implementation.
- [ ] **Step 4: Add the opt-in controls, disclosure, token count, variant page and custom-input validation in `index.html`/`styles.css`**, preserving the existing visual grammar. If the server is unavailable, existing rules stay labeled as rules.
- [ ] **Step 5: Implement `app.js` UI states and selection flow** with `textContent`/DOM nodes, explicit fetch only, response validation, cache read/write, safe pending/failure handling, and plan creation at concrete selection. Do not discard the previous valid cached result when regeneration fails. Bump all static-asset version strings in `index.html` and the corresponding UI assertion.
- [ ] **Step 6: Run the new UI tests and existing tests** on the test port; fix any regression without deleting the user's browser data.
- [ ] **Step 7: Commit** as `feat: connect AI and custom choices to journal flow`.

### Task 4: Final verification and handoff

**Files:**
- Modify: `README.md` only if verification uncovers a setup/documentation discrepancy
- Test: `tests/*.test.cjs`, `tests/test_ai_server.py`

**Interfaces:** No new product interface; check the integrated app end-to-end.

- [ ] **Step 1: Run `TZ=Asia/Seoul node --test tests/*.test.cjs` and `python3 -m unittest discover -s tests -p 'test_ai_server.py' -v`** against the actual new server with a fake OpenAI upstream; inspect failures and fix before proceeding.
- [ ] **Step 2: Exercise desktop and 390px mobile browser flows** from recommendation through custom/AI selection, external search query, review, mood/rating and separate weekly entry. Verify explicit API call count and cache reuse, and inspect network/body for demo exclusion and key absence.
- [ ] **Step 3: Verify no API credential is present in tracked files, browser JS, network response or logs.** A live OpenAI request is only attempted if a key is already available; otherwise report that external live verification remains pending and show the user the local setup path without requesting the value in chat.
- [ ] **Step 4: Run `git diff --check` and `git status --short --branch`**; document what is verified versus blocked by missing key. Commit any final documentation-only correction.
