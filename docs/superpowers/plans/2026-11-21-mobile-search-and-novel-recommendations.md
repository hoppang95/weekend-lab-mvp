# Mobile Search and Novel Recommendations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add server-mediated live place/event search to the Weekend Lab activity flow and make the AI's B collection intentionally unlike the user's recorded experiences.

**Architecture:** Keep all third-party calls in `ai_server.py`, extending the existing loopback-only server with a validated same-origin search endpoint. The AI recommendation schema adds a validated `searchIntent` per topic so the browser carries purpose-specific place/event queries through variant selection; `app.js` requests and renders normalized live results instead of generating only Naver links. The culture-event integration is optional and silently omitted on provider failure or no valid future events.

**Tech Stack:** Browser JavaScript, Python standard-library HTTP server/client, Naver Search API, Culture Portal/Open Data API, Node test runner + Playwright, Python unittest.

**Spec:** `docs/superpowers/specs/2026-11-21-mobile-search-and-novel-recommendations-design.md`

## Global Constraints

- Keep all provider credentials server-side in `NAVER_CLIENT_ID`, `NAVER_CLIENT_SECRET`, and `CULTURE_API_KEY`; never write values to code, localStorage, HTML, browser requests, or logs.
- Only accept same-origin browser requests and return validated, bounded JSON.
- Use only actual provider results; do not substitute example venue/event content.
- Hide, rather than erroring or fabricating, the event section when the culture provider is unset, fails, or has no valid future/current result.
- Preserve the existing Sophie loopback restriction and toolset safety gate.
- Keep “활동 후 기분” as a reaction to the activity, not a general mood.

## Review Focus

- Missing Naver credentials must not cause a browser-visible secret or a third-party request; add server test in Task 1.
- A malicious `javascript:` or malformed provider link must be rejected before JSON is returned; add server test in Task 1.
- Culture-provider failure must preserve successful place results and omit `events`; add server test in Task 2.
- Naver HTML emphasis markup and overlong query parameters must not reach the DOM or provider; add server test in Task 1.
- Empty live results must show a location/activity retry state, while a missing event feed produces no empty event panel; add UI test in Task 3.

---

### Task 1: Validated Naver place-search proxy

**Files:**
- Modify: `ai_server.py: STATIC, Handler.do_GET, create_server`
- Modify: `tests/test_ai_server.py: FakeUpstream and ServerTests`

**Interfaces:**
- Consumes: `GET /api/search?region=<str>&activity=<str>` from the same HTTP origin.
- Produces: `search_places(server, region: str, activity: str) -> list[dict]` where every item has `title`, `category`, `address`, and an HTTPS `link`; `GET /api/search` returns `{"places": [...], "events": [...]}`.
- Environment: `NAVER_CLIENT_ID` and `NAVER_CLIENT_SECRET` are consumed only in the server process.

- [ ] **Step 1: Write failing Python tests for the Naver request and response contract**

Add tests that mock `urlopen` or a dedicated fake search server and assert:

```python
status, body = self.search(region='성북구', activity='색을 찾는 사진 산책')
self.assertEqual(status, 200)
self.assertEqual(body['places'][0], {
    'title': '성북 사진관', 'category': '사진,스튜디오',
    'address': '서울 성북구 ...', 'link': 'https://...'
})
```

Also assert a `<b>`-marked provider title is normalized, bad same-origin/input requests are rejected, missing Naver configuration does not contact the provider, and invalid outbound links are not returned.

- [ ] **Step 2: Run the focused server tests to verify failure**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_search_places_contract -v`

Expected: FAIL because `/api/search` and its helper do not exist.

- [ ] **Step 3: Implement `search_places(server, region: str, activity: str) -> list[dict]` and route `/api/search`**

Use `https://openapi.naver.com/v1/search/local.json` with a percent-encoded `<region> <activity>` query and a maximum display of five. Validate all query fields before calling Naver; strip only Naver title emphasis tags; validate output link scheme; use road address then address fallback. Return a non-secret 503 configuration error when Naver keys are absent, 400 for invalid query input, and 502 for a provider failure.

