# Saved actions and discoverable mission start

User request: add deletion in saved activities; missions not visible.

Reproduction: isolated fresh browser showed only empty text under Saved → Missions and zero start buttons. `renderPlans` skipped the catalog when neither progress nor bookmark existed. Saved ordinary cards had a low-emphasis `찜 해제` text button, not an explicit deletion label.

Fix: render supported mission catalog cards even before the first bookmark/completion; expose `미션 살펴보기`, switching to `내 도전 이어하기` once started. Current curated catalog remains drawing only. Browsing does not save an activity, grant a badge or request AI.

Deletion: reuse the existing safe removal transaction, rename visible control to `목록에서 삭제`, give it a bordered contrasting style, and include badges in confirmation preservation copy. Pending bookmarks are removed; completed activities are hidden only from saved membership. Original records, ratings, summary and badges remain. Existing concurrency/quota guards unchanged. Update old tests only for the new button label.

Validation:
- New saved-entry tests: all three observed RED before code; GREEN after code.
- Targeted saved-entry/unfavorite/missions UI tests:14/14 passed, including confirmation cancellation, pending removal, completed preservation/reload, source record access, stale forms and quota failure.
- Full sequential Node suite:127/128, with the previously documented intermittent `tests/ai-ui.test.cjs:62` guide-save/fixed-nav visibility assertion failing. Isolated rerun of that test passed1/1. No root-cause fix for that unrelated intermittent check is claimed; whole suite is NOT reported fully green.
- Real screenshots inspected for empty mission start and explicit delete. 320px overflow false. git diff --check clean.
- Existing user-browser storage and live AI untouched; all probes used isolated synthetic data. Serving original localhost:8011 application; JS/CSS cache queries advanced.
