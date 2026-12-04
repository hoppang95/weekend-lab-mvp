# Mobile Hobby Journal Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** 승인한 모바일 기록 화면과 취미찾기를 기존 실제 앱에 구현하고, 최신 활동일 평가에 따른 취미 추천 제외/복구를 검증한다.

**Architecture:** 기존 vanilla JS + Python 중계 서버를 유지한다. 기록 원본은 그대로 두고 새 평가 모델/정규 취미 식별/추천 정책을 core의 순수 함수로 분리한다. 서버 및 브라우저 양쪽에서 금지 후보를 필터링하며 기존 AI 요약·캐시 흐름과 원문 보호를 보존한다.

**Tech Stack:** Vanilla HTML/CSS/JS, Python standard library HTTP server, Node node:test, Playwright, Python unittest.

**Spec:** `docs/superpowers/specs/2026-12-05-mobile-hobby-journal-design.md`

## Global Constraints
- 메뉴: 홈 → 오늘 기록 → 기록 보기 → 취미찾기 → 찜한 활동.
- 새 평가값: 정말 좋았어요 / 좋았어요 / 그저 그랬어요 / 아쉬웠어요 / 정말 별로였어요. 단일 선택.
- 감정 선택·재참여 의향·추가 후기 의무 입력 제거. 기존 데이터 원문 보존, 자동 점수 변환 금지.
- A/B 각 3개 요청. B는 기존 취미와 최대한 무관하고 B끼리도 다양해야 한다.
- 최신 활동일 최저평가 취미는 A/B 모두 제외. 평가 변경 즉시 재계산.
- 로그인·동기화·실시간 검색 API·공개 배포는 범위 밖. Sophie 안전 게이트 유지.
- 실제 사용자 브라우저 storage를 테스트에서 건드리지 않는다. live AI는 합성 입력과 별도 동의가 있을 때만 호출한다.

## Review Focus
- 첫 실행에 기존 기록을 예시 데이터로 덮어쓰는 현행 initializeDemo 경로: Task 1에서 원문 동일성 테스트.
- 과거 기록의 최근 편집, 같은 날짜 충돌, daily/완료 plan 혼재: Task 2에서 활동일 우선과 타이브레이크 테스트.
- 이름만 바꾼 금지 취미 및 캐시/직접 URL 진입 우회: Tasks 2/4에서 별칭 및 모든 선택 경로 검증.
- 느린 AI 응답 도중 최저평가 수정: Task 4에서 오래된 응답 폐기·캐시 미저장 검증.
- 전화기 localhost 오해와 비밀 upstream LAN 노출: Task 5에서 기본 루프백/명시적 허용 origin 검증, 실제 기기 검증 여부 별도 보고.

---

### Task 1: 새 평가 모델과 무손실 저장
**Files:** `core.js`, `app.js` initialization, `tests/core.test.cjs`.
**Interfaces:** 새 record/outcome 필드 `feedbackVersion:2`, 기존 문자열 `rating`, 선택적 `hobbyKey:string`, `evaluatedAt:string`. `feedbackRatings:string[]`를 export하며 legacy `ratings`는 옛 데이터 검증용으로 유지한다. `validateRecord(r)`와 `validateOutcome(o)`는 버전별 검증. 새 버전은 moods/review가 없어도 정상이다. 기존 legacy 모델과 원문은 읽고 보존한다.
- [x] 실패 테스트 작성: 새 버전 활동+5평가만 허용, 미선택 거절, 옛 데이터 원문 roundtrip, 알 수 없는 필드 보존, moods 없는 완료 plan 정상 저장.
- [x] `TZ=Asia/Seoul node --test tests/core.test.cjs` 실행해 새 테스트 실패 확인.
- [x] 버전별 검증/저장 구현. core의 기존 demo generator는 보존하되 앱 자동 설치 호출 제거. 사용자가 기록을 편집해 저장할 때만 v2 적용, 기존 moods는 삭제하지 않고 비노출 보존.
- [x] 신규 origin의 사용자 records를 초기화해 앱 로드 후 raw storage가 동일한지 browser 테스트 추가. 기존 예시 provenance 계속 제외.
- [x] 핵심 테스트 통과 후 지정 파일만 commit: `feat: add non-destructive five-level activity feedback`.

