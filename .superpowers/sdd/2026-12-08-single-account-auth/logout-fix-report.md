# Logout lifecycle fixes — verified results

Baseline: `d32c3dc`.
Implementation/test commit: `d31a6d604a63c94378c6bb10407b8848120785fe` (`fix(auth): keep logout terminal and retry failed revocation`).

## Fixed

- **I1:** logout is terminal for the current document. A session validation started after logout (focus, pageshow, or direct validate) cannot reactivate UI, even while the real server still reports authenticated. Existing generation checks, pending-request aborts, and the validation-started-before-logout regression remain intact.
- **I2:** navigation now requires successful logout HTTP status and an explicit `authenticated: false` response. HTTP500 and network rejection stay locally locked, show a generic accessible error and a keyboard-focusable “로그아웃 다시 시도” button. No false completion or automatic AI request. Restoring the connection and explicitly retrying revokes the real fixture session and reaches login in both tabs.
- A non-secret `weekend-auth-logout-pending` intent marker preserves the lock across reload, history navigation, and other tabs. It is not a credential. Confirmed logout removes it; successful explicit login also resets it. No cookie/token JS access was added.
- Browser regressions exercise HTTP/network failures at 320/390, visible error/retry, no failed-logout navigation, hidden protected UI, focus/pageshow, reload/back, cross-tab locking, no AI calls, actual session status, preserved records/catalog values, and retry/re-login.
- **Readiness race proven:** the fixture wrote directly to `ready`, while the consumer waited only for existence. Deterministic empty and partial read handoffs reproduced invalid/incomplete bases before the fix. The producer now atomically renames a complete temporary ready file, and the consumer waits for a complete validated loopback URL using the existing deadline and polling interval. No longer timeout, production bypass, or assertion weakening.

## RED → GREEN evidence

Logs below are exact captured execution output in this directory.

1. `node --test tests/auth-logout.test.cjs tests/auth-fixture-readiness.test.cjs`
   - **RED exit 1: 9 tests, 0 pass, 9 fail.**
   - Three reverse-order validation races failed `false !== true` on the UI lock.
   - Four HTTP/network failure cases timed out waiting for the missing explicit logout-error UI.
   - Empty handoff failed with `ERR_INVALID_URL`; partial handoff produced wrong loopback host `127.0.0.0` instead of `127.0.0.1`.
   - Log: `logout-red.log`.
2. `node --test tests/auth-*.test.cjs`
   - **GREEN exit 0: 18 tests, 18 pass, 0 fail.** All previous nine auth regressions preserved.
   - Log: `logout-green-targeted.log`.
3. `node --test tests/*.test.cjs`
   - **Exit 1: 213 tests, 209 pass, 4 fail.** All auth regressions passed, with no fixture InvalidURL.
   - Failures were initial `page.goto` load timeouts under concurrent browser load, not logout assertions:
     - `tests/ai-ui.test.cjs`: provider timeout explains delayed generation without automatically retrying or saving (2500ms navigation timeout).
     - `tests/missions-ui.test.cjs`: browsing never writes; direct attempt has no bookmark, award unlock and repeats use new IDs without daily duplicates (3500ms navigation timeout).
     - `tests/ui.test.cjs`: capture, validation, edit, reload, cancel and navigation preserve actual records (2500ms navigation timeout).
     - `tests/unfavorite.test.cjs`: cancel keeps pending plan; confirm removes only selected pending activity after reload (2500ms navigation timeout).
   - Log: `logout-node-full.log`.
4. `node --test --test-concurrency=1 tests/*.test.cjs`
   - **GREEN exit 0: 213 tests, 213 pass, 0 fail**, duration 262793.934527ms.
   - Same assertions/timeouts, only runner concurrency limited; no weakened tests or timeout increases.
   - Log: `logout-node-full-serial.log`.
5. `python3 -m unittest discover -s tests -p 'test_*.py'`
   - **GREEN exit 0: 55 tests, OK**, duration 41.889s.
   - Log: `logout-python-full.log`.
6. `git diff --check`: clean before implementation commit.

The previously reported phone guide/fixed-navigation assertion was not changed and passed in both full runs here. No additional review, reviewer, or speculative audit was started.

## Scope and remaining limitations

Modified product files: `auth-ui.js`, `login.js`, `index.html` (auth asset cache version). Test files: `tests/auth-fixture.cjs`, `tests/auth_fixture_server.py`, new `tests/auth-logout.test.cjs`, new `tests/auth-fixture-readiness.test.cjs`.

No auth-backend or mission-validator changes. No provider calls, user-secret/private-config reads, actual user browser storage, server8011 restart, merge, push, agents, or reviewers. Parent normal server PID212917 was still running (`python3`) at final check; controller owns final refresh. Existing unrelated untracked docs remain untouched. Default-concurrency full-suite navigation timeouts remain recorded above; serial full-suite verification is green.
