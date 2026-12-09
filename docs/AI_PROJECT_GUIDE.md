# Weekend Lab — AI 작업 인수인계 문서

이 문서는 다른 AI가 Weekend Lab의 현재 Sophie 연동 버전을 빠르게 이해하고, 안전하게 수정할 수 있도록 만든 프로젝트 안내서다.

## 1. 프로젝트 목적

Weekend Lab은 사용자가 하루의 활동, 그 활동을 마친 뒤의 감정, 경험 평가를 기록하는 로컬 웹 앱이다. 기록은 다음 활동을 찾기 위한 힌트가 되며, 사용자가 명시적으로 요청할 때만 AI가 기록을 참고해 주말 활동을 추천한다.

주요 사용자 흐름:

1. 오늘 한 활동을 기록한다.
2. 활동 후 남은 감정과 평가를 고른다.
3. 주간 화면에서 기록을 돌아본다.
4. 사용자가 `AI 추천받기`를 눌렀을 때만 Sophie가 활동을 추천한다.
5. 추천의 구체 활동을 고르고 지역을 입력해 외부 검색 링크로 이동한다.
6. 실제로 해본 추천 활동은 후기와 함께 다시 기록한다.

## 2. 현재 실행 버전

현재 Sophie 연동 작업본은 아래 경로에 있다.

```text
/home/user/weekend-lab-mvp/.worktrees/feat-week-navigation-demo-data
```

실행 명령:

```bash
cd /home/user/weekend-lab-mvp/.worktrees/feat-week-navigation-demo-data
python3 run_sophie.py 8011
```

접속 주소:

```text
http://127.0.0.1:8011/
```

`run_sophie.py`는 Sophie 프로필의 비공개 `.env`에서 API 서버 인증값을 읽는다. 인증값을 코드, 문서, 브라우저 코드, 로그에 넣거나 출력하면 안 된다.

## 3. 파일 구조와 역할

| 파일 | 역할 | 수정할 때 참고 |
|---|---|---|
| `index.html` | 화면 구조, 한국어 문구, 버튼, 폼, 접근성 마크업 | 화면이나 버튼을 추가할 때 해당 요소의 `id`와 `data-go`를 `app.js`와 맞춘다. |
| `styles.css` | 전체 시각 디자인, 반응형 레이아웃 | UI 스타일만 바꿀 때 우선 수정한다. |
| `app.js` | 브라우저 화면 상태, 이벤트 처리, 렌더링, localStorage 연결, AI 요청 | 화면 기능 변경의 중심 파일이다. |
| `core.js` | 날짜 처리, 데이터 검증, localStorage 형식, AI 전송용 데이터 변환 | 브라우저와 Node 테스트가 함께 사용한다. 순수 함수 중심으로 유지한다. |
| `ai_server.py` | localhost 웹 서버 및 `/api/recommend` AI 요청 중계 | 브라우저가 Sophie 인증값을 알지 못하도록 유지하는 보안 경계다. |
| `run_sophie.py` | Sophie 전용 서버 실행기 | Sophie 프로필 키를 읽고 `ai_server.py`를 Sophie 모드로 실행한다. |
| `tests/core.test.cjs` | `core.js` 핵심 로직 테스트 | 날짜, 검증, 저장 형식을 바꾸면 갱신한다. |
| `tests/ui.test.cjs` | 기본 UI 흐름 테스트 | 화면 흐름을 바꾸면 갱신한다. |
| `tests/ai-ui.test.cjs` | AI 화면 및 AI 요청 흐름 테스트 | AI 화면 동작을 바꾸면 갱신한다. |
| `tests/test_ai_server.py` | Python 중계 서버 계약 테스트 | API 검증, 보안 제한, 응답 형식을 바꾸면 갱신한다. |
| `tests/test_sophie_runner.py` | Sophie 실행기 테스트 | Sophie 인증 파일 처리 방식을 바꾸면 갱신한다. |
| `scripts/live-sophie-smoke.cjs` | 실제 Sophie에 합성 기록 한 건만 보내는 선택적 스모크 테스트 | 실제 모델 요청과 사용량이 발생하므로 명시적으로만 실행한다. |
| `README.md` | 실행법, 개인정보 및 AI 전송 정책, 테스트 방법 | 동작과 실행법이 달라지면 함께 갱신한다. |

