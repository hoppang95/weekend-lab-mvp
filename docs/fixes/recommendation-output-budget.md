# Recommendation output-budget fix

## Observed incident
- Production `/api/provider` returned 200 while `/api/recommend` returned 502 `provider_unavailable`.
- User-supplied OpenRouter screenshots show a Google AI Studio 429 fallback, NVIDIA 200, 16,000 output tokens, and finish reason `length`. This establishes output truncation, not an absent API key. The screenshot does not establish how many of those tokens were reasoning.

## Scope
- Keep the 3 + 3 topics, three variants per topic, and all 18 guides.
- For OpenRouter only: request reasoning disabled; request compact schema limits and two actionable steps per guide, with explicit schema instructions for providers lacking native structured-output support.
- Keep the existing 16,000 output-token budget. Do not add paid fallback models or automatic retries.
- Surface `provider_output_limit` for known truncated Responses API output. Do not parse, repair, or cache partial JSON.
- Keep current activity records, saved plans and valid prior recommendation cache on refresh failure.
- Bump the browser app asset version. Do not modify presentation HTML or resubmit classroom work.

## Verification
- RED: new Python output-budget regression suite initially had two expected failures (missing reasoning control and generic truncation error).
- RED: browser regression failed while waiting for the specific output-limit explanation.
- GREEN: output-budget route tests 3/3, including successful complete contract and no automatic retry.
- Python suite: 58/58 passed.
- Recommendation/anonymous/starter browser suites: 35/35 passed, including manual recovery, preservation of source records/plans, and valid cache retention after a failed refresh.
- Initial full JavaScript suite: 216 tests, 202 pass, 14 fail. One mobile guide geometry timing failure passed after restoring load-complete navigation with a larger test-only timeout.
- Baseline HEAD 431aacc was separately archived to scratch and the affected six test files were executed without production edits: 60 tests, 47 pass, 13 fail. Existing failures:
  - missions-ui.test.cjs: browsing never writes; explicit favorite; source edit; failed/corrupt save; pending mission reload; lowest feedback stale forms; mission metadata swapping; unsupported hobbies (8).
  - mobile.test.cjs: renamed completed activity identity (1).
  - saved-entry.test.cjs: empty saved missions versus starter data (1).
  - summary-taxonomy-ui.test.cjs: tennis capture record lookup (1).
  - ui.test.cjs: legacy demo initialization and hard-coded old asset version (2).
- No claim that the entire repository suite is green.

## Live verification boundary
Actual model success must be checked after deployment. Local upstream fixtures validate behavior, not real-model completion. Do not change provider credentials, enable I/O logging, or change model pricing without user authorization.
