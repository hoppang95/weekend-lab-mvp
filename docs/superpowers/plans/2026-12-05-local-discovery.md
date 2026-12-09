# Local Places and Festivals Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 지역·취미에 맞는 실제 장소/축제 정보를 앱 안의 간결한 화살표 카드로 표시한다.

**Architecture:** 기존 Python 서버의 동일 origin 검색 API에서 공식 제공자 응답을 정규화한다. 브라우저는 제공자 인증값 없이 정규화된 결과만 받아 기존 pager를 재사용한다. 검색 요약을 위해 별도의 AI 요청을 추가하지 않는다.

**Tech Stack:** Python stdlib, vanilla JS/CSS, Playwright/node:test, unittest.

**Spec:** `docs/superpowers/specs/2026-12-05-local-discovery-design.md`

## Global Constraints
- 카드 필드: 장소/축제명, 짧은 설명 또는 분류, 위치, 확인된 축제 기간, 원문 링크.
- 실제 출처만 사용, 가격/예약/운영시간 추정 및 가짜 결과 금지.
- 비밀값 서버 환경 변수만 사용. 같은 origin, 기존 취미 제외 정책 유지.
- 키 미설정 상태는 명시적으로 표시하며 live 검증 완료로 주장하지 않는다.

## Review Focus
- 시작일이 과거지만 종료일이 미래인 축제 포함: Task2 테스트.
- 선택 지역 밖 결과 및 취미와 무관한 축제 제외: Tasks1/2 테스트.
- 위험한 링크/HTML/깨진 날짜/오류 응답은 카드로 렌더링하지 않음: Tasks1/2 테스트.
- 연속 지역 검색 응답 순서 역전은 최신 요청만 반영: Task3 테스트.
- 뒤로가기/진행 중 최저평가 변경에 따른 금지 취미 우회 차단: Task3 테스트.

### Task 1: 장소 검색 중계
**Files:** create `local_search.py`, `tests/test_local_search.py`; modify `ai_server.py`.
**Interfaces:** `search_places(region: str, activity: str, credentials: dict) -> list[dict]`; `GET /api/search?region&activity&hobbyKey` → `{items:[{kind,title,description,address,startDate,endDate,url,source}],status:{places,festivals}}`. 상태값은 ok/empty/unconfigured/unavailable. 요청 입력은 region 1..100자, activity 1..300자, hobbyKey 1..100자로 제한한다. 서버 대상은 https://openapi.naver.com/v1/search/local.json 고정, display=5.
- [ ] 인증 설정 존재 여부만 확인하고, 키가 없으면 사용자에게 안전한 로컬 설정 경로 안내. 발급값을 채팅으로 받지 않음.
- [ ] 실패 unittest: 실제 검색어·헤더·입력 경계, 미설정 시 외부 호출 없음, HTML 정규화, 지역 불일치, unsafe/빈 링크, 과대/timeout 응답.
- [ ] unittest RED 확인 후 최소 구현. 링크가 없는 결과는 위조 상세 URL로 바꾸지 않고 출처 없는 카드로 만들지 않는다.
- [ ] unittest GREEN 후 지정 파일 commit.

### Task 2: 진행/예정 축제 검색
**Files:** `local_search.py`, `tests/test_local_search.py`, `README.md`.
**Interfaces:** `search_festivals(region: str, hobby_key: str, today: date, credentials: dict) -> list[dict]`, Task1 공통 카드 필드 반환. TourAPI 국문 서비스 공식 행사 조회를 사용한다.
- [ ] 공식 서비스 문서에서 현재 endpoint/지역 코드/행사 기간 조건 및 원문 상세 링크를 확인하고 API 연결 계약을 테스트 fixture에 고정한다. 참고: https://www.data.go.kr/data/15101578/openapi.do . 커뮤니티 예제만으로 현재 계약을 확정하지 않는다.
- [ ] 실패 테스트: 진행 중/예정 포함, 종료·불명확 날짜 제외, 지역/취미 관련성 확인, 잘못된 코드·예외·키 없음·빈 결과, 장소 성공/행사 실패의 부분 성공 보존.
- [ ] RED 확인 후 인증을 서버에서만 사용해 정규화 구현. 내부 수집량/페이지 제한을 명시하고 전체를 조회한 것처럼 표현하지 않음. 설명이 없으면 확인된 분류 또는 설명 없음만 표시.
- [ ] GREEN 후 README에 출처/누락 가능성/키 설정/부분 실패 기재하고 commit.

### Task 3: 결과 카드 화살표 UI와 통합 검증
**Files:** `app.js`, `index.html`, `styles.css`, `tests/ai-ui.test.cjs`, create `tests/search-ui.test.cjs`, `docs/verification-local-discovery.md`.
**Interfaces:** `requestLocalSearch(region,activity,hobbyKey)` → 위 API; `renderLocalSearch(items)` → 카드 한 장 및 ‘이전 결과/다음 결과’, `1 / N`, 원문 보기. 기존 addPager 재사용.
- [ ] 실패 Playwright: 버튼 클릭 후 API 요청·카드 내용·다음 후보 링크 일치, 화살표만으로 재요청 없음, 0개/부분 실패/설정 필요, 320px overflow 없음, HTML 주입 방지.
- [ ] 지역 재검색 경쟁과 검색 중 금지 취미 변경/뒤로가기 복원 회귀 테스트 RED 확인.
- [ ] 외부 검색 링크 목록을 실제 결과 UI로 교체. 요청 ID 또는 AbortController로 이전 요청 폐기. 오류는 짧은 재시도 안내로 표시. 필수 인증 미설정을 ‘결과 없음’으로 위장하지 않음.
- [ ] 전체 Node/브라우저 및 Python suite GREEN, 실제 제공자에 비민감 합성 검색을 호출해 출처·주소·행사 기간을 확인. 키 미설정이면 live blocker를 보고하며 실제 검색 성공을 선언하지 않는다.
- [ ] 독립 리뷰와 수정 후 실제 결과 카드 캡처 및 검증 문서, 지정 파일 commit. 사용자 승인 전 push/merge/LAN 공개 금지.

## Self-review
화살표 UI·실제 장소/축제·간단한 정보·출처·현재/예정 기간·키 보호·블랙리스트·모바일 경쟁 상태를 각각 Task1–3에 연결했다. 이전 11월의 추상 문화 API 설계를 그대로 실행하지 않고 행사 제공자 계약을 공식 문서로 고정한 다음 구현한다. 기존 inline 실행 방식을 유지하되, 제공자 선택 및 키 발급 여부를 확인한 후 구현을 시작한다.
