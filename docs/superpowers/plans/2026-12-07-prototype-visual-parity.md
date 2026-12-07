# Approved mobile prototype visual parity

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Match the just-opened clean-home-v4.html prototype across existing product screens, without removing any functionality or installing example data.
**Architecture:** Keep existing DOM identities, event handlers, storage and mission logic. Add one last-loaded mobile visual stylesheet to map production components to prototype tokens and layout; make minimal semantic markup corrections. Do not replace product JS with prototype JS.
**Tech Stack:** Existing HTML/CSS/vanilla JS, Python bridge, Node/Playwright.
**Spec:** .superpowers/brainstorm/62008-1796576261/content/clean-home-v4.html; latest user instruction explicitly requires its appearance and all existing features.

## Global Constraints
- Reuse linked feat/week-navigation-demo-data worktree. Preserve unrelated untracked documentation.
- Keep five bottom destinations in approved order, record editing, date navigation, month/year summaries, recommendation categories/pagers/manual entry, guide content/save/reopen, AI disclosure/settings, saved activities/unfavorite, missions/unlocks/repeats, badges/source links/history/errors.
- Prototype synthetic dates/counts and AI example claims must never be installed. No live AI requests and no writes to real user's browser.
- Existing 119 Node/23 Python tests remain mandatory. Do not weaken functional assertions for a cosmetic task.

## Review Focus
- Actual prototype vs product home geometry/color/typography with identical synthetic fixture at 390px.
- Seven calendar cells on one row, long unbroken names at 320px, no horizontal overflow.
- Bottom nav fixed, labels/icons visible, no active pill background unlike approved prototype; controls not obscured.
- Additional product-only guide/settings/summary controls remain reachable and styled consistently.
- Storage warnings and errors remain prominent; focus/accessibility and history regression fixes retained.

### Task 1: Mobile visual parity with preserved behavior
Files: new mobile-ui.css, tests/prototype-parity.test.cjs; minimal index.html changes; ai_server.py STATIC allowlist.
- [ ] Add failing Playwright tests comparing prototype and product CSS values (paper/background/text/font/header/nav, home card geometry), weekly seven-column calendar, full navigation and overflow320/390. Use isolated synthetic storage and no model calls.
- [ ] Run tests, observe meaningful visual mismatches (RED).
- [ ] Implement mobile-ui.css mapping tokens/typography/spacing/card/button/tab/form/calendar/summary/mission/achievement styles. Register route and load stylesheet after existing modules. Simplify chrome/heading text to match prototype without dropping controls.
- [ ] Restart normal server for allowlist changes and rerun parity tests (GREEN). Capture comparable screenshot pairs and inspect visually, including non-home screens and 320px long-name case.
- [ ] Run full sequential Node suite, Python suite and git diff --check. Independent read-only review, fix any Important regressions with tests.
- [ ] Commit only scoped changes, retain running localhost:8011 product preview, report actual verification and any deliberate data-driven differences.