## 4. 프론트엔드 구조

### `index.html`

한 페이지 안에 여러 화면(section)을 둔다. 대표 화면 ID는 다음과 같다.

- `home`: 홈
- `write`: 오늘 활동 기록
- `weekly`: 주간 기록
- `recs`: AI 추천
- `ai-choices`: AI가 제안한 주제의 세부 활동 선택
- `plan`: 선택한 활동의 지역 입력
- `results`: 외부 검색 링크
- `plans`: 저장한 해볼 활동
- `followup`: 해본 활동의 후기 기록

### `app.js`

`app.js`는 현재 화면을 `current` 상태로 관리한다. `go(view)`가 화면을 전환하고, 브라우저 history hash를 갱신한다. 새로운 화면을 추가할 경우 다음을 함께 검토한다.

1. `index.html`에 해당 section과 고유 ID를 추가한다.
2. `app.js`의 `go(view)`에 렌더링과 이동 조건을 추가한다.
3. 뒤로가기/앞으로가기 복원 로직을 확인한다.
4. 키보드 포커스와 모바일 화면을 확인한다.
5. 관련 UI 테스트를 추가하거나 수정한다.

### `core.js`

`core.js`는 `window.WeekendCore`로 브라우저에 제공되며, Node 환경에서는 CommonJS 모듈로도 불러올 수 있다. 날짜와 데이터 검증 규칙을 바꿀 때에는 우선 이 파일과 `tests/core.test.cjs`를 함께 확인한다.

## 5. 브라우저 저장 데이터

서버 데이터베이스나 로그인은 없다. 데이터는 현재 브라우저와 현재 origin의 localStorage에만 저장된다.

주요 키:

| localStorage 키 | 내용 |
|---|---|
| `records` | 일상 활동 기록 및 예시 데이터 설치 상태 |
| `weekend-plans` | AI 추천에서 사용자가 선택한 해볼 활동과 후기 |
| `weekend-ai-cache` | AI 추천 결과, 취향 요약, 기록 지문(fingerprint), 사용량 |

중요한 규칙:

- 다른 브라우저, 기기, 포트에서는 기록이 자동 공유되지 않는다.
- 이 작업본을 새 origin에서 처음 열면 2026-09-01~2026-10-31 예시 기록을 한 번 설치한다.
- 기록을 수정하거나 삭제하면 기존 AI 요약/추천 캐시가 무효화될 수 있다.
- 활동 후 감정은 일반적인 기분이 아니라 해당 활동을 마친 뒤의 반응을 의미한다.

## 6. Sophie AI 연동 구조

브라우저는 Sophie API를 직접 호출하지 않는다.

```text
Browser (app.js)
  -> POST /api/recommend
  -> ai_server.py
  -> GET /v1/toolsets (모든 도구 비활성 여부 확인)
  -> POST Sophie API: http://127.0.0.1:8643/v1/responses
  -> ai_server.py가 결과 검증
  -> Browser
```

`GET /api/provider`는 현재 제공자(`sophie` 또는 `openai`)를 반환한다. 브라우저는 이 값을 읽어 개인정보 전송 안내 문구를 바꾼다.

`POST /api/recommend`는 다음 조건을 만족해야 한다.

- 같은 origin에서 온 JSON 요청이어야 한다.
- 요청 크기와 필드 길이가 제한을 넘으면 안 된다.
- `mode`는 `initial`, `append`, `refresh` 중 하나다.
- 응답에는 `summary`, `a`, `b`가 있어야 한다.
- `a`와 `b`는 각각 정확히 3개의 주제를 포함해야 한다.
- 각 주제는 이름, 설명, 추천 이유, 서로 다른 3개의 세부 활동을 포함해야 한다.

