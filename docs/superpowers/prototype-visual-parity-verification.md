# Prototype visual parity verification

Reference: `tests/fixtures/approved-clean-home-v4.html` (frozen copy of the latest approved prototype, originally `.superpowers/brainstorm/62008-1796576261/content/clean-home-v4.html`).

Implementation retains existing JS/business logic, DOM IDs and localStorage models. `mobile-ui.css`, loaded last and registered on the normal server, maps existing screens to reference paper/green tokens, system typography, 430px shell, 22px gutters, rounded cards, segmented tabs and fixed icon navigation. Common journal title stays above all three tabs; achievement counters move into the reference-style overview. Header back remains available; synthetic labels/dates/counts are not shipped as actual data.

## Evidence
- New parity tests observed RED for body/font tokens, old home chrome/card geometry, four-column calendar and journal title below tabs; then GREEN after presentation changes.
- Prototype-vs-product home bounding boxes match within 2px at 390px for capture/resume/stats/discovery. This is component geometry verification, not a claim of identical whole-page screenshots.
- Reference background, text, font, shell gutter/header/nav tokens are compared directly using computed styles.
- Seven day cells share one row. Week arrows now sit above the row, as the approved prototype shows. The two old geometry assertions were updated; all original week-date navigation, history, demo preservation and current-week assertions remain.
- Separate browser contexts at 320px and 390px exercise five destinations, active labels, fixed nav, end controls and a 150-character unbroken saved name. Stored originals remain unchanged by viewing.
- Screenshots inspected: home390 with equivalent synthetic data versus prototype; home320; shared record title/achievement overview; ordinary guide/mission details. Snapshots are scratch artifacts, not installed user records.
- Latest full normal-server Node suite after calendar-label follow-up: 125/125. Python suite: 23/23. `git diff --check` clean.
- Review verification caveat (deferred): reviewer and parent each observed a full serial run at 123/124 due to `tests/ai-ui.test.cjs:62` (`save clears fixed menu`). Isolated rerun and instrumented clicks were unobstructed; latest full suite passed125/125. This does not establish a root-cause fix for the intermittent assertion. No confirmed blocking product regression was found; do not describe the suite as unconditionally stable.
- Follow-up user request: calendar tiles now contain only weekday and unpadded day, e.g. `월 / 7`. Full ISO date/action remains in accessible labels; recorded-state color, today border, future-date disabling, selecting/editing and week navigation remain. Added test observed RED→GREEN and targeted parity/UI20/20; latest full125/125. Screenshot calendar-weekday-only.png inspected at390px and overflow checked320px.

## Final review decisions

Fresh independent review of386550a..a2db865 found no Critical or confirmed Important issues. No additional reviewer writes were made.

Rulings carried from execution:
- Old side-arrow geometry assertions now check above-calendar geometry because the latest approved prototype takes precedence; all functional history/date/current-week checks retained. Cost if wrong: visual placement/tests only.
- Header back control and additional real-data, safety/settings controls remain even though the illustrative prototype is smaller. Cost if wrong: cosmetic placement/copy only, no storage migration.
- Single approved visual task executed inline without reopening design questions. Cost if wrong: presentation revision only.
- Live AI and real-profile/browser inspection remain excluded as expressly required; prior functionality is covered by mocked tests and synthetic contexts, not a new live guarantee. Cost if wrong: live integration defect would need separate consented validation.
- Exact screenshots beyond home need not equal synthetic examples where preserved production-only controls/data differ. Cost if wrong: additional visual iteration; no feature removal authorized.

Deferred minor: intermittent guide final-control visibility assertion described above. No confirmed product failure and no unrelated speculative fix applied.
- Actual user-browser storage untouched; no live model calls. AI functionality remains covered by explicit mocked responses, not a new live generation verification.

## Scope choices
- Product-only controls (week history/current week, all summary metrics, manual activity input, AI settings, identity correction, storage recovery and guide safety copy) remain reachable and follow the reference styling.
- Real date, actual records/counters and supported drawing catalog remain the source of truth. The prototype's example achievements are never copied into production storage.
- The ordinary back button is retained in the header instead of taking additional vertical space from the reference content layout.
