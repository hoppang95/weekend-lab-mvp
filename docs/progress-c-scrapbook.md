# SDD ledger — plan: docs/superpowers/plans/2026-10-29-c-scrapbook.md

Pre-flight: Task 1 core.js interfaces consumed by Task 2 app.js; consistent. Task 3 exercises same UI/data contracts.
Ruling: No Git repository exists; use approved in-place backup, retain this ledger rather than Git-dependent task scripts — prevents unauthorized repository initialization — cost: no commit-level rollback, original HTML backup available.
Ruling: Replace source-text UI contract tests with real browser behavior tests — TDD reference rejects tests that only grep implementation — cost: browser tooling needed for UI suite.
Task 1 started: Node v24.21.0; existing HTTP server port 8000 returns 200; original backed up to backups/index-before-c.html. No baseline test suite exists.
Task 1: complete — 8 core tests RED (missing functions) → GREEN. TZ=Asia/Seoul node --test tests/core.test.cjs.
Task 2: complete — 4 browser scenarios RED on old MVP → GREEN on C implementation; full suite 12/12. Tests use independent ephemeral Playwright contexts, never user's browser storage.
Ruling: Reload preserves the current hash view, so browser test now checks weekly persistence rather than assuming home — intentional navigation continuity — cost: bookmarked form reloads saved content rather than unsaved draft.
Ruling: Today's entry loads today's existing record, if any, instead of blanking it — prevents accidental overwrite of an existing entry — cost: editing today requires replacing its text intentionally.
Task 3: complete — reviewer found two Important issues, no Critical/Minor. Both reproduced independently with failing tests and fixed in one pass; final suite 14/14, syntax checks clean, HTTP 200.
Final: fixed history date/save target restoration — history restores the date and save target across back and forward RED→GREEN.
Final: fixed runtime read failure recovery banner — runtime storage corruption shows recovery and retry preserves unsaved input RED→GREEN.
Final: Ruling: Do not reinterpret legacy UTC-derived dates — original intended local date cannot be established — cost: existing date offsets remain until user edits records.
Final: Ruling: External live event collection, login and server storage remain excluded per approved scope — cost: local-only persistence and outbound search rather than live results.
Final review: no deferred minors. No Git merge/push/cleanup performed because the project is not a repository; backup and ledger retained.
Visual verification: four screens × two widths (1280/390), eight captures in docs/screenshots; no horizontal overflow or page errors. Visually inspected desktop home/recommendations and mobile form/weekly. Theme audit: no generic gradient, glass, icon filler or fake metrics; editorial warm paper / terracotta vocabulary retained. Browser harness capture timed out after changing emulation; independent Playwright captures used successfully.
