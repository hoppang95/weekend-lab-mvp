# Weekend Lab C Scrapbook Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 승인된 C 경험 스크랩북의 네 화면을 기록 저장부터 지역 검색까지 작동하는 로컬 MVP로 구현한다.

**Architecture:** 기존 index.html을 시작점으로 CSS와 앱 코드를 분리한다. 순수 데이터 함수는 core.js에 두고 Node 내장 테스트로 검증한다. 서버/API 없이 localStorage와 외부 검색 링크를 사용한다.

**Tech Stack:** HTML, CSS, vanilla JavaScript, Node node:test, browser verification.

**Spec:** docs/superpowers/specs/2026-10-29-c-scrapbook-design.md

## Global Constraints
- 기존 localStorage `records`와 `{d,n,moods,rating}` 유지.
- '활동 후 기분'은 활동에 대한 사후 반응이며 하루 전체 기분으로 바꾸지 않는다.
- paper #fdfbf7, sand #e8dccd, line #ded6cc, ink #292522, muted #766d65, terracotta #a55b48.
- 기존 파일·시안·사용자 데이터 보존. 구현 전 원본 index.html 백업.
- 실제 검색하지 않은 행사/가격/거리/일정을 사실처럼 표시하지 않는다.
- Git 저장소가 없으면 임의로 초기화하거나 commit하지 않고 파일 백업으로 작업을 격리한다.

## Review Focus
- UTC와 로컬 날짜가 다른 자정 및 연도 경계: 현재 주가 정확해야 한다.
- 깨진 localStorage 또는 저장 용량 초과: 복구 안내와 입력 보존, 성공 오표시 금지.
- 오래된 기록 편집 후 오늘 기록하기: 오늘 날짜와 빈 입력으로 전환해야 한다.
- HTML/스크립트 및 긴 한글 입력: 실행되지 않고 줄바꿈되며 모바일 너비를 넘지 않는다.
- 기록이 없거나 부정적 반응만 있을 때: 가짜 개인화나 허위 지역 결과 금지.

### Task 1: 날짜·저장·추천 핵심 로직
Files: create core.js, tests/core.test.cjs; preserve index.html as backups/index-before-c.html.
Interfaces: localDate(date: Date): string; weekDates(date: Date): string[]; validateRecord(record): string|null; upsertRecord(records,record): Array; readRecords(storage): {records,error}; saveRecords(storage,records): {ok,error}; recommend(records,offset): {a,b}; searchLinks(activity,region): {places,events,guide}.
- [x] Node 버전과 브라우저 테스트 환경 확인 후 원본 백업. 기존 records를 읽되 수정하지 않는다.
- [x] 실패 테스트 작성: localDate(new Date(2026,0,1,0,5)) === '2026-01-01'; weekDates의 첫 날짜 '2025-12-29', 마지막 '2026-01-04'. 공백 활동/빈 감정/미선택 평가 거부; 같은 d는 한 개로 갱신; 다른 날짜와 기존 감정 보존.
- [x] `node --test tests/core.test.cjs` 실행, 아직 함수가 없어 실패함을 확인.
- [x] core.js에 인터페이스 구현. malformed JSON/비배열/잘못된 레코드는 에러 상태를 반환해 원본 자동 덮어쓰기 방지. storage.setItem 예외는 ok:false.
- [x] 추천은 기존 활동을 포함한 명시적 로컬 카탈로그와 반응 태그 기반; 부족한 기록에는 '일반 활동 제안' 이유. offset으로 대안 순환. searchLinks는 encodeURIComponent로 실제 검색 링크 생성.
- [x] tests에 깨진 JSON, setItem throw, 부정적 기록, offset 대안, 한글 지역과 '&' 인코딩 검증 추가 후 전체 PASS.

### Task 2: C 테마 화면과 저장 흐름
Files: modify index.html; create styles.css, app.js, tests/ui-contract.test.cjs.
Interfaces: core.js의 데이터 함수 소비; app.js는 home/write/weekly/recs/plan/results 화면과 탐색·입력 상태 관리. openDay(date), go(view), renderWeek(), renderRecommendations()는 내부 함수.
- [x] UI 계약 실패 테스트 작성: 네 주요 화면, textarea의 연결 label, live 상태 영역, 기존 키 사용, viewport, 외부 styles.css/app.js 로드 여부 검사. `node --test tests/*.test.cjs`로 RED 확인.
- [x] 기준 시안의 배색·제목·종이 가장자리·여백을 styles.css에 적용. 메뉴는 실제 button, 클릭 가능한 카드는 의미 있는 button/link로 구현. focus-visible, 44px 터치 영역, 390px 모바일 단일 열 및 긴 문자열 wrapping.
- [x] 첫 화면의 기록 수와 날짜는 실제 데이터로 계산. 오늘 기록하기는 오늘로 초기화; 기존 날짜 편집은 내용 로드. 감정 16개(즐거움/뿌듯함/충만함/편안함/개운함/설렘/호기심/신선함/영감받음/활기참/낯설었음/지루함/피곤함/아쉬움/부담스러움/불편함)와 기존 평가 5개 제공.
- [x] 저장 검증 → 저장 성공 → 주간 화면 전환. 실패 시 폼 유지 및 오류 노출. 취소는 저장하지 않음. 기록은 textContent로 출력.
- [x] 현재 주 7일, 빈 날짜 진입, 수정 동선 연결. 추천 A/B와 새로고침, 해볼래요 → 지역 입력 → 검색 링크 연결. 검색 전 지역 공백 검사. 새 창 링크는 noopener noreferrer.
- [x] 전체 Node 테스트 PASS 및 JS 구문 확인. 별도 브라우저 테스트 컨텍스트에서 저장/수정/리로드/취소/뒤로가기/검색 URL 검증. 실제 사용자의 records는 변경하지 않는다.

### Task 3: 종단 검증과 독립 리뷰
Files: create docs/verification-c-scrapbook.md; repair only necessary implementation/test files.
- [x] 브라우저에서 네 메뉴 전체, 날짜 수정 후 오늘 진입, 빈 상태, 저장 실패, HTML 문자열, 긴 한글 기록을 검증하고 실제 결과 기록.
- [x] 1280px와 390px 스크린샷 확인. 문서 가로 overflow 없음, 키보드 탭/선택/저장 및 오류 상태 확인.
- [x] 외부 검색 URL을 읽어 선택 활동/지역이 반영됨 확인. 실제 행사 검색 결과나 AI 개인화를 구현했다고 주장하지 않는다.
- [x] 독립 리뷰어에게 spec/plan/변경 파일/실제 테스트 출력 전달, 요구사항·데이터 보존·XSS·날짜·접근성 검토 요청. 발견 결함 수정 후 관련 테스트 재실행.
- [x] `node --test tests/*.test.cjs` 및 로컬 HTTP 응답과 첫 화면 확인. 사용자에게 구현 링크, 검증 결과, 로컬 저장·규칙 기반 추천 한계를 짧게 보고.

## Self-review
승인된 네 화면은 Task 2, 저장/날짜/검색 정확성은 Task 1, 모바일·보조 동선·독립 검토는 Task 3에 매핑했다. Review Focus의 다섯 조건을 Task 1/3에 테스트로 포함했다. 시안의 예시 데이터와 실제 데이터 및 구현자 기본 결정을 spec에서 구분했다.
