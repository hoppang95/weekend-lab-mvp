# Guide and summary verification

Implemented on feat/week-navigation-demo-data in the existing linked worktree. Existing untracked mockups and older plans untouched.

## Verification
- Full Node suite: WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/*.test.cjs — 87 passed, 0 failed.
- Python: python3 -m unittest discover -s tests -p 'test_*.py' — 21 passed.
- git diff --check — clean.
- Independent review: no Critical findings; 2 Important guide-persistence findings and one 320px overflow finding reproduced with failing tests and fixed, then full suites passed.
- localhost:8011 restarted from updated worktree; page, safe provider metadata (sophie), new summary JS/CSS and guide CSS HTTP 200. Actual AI generation, latency and physical phone access not tested. Tests use isolated contexts and synthetic data/mocked AI, not user's browser records.

## Rulings
- Delegate guide tasks as one independent workstream while parent implements summaries/navigation inline: avoids overlapping edits and repeated task reviewers. Cost if wrong: integration review required; completed independent whole-branch review.
- Use separate summary module and additive tab controls, not a rewrite of weekly renderer: preserves existing weekly behavior. Cost if wrong: tab/history integration regressions; browser coverage passed.
- Grade 320px unbroken-label overflow Important rather than Minor: violates mobile no-overflow acceptance. Cost if wrong: one small wrap rule and test.

## Review fixes
- Preserve immutable guideActivityName separately from editable activityName, including old saved guides on first edit.
- Saving a generated guide for an existing pending activity updates that plan's guide without replacing ID, recommendation date, category or unknown metadata.
- Allow long summary labels to shrink/wrap at 320px.

No deferred minors. No push or merge performed.