## 7. 개인정보·보안 제약

아래 제약은 기능 편의보다 우선한다.

- 인증값, API 키, 토큰을 프론트엔드나 저장소 파일에 넣지 않는다.
- Sophie API는 loopback 주소 `127.0.0.1`만 사용한다.
- Sophie에 기록을 보내기 직전, `ai_server.py`가 도구 목록을 검사한다. 활성화된 도구가 있으면 전송하지 않고 실패해야 한다.
- 사용자가 AI 추천 버튼을 누르기 전에는 기록을 AI에 보내면 안 된다.
- 예시 기록은 AI 추천의 개인화 근거로 전송하지 않는다.
- AI 결과는 서버와 브라우저 양쪽에서 구조를 검증한다.
- 요청 본문, 후기 원문, 인증값을 서버 로그에 기록하지 않는다.
- AI 추천은 실제 장소, 가격, 일정, 이용 가능 여부를 만들어 내는 방식이면 안 된다.

## 8. 권장 수정 절차

1. 수정할 기능이 화면인지, 공통 데이터 로직인지, 서버 중계인지 먼저 구분한다.
2. 기존 동작과 관련 테스트를 읽는다.
3. 데이터 형식 또는 API 계약을 바꾸면 `core.js`, `app.js`, `ai_server.py`, 테스트를 함께 점검한다.
4. AI 연동을 수정할 때는 실제 사용자 기록을 쓰지 말고 테스트 또는 합성 기록을 사용한다.
5. 실제 Sophie 호출은 필요할 때만 `node scripts/live-sophie-smoke.cjs`로 확인한다. 이 테스트는 모델 요청 1회를 사용한다.

기본 검증 명령:

```bash
# 순수 핵심 로직
TZ=Asia/Seoul node --test tests/core.test.cjs

# Python 서버 계약
python3 -m unittest discover -s tests -p 'test_*.py' -v

# UI 테스트는 서버 실행 후
WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/*.test.cjs
```

## 9. 수정 시 주의할 점

- `run_sophie.py`의 키 읽기 로직을 간단히 하려고 인증값을 하드코딩하지 않는다.
- `ai_server.py`의 same-origin 검사, loopback 검사, 요청 제한, 도구 비활성 검사, 응답 검증을 제거하거나 우회하지 않는다.
- `core.js`의 저장 형식을 바꾸면 기존 localStorage 데이터가 깨지지 않는지 확인한다.
- 화면 문구에서 감정은 반드시 “활동 후 기분”이라는 의미를 유지한다.
- 추천 결과를 지역 행사 정보나 실시간 장소 정보처럼 표시하지 않는다. 실제 확인은 외부 검색 링크에서 이루어진다.
- 단순 정적 서버로 바꾸면 `/api/provider`와 `/api/recommend`가 사라져 Sophie 연동이 동작하지 않는다.

## 10. 다른 AI에게 바로 전달할 요약

```text
Weekend Lab은 localStorage 기반의 한국어 개인 경험 기록 웹앱이다.
프론트엔드 핵심은 app.js, 공통 로직은 core.js, 화면은 index.html/styles.css다.
Sophie 연동은 run_sophie.py -> ai_server.py -> localhost:8643 경로로만 이루어진다.
브라우저는 Sophie 인증값을 절대 알면 안 되며, AI 요청은 사용자가 AI 추천 버튼을 눌렀을 때만 발생한다.
ai_server.py의 도구 비활성 검사, loopback 제한, same-origin 검사, 입력/출력 검증은 유지해야 한다.
수정 후에는 관련 Node/Python 테스트를 실행하고, 실제 Sophie 테스트는 비용과 기록 전송이 있으므로 필요할 때만 수행한다.
```
