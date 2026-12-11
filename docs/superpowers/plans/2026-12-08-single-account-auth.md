# Single-account authentication implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (controller) and superpowers:test-driven-development (implementer). Steps use checkbox syntax.

**Goal:** Add real test010 login/session protection around the app and AI APIs without exposing upstream secrets or losing browser-local records.
**Architecture:** Private scrypt account config outside repository, server-side opaque sessions and HttpOnly cookie; same-origin login/logout/session endpoints, protected app/private APIs, production fail-closed configuration. Separate scoped login UI, retain current product modules.
**Tech Stack:** Python stdlib server/scrypt/secrets, existing JS/mobile CSS, Playwright/Node/unittest.
**Spec:** docs/superpowers/specs/2026-12-08-single-account-auth-design.md. Its `Security-review decisions: binding implementation contract` section is mandatory, including exact limits, modes/proxy trust, single-session revocation, redirect rejection and cross-tab/late-response lifecycle.

## Global Constraints
- Begin product edits ONLY after the generated-missions implementer commits/reports. Existing linked worktree feat/week-navigation-demo-data. Preserve unrelated untracked documents and all current product behavior; no merge/push/public deployment.
- Account ID test010. Controller provisioned only development hash in /home/user/.local/share/weekend-lab/auth.json (0600, parent0700). Read through server loader only; never print/copy hash/config/actual user password. Tests must use a DIFFERENT synthetic password and temporary config/server. No plaintext password or secret in repo, tool reports, logs, responses or browser storage.
- Real server auth, not a front-end password comparison. Every provider/recommend/missions request must pass auth before provider call. No production auth-bypass flag. Keep loopback/upstream tool restrictions, Origin/body validation and static allowlist.
- User chose single-account scope only; keep browser-local records unmodified. Login does not provide encryption or multi-user data isolation. No automatic replay of AI calls after login/expiry.
- Explicit production config must reject dev account/insecure cookie settings; document TLS/reverse-proxy, allowlisted origins/hosts and private upstream. Do not actually expose network ports.
- Existing generated mission/catalog/drawing progress and other tests stay valid after authenticated test setup. No real AI calls or Sophie config modifications.

## Review Focus
- Anonymous APIs blocked before touching upstream, including safe provider endpoint; no secret values in any public asset/error/login response.
- Cross-origin login/logout/AI requests, arbitrary Host/forwarded headers and missing production TLS settings cannot bypass authentication or Secure cookie requirements.
- Expired/rotated/logout tokens cannot be replayed; no automatic repeat of a previously pending billable request after login.
- Existing local records, pending mission drafts and generated catalogs survive login/logout/restart without silent data loss or fake multi-user isolation claims.
- Regression helpers authenticate a separate configured test server; no bypass can accidentally become a production fallback or replace real user account config.

### Task 1: Real single-account login and private API boundary

Files:
- Create auth_server.py (private config loader, scrypt verification/session/rate limiter), login.html, login.js, login.css (or reuse existing theme), optional auth-ui.js, scripts/setup_auth.py (masked offline provisioning/rotation), tests/test_auth_server.py, tests/auth-ui.test.cjs and tests auth helper/test-server fixture.
- Modify ai_server.py route/access checks, index.html/logout wiring, app/provider/generated mission401 handling, README deployment/testing instructions and existing browser test setup helpers as needed.
- Do not edit credentials/.env or print auth configuration; no provider profile changes.

Interfaces:
- Private config version1, mode development/production, username, password object algorithm scrypt/n16384/r8/p1/salt(hex16bytes)/digest(hex32bytes). Default file path above; WEEKEND_AUTH_FILE override. WEEKEND_ENV production rejects development config. Robust config validation; missing invalid config fails closed with actionable non-secret error.
- /api/auth/login POST JSON username/password, /api/auth/logout POST same-origin, /api/auth/session GET safe minimal status. Opaque session cookie (name explicitly defined by implementer/report), HttpOnly/SameSiteStrict/Path=/, Secure production, finite TTL, server-side invalidation. Private endpoints401JSON, provider zero calls when anonymous. Cookie/token never returned in JSON/browser-local storage.
- Existing GET / login gate and public allowlisted login/static resources. Authenticated original app with logout control. Login success returns original same-origin app, never arbitrary return URL. Respect no-store on sensitive responses.

- [ ] Read full spec and CURRENT generated-missions integration after its commit. Write RED security unit/HTTP tests (auth required, valid/invalid credentials, bounded inputs, rate limit, session expiry/rotation/logout, CSRF/origin/host, config/prod failures, no secret leakage).
- [ ] Implement minimal auth boundary/session endpoints and private config validation. Reuse provider safety/transport code rather than weaken/rewrite it. Add masked setup CLI with no password arguments and safe file permissions; never auto-create a public default credential.
- [ ] Write RED isolated browser tests for login/error/logout/session expiry, no implicit AI requests, records/catalog preservation and320/390px fields/controls. Build login in existing olive card/system-font style with password autocomplete and accessible errors, no prefilled secret.
- [ ] Integrate protected app/API flow and401 handling. Adapt existing test fixture contexts to login against their OWN temp-auth-config loopback test server, not the user8011 secret. Do not weaken existing functional assertions or add production auth bypass.
- [ ] Run full Node sequential/Python suites and security tests, report all known intermittent checks by name. Restart ONLY normal8011 with controller-provisioned dev config after tests; verify anonymous gate/private401 and assets, without live model requests. Actual browser login with user password must use vault UI tooling by controller, never fill_input for passwords.
- [ ] Update README with secure local setup, production-only credential rotation/TLS/origin/secret-isolation requirements, test-server commands and browser-local storage limitations. Commit scoped files. Report exact auth helper/config/cookie/TTL/rate-limit contracts, tests and deployment limitations to matching task-1-report.md. Controller independently reviews and verifies before completion.
