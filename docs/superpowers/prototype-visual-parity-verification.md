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
- Full normal-server Node suite: 124/124. Python suite: 23/23. `git diff --check` clean.
- Actual user-browser storage untouched; no live model calls. AI functionality remains covered by explicit mocked responses, not a new live generation verification.

## Scope choices
- Product-only controls (week history/current week, all summary metrics, manual activity input, AI settings, identity correction, storage recovery and guide safety copy) remain reachable and follow the reference styling.
- Real date, actual records/counters and supported drawing catalog remain the source of truth. The prototype's example achievements are never copied into production storage.
- The ordinary back button is retained in the header instead of taking additional vertical space from the reference content layout.
