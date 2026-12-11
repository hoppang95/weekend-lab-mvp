# Generated hobby mission challenges implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (controller) and superpowers:test-driven-development (implementer). Steps use checkbox syntax.

**Goal:** An ordinary saved hobby can explicitly generate one persistent challenge using the current AI connection, then participate in all existing mission/record/badge flows.
**Architecture:** Separate generation API and validated catalog persistence; a pure catalog-aware mission engine retains curated defaults. Wire saved-card confirmation/generation and existing home/results/history through the same persisted catalog context, with per-hobby progression. Keep ordinary records untouched.
**Tech Stack:** Existing vanilla JS/UMD, Python loopback bridge/Responses API, Node test/Playwright, unittest.
**Spec:** docs/superpowers/specs/2026-12-08-generated-mission-challenges-design.md (read in full).

## Global Constraints
- Work ONLY in existing linked worktree /home/user/weekend-lab-mvp/.worktrees/feat-week-navigation-demo-data, branch feat/week-navigation-demo-data. Base ae06d56. Preserve unrelated untracked docs. No merge/push.
- Reuse current AI provider/secret handling; all live API/AI calls prohibited, even synthetic. Mock responses and independent browser contexts only. No real user browser/profile/config writes. Curated drawing version1 IDs and existing unknown data stay unchanged.
- Exactly3 difficulties×3 choices, ONE completion per difficulty, per-hobby unlock/badges, repeats not duplicate badges. Catalogs immutable, no automatic regeneration. No model request on browse, bookmark, resume or reload.
- Explicit pre-request disclosure and target-hobby confirmation. Send only selected hobby/activity data, never full journal. Strict schema and request/response identity validation server AND browser. AI text rendered inertly.
- Never activate unsaved catalogs or award before successful activity persistence; storage corruption/error is not empty data. Cross-tab saves re-read/merge safely; duplicate hobby reuses existing catalog. Removing source bookmark keeps progress/history.
- Retain five nav destinations, latest prototype styling, saved deletion, ordinary guides/manual activities, summaries, week calendar, history/draft regressions and existing tests.

## Review Focus
- Generated easy completion must not unlock a different hobby's medium, nor be counted as drawing; deterministic per-hobby totals across home/summary/achievements.
- A late generation response after source bookmark removal/edit cannot resurrect it or switch hobby identity; duplicates/races never replace a catalog with progress.
- Corrupt definition storage, quota failure and reload must never show successful generation/badges for a missing definition; preserve raw originals and recoverable errors.
- Generated task IDs may resemble curated IDs in malicious data; reject collision, wrong catalog/version and forged levels; old drawing attempts still resolve identically.
- Slow requests/malformed or dangerous content, browser Back and320px long-hobby content must leave confirmation/error/controls reachable without a second paid request.

### Task 1: End-to-end persistent AI mission challenge

**Files:**
- Create: mission-catalogs.js (strict versioned definitions validation/read/merge/save; UMD), optional scoped mission-generation.js/CSS, ai_missions.py (mission schema/prompt/validation), tests/generated-missions.test.cjs, tests/generated-missions-ui.test.cjs, tests/test_ai_missions.py.
- Modify: mission-engine.js, app.js, home-ui.js, achievements-ui.js, index.html, ai_server.py, README.md and relevant existing tests only when obsolete UI/API assumptions actually changed.
- Do not modify run_sophie.py or credentials/provider profiles.

**Interfaces:**
- Consumes current core readPlans/savePlans, helper/hobby canonicalization, mission engine curated API, WeekendApp openMissions/openMission/openPlanRecord and weekend events, existing summary and UI/history contracts.
- Produces POST /api/missions using existing configured provider (new explicit schema), persisted version1 `weekend-mission-catalogs` definitions with application-issued stable IDs, pure `WeekendMissions.withCatalogs(catalogs)` bound API retaining existing default exports. Catalog store exports documented validated read/save operations; implementation records exact shapes/operations in report for controller review.
- UI entry `이 취미로 미션 도전 만들기` → editable hobby confirmation + cost/wait disclosure → `미션 만들기` explicit submit. Existing catalog entry `미션 도전 보기`; loaded challenge uses existing mission navigation. No separate badge store. Fresh catalogs initially have no saved tasks, records or badges.

- [ ] Read spec and existing integration/validation/provider tests. Write RED unit tests for catalog validation/persistence, generated-ID resolution and independent per-hobby progression; Python RED tests for strict payload/result/hobby matching, provider request protections and timeout/error mapping.
- [ ] Implement minimal pure catalog store + bound engine + separate endpoint with same loopback/Origin/body/Sophie protections. Do not leak provider secrets; ensure no regression to existing recommendation proxy.
- [ ] Write RED browser tests for complete non-drawing flow, confirmation/cancel/no-auto-requests, reload/no-regeneration, home/source links, two hobbies with independent badges, errors/corruption/quota, double-click and stale source/concurrent catalog conditions, inert injected text and320/390px final controls.
- [ ] Integrate saved controls and dynamic context into all mission consumers; remove hardcoded drawing/global-difficulty assumptions only where required. Expose relevant generation usage/safety and target-hobby errors; no implicit bookmark.
- [ ] Exercise full generated flow through visible UI with mocked API; self-review external state readback. Run Node sequential all tests and Python suite. Keep complete logs in this plan's workspace. Known baseline intermittent `tests/ai-ui.test.cjs:62` save/fixed-nav assertion: record any occurrence by name, do not suppress or claim unconditional green. Latest baseline128 includes127pass/1known intermittent; isolated guide test passed.
- [ ] Update README and report exact catalog schema/APIs, verification commands and failures/limitations. Restart ONLY normal8011 server if Python routes changed; verify exact new asset routes and safe /api/provider. Commit scoped files; no actual AI requests.
- [ ] Return report status/commit hashes/tests/concerns. Controller separately reviews diff and re-exercises synthetic acceptance before declaring completion.
