# AI guide timeout diagnosis

Reported generic failure reproduced with one separately authorized synthetic live request: request_provider failed after 30.39 seconds, cause TimeoutError. Safe Sophie tool metadata endpoint HTTP 200, api_server platform, 27 tools, zero enabled. Provider configuration alone had not established real generation success.

Root cause: the bridge kept a 30-second read timeout after increasing output to 6 hobby topics with 18 concrete guides. Increased response timeout to 180 seconds, retained 5-second tool-safety check, added distinct 504 provider_timeout error and Korean waiting/timeout notices. Automatic retries remain disabled; a client timeout is not proof upstream generation or billing stopped.

TDD: request timeout budget, timeout status/no-retry and UI timeout/no-cache tests failed first, passed after patch. Full tests Node 91/91 using --test-concurrency=1; Python 23/23. No actual browser records read or altered.

Second separately authorized synthetic live request through restarted http://localhost:8011/api/recommend succeeded: HTTP 200 after 141.9 seconds, policyVersion 3, 3+3 topics, 18 aligned guides validated, input_tokens 3767 output_tokens 5772. No further live calls. This verifies successful generation/validation, not all future provider latency or content quality. Existing records and caches not cleared. Sophie profile not modified.