### Task 2: 취미 식별과 최신 평가 정책
**Files:** Create `hobby-policy.js`, `tests/hobby-policy.test.cjs`; modify `core.js`, `ai_server.py:STATIC`, `index.html` script order.
**Interfaces:** UMD module `WeekendHobbyPolicy` with `canonicalHobby(value:string):string|null`, `latestHobbyFeedback(records,plans):Array<{hobbyKey,rating,date,sourceKey}>`, `excludedHobbies(records,plans):string[]`, `filterTopics(topics,excluded):Array<Topic>`. Topic adds `hobbyKey:string`, `variantHobbyKeys:string[3]`. Record key normalization must be shared between free text aliases and model canonical keys. Exclude whole topic if canonical topic/any variant is blocked; never partially display its forbidden variants.
- [x] 실패 테스트: 복싱 체험/입문은 같은 키; 복싱 제외가 수영에 영향 없음; 12/01 최저+12/03 긍정은 포함; 12/01 늦은 편집이 12/03을 덮지 않음; 최신 최저를 긍정 수정 시 복구; 예시/옛 rating/미완료 plan 제외.
- [x] 같은 날짜 다른 출처 충돌은 `evaluatedAt` 후 `sourceKey` 순으로 결정하는 테스트 작성. key가 불명확한 자유문장은 잘못된 광역 차단 대신 미확인으로 표시하는 테스트 포함.
- [x] `node --test tests/hobby-policy.test.cjs` 실패 확인 후 함수 구현. UMD import side effects 금지. 자유문장 수동 취미 확인은 선택/수정 UI로 연결하고 매 기록 필수화하지 않는다.
- [x] core `aiEntries`에 v2 key/평가 버전과 최신 제외 컨텍스트를 연결하고 fingerprint에 반영. 날짜 충돌/동시점 케이스 통과 후 지정 파일 commit.

### Task 3: 모바일 UI와 동일한 간단 입력 경로
**Files:** `index.html`, `styles.css`, `app.js`, `tests/ui.test.cjs`, `tests/capture.cjs`.
**Interfaces:** 기존 page IDs `home/write/weekly/recs/plans` 유지. bottom nav data-go는 `home/write/weekly/recs/plans`, write는 반드시 `openDay(C.localDate())`를 거쳐 초기화. 완료 경험도 `openRecommendedDay`로 바로 진입하며 추가 followup form 의무 통과 제거.
- [x] 실패 browser 테스트: 5개 메뉴 순서/직접 진입/aria-current, 기록 5평가 단일선택, moods 없이 저장, reload/날짜별 수정, 찜 경험을 같은 형식으로 완료. 저장 quota 오류 때 입력 유지.
- [x] `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/ui.test.cjs`에서 신규 요구 실패 확인.
- [x] v7 시안에 맞춰 모바일 폭/카드/하단 메뉴 구현. 320/390/430/1280px에서 한 열 유지. 메뉴/저장 버튼 44px 이상, safe-area/키보드/하단 가림 방지. 기존 주간 기록 탐색/뒤로가기/서로 다른 plan ID 수정 보존.
- [x] 기존 옛 평가 별도 표기, 선택 시 v2로 명시 수정. 필수 후기/감정 질문 제거. 분류 미확인만 수정 가능한 취미 연결 옵션 표시. note 사용자 문자열은 textContent로만 렌더링.
- [x] outdated assertion을 승인된 UX에 맞춰 바꾸되 corrupt storage, quota, XSS, history 등 기존 보호 검증은 삭제하지 않는다. cache-busting 버전 `20261205-mobile-hobbies` 적용.
- [x] 전체 UI 테스트 및 320/390 screenshot 검토 후 지정 파일 commit.

