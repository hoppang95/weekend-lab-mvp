# First-experience guides and hobby summaries Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement task-by-task. Steps use checkbox syntax.

Goal: Replace regional search with actionable guides and add monthly/yearly summaries without replacing weekly records.
Architecture: Extend structured recommendation output with guides, store guides only on explicit save, and use a separate pure summary module for deterministic statistics. Keep existing storage keys and weekly renderer.
Tech Stack: Vanilla JS/CSS/HTML, Python HTTP bridge, node:test, unittest, Playwright.
Spec: docs/superpowers/specs/2026-12-05-guide-and-summary-design.md

## Global Constraints
- Work in the existing linked worktree, not main. Preserve untracked documents and historical plans.
- Keep http://localhost:8011/ and the five bottom destinations. No personal-data or Sophie-profile changes.
- No live AI requests without separate consent. Use labeled test fixtures.
- Keep legacy record values and unknown fields. No demo auto-installation.
- Existing weekly records are the default; summaries are an additional tab.

## Review Focus
- Cached old recommendations and saved plans missing guides must remain readable without fabricated instructions (Task 1, 2 tests).
- Concurrent edits, invalid storage and unsafe AI strings must not overwrite records or execute HTML (Task 2 tests).
- Different hobby names sharing a key and same-day records must not distort counts (Task 3 tests).
- Month/year boundaries and older legacy ratings must not become new positive feedback (Task 3 tests).
- Back/forward, fresh reload and preserved topic positions must not save or invoke the model (Task 2, 4 tests).

### Task 1: Versioned structured guides
Files: ai_server.py, app.js, tests/test_ai_server.py, tests/ai-ui.test.cjs.
Interfaces: Each topic gains guides, an array of exactly three objects aligned with variants: {activityName:string,introduction:string,steps:[{title:string,description:string}],materials:string[],tips:string[]}. Guide version 1; policyVersion becomes 3 for recommendation caches and requests without changing feedbackVersion 2.
- [ ] Add server/browser fixture tests: guide activityName equals its variant; 2–5 steps, nonempty bounded strings; mismatched/missing/malformed guides rejected under version 3; old cache prompts explicit regeneration rather than silently interpreting missing guides.
- [ ] Run python3 -m unittest discover -s tests -p 'test_*.py' -v and affected browser tests; expect new assertions FAIL before implementation.
- [ ] Extend schema, result_valid, prompt and browser validation consistently. Preserve blacklist filtering and same-origin/auth controls. Instruct concrete actions, preparation, beginner/safety tips, no itineraries or invented venue facts.
- [ ] Run both affected suites; expect PASS. Commit explicit changed files with feat: add versioned first-experience guides.

### Task 2: Guide selection and explicit save
Files: index.html, app.js, styles.css, core.js if plan validation needs optional guide checks; tests/ai-ui.test.cjs, tests/mobile.test.cjs, tests/core.test.cjs.
Interfaces: chooseAIActivity(name) prepares selected guide state without storage writes. renderGuide() renders selected/saved guide using textContent. saveChosenGuide() reads latest plans and explicitly saves {existing plan fields,guideVersion:1,guide}; guide remains optional for legacy plans.
- [ ] Write browser tests: choose concrete activity shows first-experience guide and no region/search; plan count stays zero until save, then one after repeated clicks; reopen correct guide from plans and after reload; custom/legacy missing guide shows honest unavailable state; back restores topic/category/pager position; script-like guide renders text; save failure preserves existing plans and input; selection requests no model calls.
- [ ] Run WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/ai-ui.test.cjs tests/mobile.test.cjs; expect new tests FAIL.
- [ ] Replace plan/results region flow with guide view and integrate saved reopening without reintroducing mandatory reviews. Retain existing completion action. Update history state with guide identity and validate it on restoration; recheck blacklist before save. Migrate obsolete regional tests to guide behavior rather than merely deleting coverage.
- [ ] Run same tests plus core tests; expect PASS. Commit feat: replace region search with first-experience guide.

### Task 3: Pure summary aggregation
Files: new hobby-summary.js, new tests/hobby-summary.test.cjs; reuse hobby-policy.js aliases and hobby-aliases.json.
Interfaces: WeekendSummary.summarize(records,plans,{mode:'month'|'year',year:number,month:number,today:string},policy) returns {activityCount,activeDays,hobbyCount,categories:[{name,count}],frequent:[{name,count}],positive:[{name,count}],firstHobbies:string[],monthlyCounts:number[],error:null|string}. No storage/network side effects. Central documented deterministic category map; ambiguous keys map to 미분류.
- [ ] Write Node tests with explicit expectations: two daily entries plus one completed plan on the same day yield activityCount 3 and activeDays 1; incomplete plans and demo entries excluded; aliases collapse unique hobby keys; missing/legacy evaluations not counted positive; most recent date does not erase historical positive counts; month/year boundary filtering; future/invalid dates excluded; firstHobbies based on earliest overall record; unclassified records count as activity but not known hobbies; empty period zeroes; input immutability.
- [ ] Run TZ=Asia/Seoul node --test tests/hobby-summary.test.cjs; expect missing module/function FAIL.
- [ ] Implement pure aggregator, one record per activity, stable key-based groupings and explicit category fallback. Do not split a free-text journal into inferred multiple activities or deduplicate across daily/plan sources by text.
- [ ] Run TZ=Asia/Seoul node --test tests/core.test.cjs tests/hobby-policy.test.cjs tests/hobby-summary.test.cjs; expect PASS. Commit feat: aggregate monthly and yearly hobby summaries.

### Task 4: Summary UI and regression verification
Files: index.html, app.js, styles.css, tests/mobile.test.cjs, tests/ui.test.cjs, README.md.
Interfaces: renderSummary() consumes Task 3 output. Summary period state remains separate from selectedWeekStart. Normal weekly entry selects records; explicit summary tab/period changes render immediately without network or persistent writes.
- [ ] Write browser tests for default unchanged weekly view and editing; records/summary accessible tabs; month/year modes and year rollover; all metrics/category counts from synthetic fixture; yearly 12-month chart; empty periods and damaged storage show appropriate non-misleading messages; updated records reflected after returning; no AI calls; 390px and 320px layouts, fixed nav and last-control clearance; all five navigation destinations and keyboard tabs.
- [ ] Run affected browser tests; expect new assertions FAIL.
- [ ] Add tabs around—not replace—the original weekly content. Implement cards, category bars, frequency/positive lists, novelty chips, annual monthly chart with text equivalents and collapsible aggregation notes. Surface storage errors rather than showing fake zeroes. Add cache-busting asset versions and document category/legacy/exclusion rules.
- [ ] Run TZ=Asia/Seoul node --test tests/*.test.cjs with WEEKEND_URL set to a running updated server; run python3 -m unittest discover -s tests -p 'test_*.py' -v. Expect all PASS; report every failure explicitly.
- [ ] Capture monthly/yearly/guide screenshots using isolated browser contexts. Verify page and /api/provider safe endpoint after restarting the application server if Python changed. No live recommendation invocation.
- [ ] Commit feat: add monthly and yearly hobby summary views. Obtain one independent whole-branch review, resolve important findings using RED→GREEN tests, and report remaining limitations and actual verification results.

## Self-review
The two approved screens are covered; weekly edit behavior, guide generation/persistence and summary semantics are explicit. Task 2 consumes Task 1 guides; Task 4 consumes Task 3 summary shape. No location-search implementation from earlier plans is included. Proposed cache/schema and category decisions are stated in the spec and are not claimed to have been separately chosen by the user.
