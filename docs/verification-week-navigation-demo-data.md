# Week Navigation & Demo Data Verification

## Scope

- Selected week navigation: previous week, next week, and return to current week
- Browser history restores the selected week and record editing target
- One-time local example data installation for 2026-09-01 through 2026-10-31
- Explicit example-data deletion and permanent no-reinstall state stored atomically with the records
- Local-date calculations around the partial September and October boundary weeks

## Automated verification

Command run from the feature worktree:

    TZ=Asia/Seoul WEEKEND_URL=http://localhost:8001 NODE_PATH=/home/user/.hermes/profiles/dev/cache/scratch/weekend-test-tools/node_modules node --test tests/*.test.cjs
    node --check app.js
    node --check core.js

Result: 21 tests passed, 0 failed.

Coverage includes:

- Monday anchors for 2026-08-31 and 2026-10-26, and week shifts without UTC date drift
- Exactly 61 valid, mutable-per-call example records covering every date from 2026-09-01 through 2026-10-31
- One-time replacement stored as one atomic `records` envelope, explicit deletion that preserves later user records, and no automatic reinstall after deletion
- Weekly navigation, history restoration, future-date write prevention, and visible example-data controls
- Existing record editing, malformed storage recovery, quota failure preservation, search-link encoding, inert user text, and keyboard/mobile behavior

## HTTP and visual verification

`curl -fsS -o /dev/null -w 'HTTP %{http_code}\n' http://127.0.0.1:8001/` returned `HTTP 200`.

Playwright captures were generated at 1280px and 390px for these weekly states:

| State | Week range | Example notice | Horizontal overflow |
| --- | --- | --- | --- |
| October boundary | 2026-10-26 — 2026-11-01 | visible | none |
| September boundary | 2026-08-31 — 2026-09-06 | visible | none |
| Future blank week | 2026-11-09 — 2026-11-15 | visible | none |

Captures:

- `docs/screenshots/week-october-1280.png`
- `docs/screenshots/week-september-1280.png`
- `docs/screenshots/week-future-1280.png`
- `docs/screenshots/week-october-390.png`
- `docs/screenshots/week-september-390.png`
- `docs/screenshots/week-future-390.png`

The 390px October capture was visually inspected: week navigation and the example-data notice are readable, controls do not overlap, and there is no clipping.

## Boundaries

- Example records are deterministic local demo content, not real user activity or live listings.
- The initial install intentionally replaces the origin's prior `records` value once, as approved. It does not install if localStorage is unreadable or if installation fails.
- Future weeks can be viewed but their date buttons remain disabled for writing.
- Data remains local to the browser and origin; no server sync or real-time events are added.