### Task 4: 다중 추천·최대 새로움·서버와 클라이언트 차단
**Files:** `ai_server.py`, `app.js`, `core.js`, `tests/test_ai_server.py`, `tests/ai-ui.test.cjs`.
**Interfaces:** `/api/recommend` request extends existing `initial/append/refresh` with mandatory explicit `excludedHobbies:string[]` (bounded 100 entries/100 chars each), schema version `policyVersion:2`. Topic schema adds `hobbyKey`, `variantHobbyKeys` exactly three canonical strings. Server validates request and filters blocked keys plus known normalized aliases in names/variants before returning. Client repeats filter against current journal-derived exclusions. Cache adds policyVersion + exclusion signature; old policy cache never reused as valid new recommendation.
- [x] 실패 server tests: v2 records without moods accepted, malformed keys/capacity rejected, both providers get explicit blacklist on all modes, prohibited exact/alias/variant topics suppressed even if model returned them.
- [x] 실패 browser tests: 3 A+3 B, all candidate detail/save identities distinct; cached prohibited topics hidden; direct hash/back navigation/save rechecks current block; edit during in-flight request cannot write stale cache; upward edit restores eligibility without automatic AI call.
- [x] `python3 -m unittest discover -s tests -p 'test_*.py' -v` 및 `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/ai-ui.test.cjs`에서 실패 확인.
- [x] Prompt: A derives positive signals; B maximizes distance in domain/activity mechanism/environment/tools/social form and explains contrast; differentiate B candidates from each other; never claim unavailable history facts. Raw model schema still requires 3+3. Filtered server response can have 0..3 per group with explicit `filtered:true` and UI shortage/regenerate copy; do not fabricate replacements or silently trigger paid retries.
- [x] refresh/append carries exclusion context outside lossy digest. Legacy cache clear only after successful new schema detection; do not destroy corrupt source data. Recheck exclusions before showing and choosing any cached/current topic.
- [x] Provider-safe offline tests pass, no live calls. Commit specified files only.

### Task 5: 통합 검증과 실제 기기 접속 준비
**Files:** `README.md`, create `docs/verification-mobile-hobbies.md`; optional `ai_server.py`, `run_sophie.py`, `tests/test_ai_server.py` for explicit LAN options only after chosen network settings are confirmed.
**Interfaces:** Preserve `create_server` default loopback. Any optional LAN mode takes explicit bind address and exact allowed origins, validates Host/Origin, and never rebinds Sophie upstream off loopback. Do not start network-exposed server without user-approved scope.
- [x] Run `TZ=Asia/Seoul node --test tests/core.test.cjs tests/hobby-policy.test.cjs` and `python3 -m unittest discover -s tests -p 'test_*.py' -v`; all PASS.
- [x] Run `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/*.test.cjs`; all PASS on intended checkout.
- [x] Inspect actual 320/390px renders and bottom-most controls, keyboard focus, status/error announcements, overflow, and 5 routes. Verify static marker + `/api/provider` on exact served checkout.
- [x] Record local-origin data-loss warning, no sync/login, old data handling and blacklist latest-date semantics in README. State localhost is not a phone address. Ask for network/access method before LAN changes; actual phone persistence/AI flow is pending until exercised on phone.
- [x] Document actual executed commands/results, offline versus live/phone checks, and remaining limitations. Request one fresh whole-branch review, address findings, rerun impacted suites. Commit only intended artifacts.

## Self-Review
모든 요구는 Tasks 1–5에 연결했다. 이전 11월 검색 API는 범위 밖이다. 활동일과 수정 시각은 별도 관리하며 같은 날짜만 타이브레이크한다. API/브라우저/캐시/선택 시점에 제외를 재확인한다. 실기기 및 live AI 검증은 오프라인 성공과 구분한다. 같은 날짜 충돌·취미 분류 확인은 구현 기본안으로 명시했으며 네트워크 공개 범위는 별도 승인 후 정한다.

## 실행 결과
Tasks 1–5 완료. 실모델 smoke 및 물리 휴대폰/LAN 공개는 승인·접속 환경이 필요한 별도 검증으로 남겼다. 65 Node/Playwright + 19 Python tests 통과. 독립 리뷰 3건 수정과 검증 상세는 `docs/verification-mobile-hobbies.md` 참조.