- [ ] **Step 4: Run the focused server tests to verify pass**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_search_places_contract tests.test_ai_server.ServerTests.test_search_rejects_bad_link_and_missing_key -v`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai_server.py tests/test_ai_server.py
git commit -m "feat: add validated Naver place search proxy"
```

### Task 2: Optional culture event/exhibition enrichment

**Files:**
- Modify: `ai_server.py: search endpoint helpers`
- Modify: `tests/test_ai_server.py: culture provider test fixtures`
- Modify: `README.md: execution and data-transmission notes`

**Interfaces:**
- Consumes: valid `region` and `activity`, plus optional `CULTURE_API_KEY`.
- Produces: `search_events(server, region: str, activity: str, today: date) -> list[dict]`; output items contain `title`, `period`, `venue`, and HTTPS `link`.
- Failure behavior: unavailable/unconfigured/invalid culture data returns `[]` and does not fail a successful place response.

- [ ] **Step 1: Write failing Python tests for event filtering and graceful omission**

Add tests with a fake culture payload containing an ended event, a future event, and an unsafe link. Assert only valid current/future events remain. Add a separate test that forces the culture call to fail and asserts HTTP 200 with valid `places` and `events == []`.

- [ ] **Step 2: Run the event tests to verify failure**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_search_events_filters_invalid_and_ended_items tests.test_ai_server.ServerTests.test_event_provider_failure_does_not_hide_places -v`

Expected: FAIL because the optional event helper does not exist.

- [ ] **Step 3: Implement `search_events` against the selected Culture Portal/Open Data event endpoint**

Build the request from server-held credentials; normalize HTML/text, period, venue, and only HTTPS detail links. Treat unsupported schemas, invalid dates, no key, no results, and network/provider errors as an empty list. Do not log payloads or key values.

- [ ] **Step 4: Document runtime configuration and fallback behavior**

Update `README.md` with the three server environment variable names, the fact that Naver search is required for live search, and that event/exhibition results are optional and omitted if unavailable. Do not add secret values or setup commands that echo secrets.

- [ ] **Step 5: Run the event tests to verify pass**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_search_events_filters_invalid_and_ended_items tests.test_ai_server.ServerTests.test_event_provider_failure_does_not_hide_places -v`

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add ai_server.py tests/test_ai_server.py README.md
git commit -m "feat: add optional culture event search"
```

### Task 3: Live result rendering and external result links

**Files:**
- Modify: `index.html: #results markup`
- Modify: `app.js: region submission, search loading/error state, renderResults`
- Modify: `styles.css: result state styles`
- Modify: `tests/ai-ui.test.cjs: post-choice search coverage`

**Interfaces:**
- Consumes: same-origin `GET /api/search?region&activity` JSON response.
- Produces: actual place cards; conditional event cards; no event section for `events: []`; outbound links with `target="_blank"` and `rel="noopener noreferrer"`.

- [ ] **Step 1: Write failing Playwright tests for live result behavior**

Add a route for `/api/search` and test that choosing an AI variant, entering `성북구`, and submitting shows normalized place name/category/address plus its link. Add a second response with `events: []` and assert no event-section heading exists. Add an empty-places response and assert retry copy without fabricated cards.

- [ ] **Step 2: Run the focused UI test to verify failure**

Run: `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test --test-name-pattern='live search' tests/ai-ui.test.cjs`

Expected: FAIL because the browser does not call `/api/search` or render returned items.

- [ ] **Step 3: Replace generated search links with `requestSearch(region, activity)` and `renderResults(data)`**

On region submit, show a compact loading state, call the endpoint with encoded parameters, and render only text content through DOM APIs. Render place cards first; render the event section only for non-empty valid events; leave external links with explicit new-tab/noopener attributes. Handle 400, 503, 502, malformed JSON, network failure, and zero-place results with retryable Korean copy.

