# Recommendation Follow-up Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 추천 활동을 실제로 해 본 후 날짜·후기를 기존 기록 입력 화면으로 전달하고, 활동 후 기분·경험 평가를 선택해 기존 일상 기록을 덮어쓰지 않고 같은 날짜의 별도 항목으로 저장한다.

**Architecture:** Existing `records` remains the one-per-day ordinary journal. A separate localStorage key holds selected recommendations identified by stable IDs and optional completed outcomes; the weekly view joins completed outcomes by date without mutating ordinary records. The existing entry screen gains a recommendation mode, prefilled in memory on handoff; only its final save persists an outcome.

**Tech Stack:** Static HTML/CSS, browser JavaScript, localStorage, Node built-in test runner, Playwright.

**Spec:** `docs/superpowers/specs/2026-11-03-recommendation-follow-up-design.md`

## Global Constraints

- Keep the approved C scrapbook styling and the existing regional-search flow; no server, external LLM, booking, account or deployment.
- Use the current browser-local calendar; do not permit future outcome dates.
- Keep 16 post-activity feeling choices and the existing five single-choice experience ratings; no 1–5 satisfaction scale.
- Preserve the `records` key and its legacy one-record-per-day format. Never replace an existing daily record with a recommendation outcome.
- No draft save: date/review/mood edits made during the follow-up form are discarded on cancel, back or reload before final save.
- Preserve the V1 archive; the feature worktree already has verified, uncommitted prior UI changes in `app.js`, `index.html`, `styles.css`, `tests/ui.test.cjs`. Before Task 1, run the full baseline suite and commit those prior changes as a separate commit (do not mix them with follow-up work); keep localhost:8000 serving this worktree.

## Review Focus

- A corrupted/blocked new-key storage read must block writes and preserve the raw value; test in Task 1.
- A quota failure during final save must keep the form visible and report failure; test in Task 3.
- Two recommended experiences on the same date must render as distinct items while keeping the original daily entry; test in Task 3.
- A date change during editing must move only the matching ID, not duplicate the entry; test in Task 3.
- Future dates or empty review/mood/rating must never create a completed outcome; test in Tasks 1 and 2.

---

### Task 1: Recommendation follow-up domain and storage

**Files:** Modify `core.js`; test `tests/core.test.cjs`.

**Interfaces:** Produces `readPlans(storage) -> {plans,error}`, `savePlans(storage,plans) -> {ok,error}`, `addPlan(plans,plan) -> plans`, `completePlan(plans,id,outcome) -> plans`, `validateOutcome(outcome,today) -> error|null`. A plan is `{id,activityName,category,recommendedAt,outcome:null|{date,review,moods,rating}}`, stored in `weekend-plans`; ID is supplied by the caller and remains stable during edits. Extend `recommend(records,offset=0,plans=[])` to include completed outcomes as signals. Later tasks consume these exact interfaces.

- [ ] Write failing core tests: storing two plans with distinct IDs and same date; completing/updating by ID without duplicating; rejecting invalid/future dates, blank review, missing mood/rating; preserving a malformed key; no-write on quota failure; a completed negative rating excluding its activity from a later recommendation, while a pending plan leaves recommendations unchanged.
- [ ] Run `TZ=Asia/Seoul node --test tests/core.test.cjs`; verify the new tests fail for missing behavior, not test setup.
- [ ] Implement the interfaces in `core.js`, retaining the old `recommend(records,offset)` behavior and legacy `records` unchanged. Storage writes only to `weekend-plans`; parse/validate before every write. Positive outcomes affect tag-based ranking; negative outcomes exclude the catalog candidate. Keep one pending plan per selected activity; after completion, later re-selection can create a new ID.
- [ ] Run `TZ=Asia/Seoul node --test tests/core.test.cjs` and `node --check core.js`; expect zero failures and exit 0.
- [ ] Commit only this task's `core.js` and `tests/core.test.cjs` once verified.

### Task 2: Selection, later access, and review-to-entry handoff

**Files:** Modify `index.html`, `app.js`, `styles.css`; test `tests/ui.test.cjs`.

**Interfaces:** Uses Task 1's `readPlans/savePlans/addPlan/validateOutcome`. UI states: `plans` (home/recommendation access to saved choices) and `followup` (selected plan: tried/not tried, date and review). `write` gains `sourcePlanId` plus in-memory date/review. Selecting a candidate saves a pending plan and retains the current region-search route. `주간 기록에 저장 →` validates date/review then opens `write` for that date with activity and review prefilled, but writes no outcome yet.

- [ ] Write failing browser tests: ‘해볼래요’ keeps location-search flow and adds a findable plan; an untried plan has no weekly outcome; ‘해봤어요’ date/review handoff opens `#write` (not `#weekly`) with the selected date/activity/review, while storage still contains `outcome:null`; cancel and reload discard the in-progress review; invalid/future date or blank review stays on follow-up form.
- [ ] Run `TZ=Asia/Seoul node --test --test-name-pattern='recommendation follow-up' tests/ui.test.cjs`; verify failure against current UI.
- [ ] Implement the minimum markup, styling and route state in `index.html`, `app.js`, `styles.css`. Reuse current mood/rating controls on `#write`; add a separate review field in recommendation mode and no 1–5 scale. Keep ordinary daily entries and their form unchanged. Do not transfer raw journal text to outbound search URLs.
- [ ] Run the focused UI tests and `node --check app.js`; expect zero failures and exit 0.
- [ ] Commit this task's markup, app, styles and focused tests, without staging unrelated dirty changes.

### Task 3: Final save, weekly display, editing and feedback

**Files:** Modify `app.js`, `index.html`, `styles.css`; test `tests/ui.test.cjs`, `tests/core.test.cjs` if feedback scoring requires a new case.

**Interfaces:** Uses Task 1 `completePlan/savePlans/recommend`. On final submit in recommendation mode, validate `date,review,moods,rating`, persist one outcome to `weekend-plans`, then navigate to the selected Monday–Sunday `#weekly`; merge ordinary records and completed plans by date for rendering. A recommendation row's edit button opens the same `#write` mode by plan ID and saves by that ID, including when date changes. An ordinary daily row keeps its existing date-based save path.

- [ ] Write failing UI tests: existing ordinary record plus two outcomes on one date remain three separately editable rows; changing one outcome's date moves only it; final save failure keeps entered content and shows error; completed negative evaluation removes the candidate on recommendation refresh; keyboard and 390px layout have no horizontal overflow.
- [ ] Run the focused UI tests and verify they fail due to missing behavior.
- [ ] Implement the final save, weekly rendering, edit routing and feedback wiring. Preserve typed input if storage writes fail; no success status until the actual write succeeds. Preserve browser back/forward target IDs and date. Keep user text inert via `textContent`.
- [ ] Run `TZ=Asia/Seoul node --test tests/*.test.cjs`, `node --check app.js`, `node --check core.js`, `git diff --check`; expect all green. Check the live `http://localhost:8000/` flow on desktop and 390px, including the already approved arrow styling and absent demo banner.
- [ ] Commit only the files changed by this task after verification; report any pre-existing uncommitted changes separately rather than silently folding them into the feature.
