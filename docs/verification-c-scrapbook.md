# C scrapbook verification

## Actual execution

Environment: Node v24.21.0, Chromium via Playwright. Existing HTTP server at http://localhost:8000.

Command:

    TZ=Asia/Seoul NODE_PATH=/home/user/.hermes/profiles/dev/cache/scratch/weekend-test-tools/node_modules node --test tests/*.test.cjs

Result: 14 tests, 14 pass, 0 fail. `node --check app.js` and `node --check core.js`: exit 0. HTTP GET /: 200.

## Tested behavior

- Local midnight and year-crossing Monday–Sunday date calculations.
- Activity, feeling and explicit rating validation; one-record-per-day update and unrelated legacy field preservation.
- Legacy read without writes, corrupt JSON, blocked storage, quota errors.
- General versus reaction-based recommendation explanations, disliked activity exclusion, alternative rotation.
- Encoded Korean region/activity search queries.
- Real browser capture → validation → save → weekly → reload → edit → cancel, preserving previous dates.
- Empty week and seven-day display; actual recommendation-to-region-to-search-link navigation.
- Corruption on initial load and during save, recovery without losing unsaved input.
- Back/forward restores the correct record date and save target.
- User HTML remains inert text; long Korean text wraps; keyboard entry; mobile overflow check.

All tests use independent ephemeral browser contexts. Real user localStorage was not modified.

## Independent review

Fresh read-only reviewer reported two Important issues, no Critical/Minor:
1. History restored view but not selected date.
2. Runtime read failure did not show retry banner.
Both were reproduced with new failing tests, fixed, and verified with the entire suite. No second review requested. No deferred minor findings.

## Visual checks

`tests/capture.cjs` captures home/write/weekly/recs at 1280px and 390px. Eight entries in docs/screenshots/checks.json: all overflow=false, errors=[]. Screenshots inspected for desktop home/recommendations and mobile form/weekly. No clipped controls observed. Layout uses C warm paper/terracotta and editorial typography, not fake user records. Default image samples contain empty-state content, not seeded production data.

## Boundaries and decisions

- Browser localStorage only; AI personalization/live event fetch/login/public deployment not implemented.
- External search destination query construction verified; third-party live content and availability not guaranteed.
- Old date keys preserved exactly, since legacy UTC date intent is unrecoverable.
- Today's action loads today's saved record; reload restores saved state, not an unsaved draft.
- No Git repository; original HTML preserved in backups/index-before-c.html. Files left in place, no merge/push.
- Source-text contract checks were replaced with behavioral browser tests.
- Browser harness screenshot emulation timed out; standalone Playwright produced the visual evidence instead.