- [ ] **Step 4: Run the focused UI test to verify pass**

Run: `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test --test-name-pattern='live search' tests/ai-ui.test.cjs`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add index.html app.js styles.css tests/ai-ui.test.cjs
git commit -m "feat: render live place and event search results"
```

### Task 4: Strongly differentiated AI B collection

**Files:**
- Modify: `ai_server.py: INSTRUCTIONS`
- Modify: `tests/test_ai_server.py: provider payload assertions`
- Modify: `tests/ai-ui.test.cjs: collection semantics labels if copy changes`

**Interfaces:**
- Consumes: existing validated journal payload and current `a`/`b` output schema.
- Produces: unchanged schema where B instructions explicitly require a different activity mechanism, setting, social format, and category from both user history and A, and require the reason to name the contrast.

- [ ] **Step 1: Write a failing server test for the Sophie/OpenAI prompt contract**

Assert the provider instruction payload includes a precise B-collection rule such as: “B must maximize novelty against recorded activities and A by changing activity mechanism, setting, or social format” and “the reason must state the contrast.” Assert this does not alter the JSON output schema.

- [ ] **Step 2: Run the focused test to verify failure**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_b_collection_prompt_requires_novelty -v`

Expected: FAIL because the prompt does not yet require the stated contrast dimensions.

- [ ] **Step 3: Update `INSTRUCTIONS` with the B novelty contract**

Keep the existing Korean, schema-only response, no-invented-real-world-facts, and unique-name constraints. Add exact novelty criteria for B and an explicit explanation requirement in each B item’s `reason` field.

- [ ] **Step 4: Run the focused test to verify pass**

Run: `python3 -m unittest tests.test_ai_server.ServerTests.test_b_collection_prompt_requires_novelty -v`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ai_server.py tests/test_ai_server.py tests/ai-ui.test.cjs
git commit -m "feat: require novel AI B recommendations"
```

### Task 5: Full regression and opt-in smoke verification

**Files:**
- Modify only if regression failures require a minimal scoped fix.

**Interfaces:**
- Consumes: completed Tasks 1–4 and configured optional provider credentials for manual live checks.
- Produces: verified offline suite, with live provider checks explicitly separated.

- [ ] **Step 1: Run offline server and core tests**

Run: `TZ=Asia/Seoul node --test tests/core.test.cjs && python3 -m unittest discover -s tests -p 'test_*.py' -v`

Expected: all tests PASS.

- [ ] **Step 2: Run browser tests against the local Sophie server**

Run: `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/*.test.cjs`

Expected: all tests PASS; route-intercepted tests must not require live provider keys.

- [ ] **Step 3: Run live Sophie recommendation smoke only after confirming it is wanted**

Run: `WEEKEND_URL=http://127.0.0.1:8011 node scripts/live-sophie-smoke.cjs`

Expected: one synthetic-record Sophie request passes; this consumes one model request and must not read a user browser’s journal.

- [ ] **Step 4: Verify manual real-search readiness without exposing secrets**

With credentials configured outside the repository, search a non-sensitive sample activity and region; confirm cards use provider-returned content and event section omission works when no valid event is returned.

- [ ] **Step 5: Commit**

```bash
git add -A
git commit -m "test: verify live activity search flow"
```

## Self-Review

- Spec coverage: Tasks 1–3 cover validated place/event search, link rendering, hidden event fallback, credentials, and mobile output; Task 4 covers the A/B semantic change; Task 5 covers regression and opt-in checks.
- Type consistency: `search_places`, `search_events`, and `/api/search` share the normalized item fields documented in the spec and consumed by `renderResults`.
- Review focus: each listed failure class is assigned a named server or UI test in Tasks 1–3.
- Proportion: the plan specifies interfaces and testable behavior without embedding implementation bodies.
