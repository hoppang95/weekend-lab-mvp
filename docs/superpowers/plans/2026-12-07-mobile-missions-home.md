# Mobile missions, achievements and compact home Implementation Plan

> For agentic workers: REQUIRED SUB-SKILL use superpowers:executing-plans, with one focused independent mission workstream and one whole-branch review. Steps use checkbox syntax.

Goal: Implement the approved connected prototype, including the compact capture-first home, fixed difficulty missions and achievements under 기록 보기.
Architecture: Persist mission attempts as optional metadata on existing weekend-plans entries, so completed attempts naturally appear once in current weekly and summary views. A pure mission engine owns fixed versioned content/progression. Add focused home/achievement modules rather than rewriting journal logic.
Tech stack: Vanilla JS/CSS, existing Python bridge, node:test/Playwright, unittest.
Spec: docs/superpowers/specs/2026-12-07-hobby-mission-integration-design.md plus approved prototype .superpowers/brainstorm/62008-1796576261/content/clean-home-v4.html (raw full source; no copying truncated long lines).

## Global constraints
- Existing linked worktree /home/user/weekend-lab-mvp/.worktrees/feat-week-navigation-demo-data, not main. Preserve unrelated untracked documents.
- Existing browser origin http://localhost:8011/ and storage keys remain. No seeded production data and no bulk legacy migration.
- Preserve weekly records/default tab, ordinary capture, summary, guide, blacklist, unfavorite protections.
- No live AI calls or Sophie configuration changes; missions/catalog browsing need no model calls.
- Initially support curated 드로잉 only; explicitly show missions unavailable for unsupported hobbies and retain ordinary experience path. Do not claim all generated hobbies have missions.
- Easy→medium→hard, three task choices per difficulty; ONE performed mission awards its difficulty and unlocks only the next difficulty. Previous difficulty/repeats allowed; no retroactive ordinary-record linkage.
- Badge is experience recognition, not expertise. Low feedback does not erase completion, but retains automatic recommendation exclusion. Manual continuation may proceed with notice.

## Shared interfaces (locked before parallel work)
mission-engine.js exports CommonJS and window.WeekendMissions. catalog() returns array of supported hobbies {key:'드로잉',name:'드로잉',version:1,levels:[{id:'easy'|'medium'|'hard',label,missions:[{id,title,description,steps:string[],materials:string[],tips:string[]}]}]}. getHobby(key) returns hobby|null (accept aliases via existing policy). getMission(id) returns {hobbyKey,hobbyName,catalogVersion:1,difficulty:'easy'|'medium'|'hard',difficultyLabel,...mission}|null. progress(plans) returns array {hobbyKey,hobbyName,unlockedDifficulty:'easy'|'medium'|'hard',badges:[{difficulty,label,sourcePlanId,earnedAt,activityDate}],completedMissionCount,attemptCount}; do not create progress entries from unsupported or invalid metadata. Difficulty dates/identity immutable from editable text.
Plan mission metadata: mission:{version:1,catalogVersion:1,hobbyKey:'드로잉',missionId:string,difficulty:'easy'|'medium'|'hard'}. On first completion store missionCompletedAt ISO timestamp and preserve it on edits. A new deliberate attempt gets a new ID; repeated submit uses same attempt ID. Pending mission is not an activity. hiddenFromSaved hides only saved membership.
window.WeekendApp exposes go(view),openDay(date),openRecommendedDay(id,date,review),openSavedGuide(id),openMissions(hobbyKey,source='saved'),openMission(missionId,source='saved'),openPlanRecord(id). openPlanRecord finds outcome, navigates weekly at activity week and allows source row inspection, not a second record. Publish after initialization; dispatch weekend:ready when ready, weekend:view with detail {view} after navigation and weekend:data after successful mutation; storage events remain supported.
window.WeekendJournal exposes openTab('records'|'summary'|'achievements',{year?,month?,mode?}={}) and navigates to weekly through WeekendApp. Schedule tab selection after weekly reset observer so shortcuts do not revert to default. Normal bottom-nav weekly entry remains records.

## Review focus
- concurrent completion/unfavorite or corrupted storage must not lose other records or award unsaved progress (Task 1 browser tests).
- edited mission description/date/rating must preserve immutable mission/source identity and earnedAt (Tasks 1/2 tests).
- forged/unknown metadata, locked difficulty stale form, double submit and repeated attempt must not create impossible badges (Task 1 pure+UI tests).
- latest lowest feedback remains excluded from automatic recommendations while manual existing challenge and home explicit saved resume work (Tasks 1/2 tests).
- home or result shortcuts, fresh reload and browser back must keep exact identities/current tabs, 320px long text must not overflow (Task 2 tests).

### Task 1: Mission engine and app integration (focused workstream)
Files: mission-engine.js, missions.css, app.js, core.js only optional validation/data preservation, index.html guide/plans/new mission sections/script tags only, ai_server.py STATIC additions, tests/missions.test.cjs, tests/missions-ui.test.cjs. Do not modify home original markup (parent replaces) or summary-ui.js/summary.css.
- [ ] Write pure tests for catalog progression ONE completion, unlocked task checks, repeat counts vs badge uniqueness, valid supported metadata, original award date retained; observe RED.
- [ ] Implement shared mission-engine API above, safe fixed drawing tasks from approved prototype, stable IDs/version.
- [ ] Write UI tests selecting hobby→optional mission, no autosave on browsing; explicit save and reload, direct performance without pending bookmark, locked levels and stale forms, multiple same-day outcomes without journal duplicate, low feedback and manual continuation, repeat/new ID vs double click, source edits, failure/corrupt storage/concurrent unrelated field preservation and completed hide. Observe RED.
- [ ] Implement mission navigation/content, form save path, repeat attempt, plans tabs and explicit optional link from supported ordinary guide. Expose WeekendApp/event interfaces. Keep app script validation/local provider path intact. Save result before deriving awards; no separate badge database.
- [ ] Run TZ=Asia/Seoul node --test tests/core.test.cjs tests/hobby-policy.test.cjs tests/hobby-summary.test.cjs tests/missions.test.cjs plus browser missions tests with WEEKEND_URL test server. Expect PASS. Commit only owned explicit files.

### Task 2: Compact home and achievement journal tab (parent inline)
Files: home-ui.js/home.css, achievements-ui.js/achievements.css, summary-ui.js, index.html home/head tags, README.md, tests/home-ui.test.cjs, tests/achievements-ui.test.cjs.
- [ ] Write real browser tests for initial capture-first state (no current-day ordinary record), after capture → content/edit, one pending mission resume exact ID, hide absent mission area, current-month aggregate from actual completed entries, badge shortcut, no model call, no startup storage writes, corrupted storage error (not fake zero).
- [ ] Run tests before implementation and observe RED.
- [ ] Implement compact home: one big today card, one explicit pending mission row, short monthly count+badge count with links, small discovery link. No all-mission dump, charts, duplicate achievement cards or forced AI refresh. Hook ready/view/data/storage events.
- [ ] Add records/summary/achievements accessible tabs preserving record default and existing summaries. Achievement panel has badge totals, distinct missions and attempts, badge vs completed list controls; supported hobby grouping, earned/unearned slots, badge detail with immutable earned date and linked dated source record; completed list links exact attempt. No synthetic production achievements. Home/saved badge shortcuts use same tab and weekly nav highlight.
- [ ] Test achievement empty/earned/new-award/repeated-attempt/edited-source/source-date/outcome hide cases and all shortcuts. Check existing weekly edits, monthly/yearly summary, 320/390px long labels/fixed nav clearance; run tests expect PASS.
- [ ] Document support limitation and actual storage/award policies. Version asset URLs and allowlist new files with Task 1 owner or parent integration. Commit explicit files.

### Task 3: Integrated verification and one independent review
- [ ] Restart app from intended checkout on same 8011 origin. Read back page and safe provider=sophie plus every new asset route 200.
- [ ] Run WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test --test-concurrency=1 tests/*.test.cjs and python3 -m unittest discover -s tests -p 'test_*.py'. Expect all PASS; report all failures by name.
- [ ] Capture home before/after, difficulty task list, earned result and source records in isolated browser contexts with synthetic records, never actual user browser storage.
- [ ] Independent whole-branch reviewer against base 6b34d7c; address Important findings with one RED→GREEN fix pass, record rulings/deferred minors and real test results. No merge/push without user choice.

## Self-review
Interfaces isolate mission app changes from additive home/results. Summary consumes completed plans unchanged. Parent and worker edit index in separate sections with targeted patches only; no concurrent whole-file rewrite or git add all. Prototype dates/seeds are not product values. This is implementation explicitly requested after the user approved the integrated prototype; no extra feature scope is invented.
