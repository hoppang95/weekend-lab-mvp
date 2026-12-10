# WEEKEND LAB

새로운 취미를 해보고 싶어도 매주 무엇을 할지 처음부터 다시 찾아야 합니다. WEEKEND LAB은 활동과 만족도를 기록하고, 그 경험을 바탕으로 다음 주말에 해볼 일을 고르는 개인용 웹 앱입니다. AI가 후보와 가이드를 제안하고, 무엇을 찜하고 실제로 해볼지는 사용자가 결정합니다.

- 체험: <https://weekend-lab-mvp.vercel.app/>
- 최신 구현 및 Vercel Production 브랜치: `feat/week-navigation-demo-data` (`main`은 이전 버전입니다.)

## 로컬에서 실행

Python 3.10 이상이 필요합니다. 기본 화면과 기록 기능을 체험하는 데는 패키지 설치, 로그인, 데이터베이스, API 키가 필요하지 않습니다. GitHub 저장소가 비공개인 동안에는 복제 권한이 필요합니다.

```sh
git clone --branch feat/week-navigation-demo-data https://github.com/hoppang95/weekend-lab-mvp.git
cd weekend-lab-mvp
python3 ai_server.py 8000
```

브라우저에서 <http://localhost:8000/>을 엽니다. 서버는 로컬 컴퓨터에서만 접속할 수 있습니다. 포트가 이미 사용 중이면 명령 끝의 `8000`과 브라우저 주소의 포트 번호를 함께 바꾸세요. 종료는 터미널에서 `Ctrl+C`입니다.

### 무엇을 볼 수 있나요?

1. 새 브라우저 프로필에서 열면 최근 7일의 예시 기록, 예시 추천과 활동 가이드, 찜한 활동, 완료된 드로잉 미션을 볼 수 있습니다. 화면을 여는 것만으로 AI가 호출되지는 않습니다.
2. `기록 보기`에서 주간 기록, 월별·연도별 요약, 도전 성과를 확인합니다. `오늘 기록`에서 활동과 만족도를 남길 수 있습니다.
3. `취미찾기`에서 추천 이유와 가이드를 확인하고, 마음에 드는 활동만 직접 찜합니다. `찜한 활동`의 `미션 도전`에서는 ‘사과 하나 그리기’ 완료 예시를 확인할 수 있습니다. 미션 완료를 기록하면 해당 취미의 다음 난이도가 열립니다. 배지는 자기보고 경험을 나타내며 실력 인증이 아닙니다.

예시 데이터는 기존 기록·찜·추천 캐시를 덮어쓰지 않습니다. 예시 추천은 실시간 AI 결과가 아닙니다.

## 실제 AI 호출 설정(선택)

### 로컬: OpenAI

새 추천이나 AI 미션 생성을 사용하려면 서버를 실행할 환경에 `OPENAI_API_KEY`를 설정한 뒤 서버를 다시 시작합니다. `OPENAI_MODEL`은 선택 사항이며 기본값은 `gpt-4o-mini`입니다. 키를 설정하지 않아도 앱은 열리지만, 새 AI 생성 요청에는 `key_missing`이 반환됩니다. OpenRouter 설정은 아래 Vercel 배포 경로에 해당합니다.

### Vercel Production: OpenRouter

저장소를 연결하고 Production 브랜치를 `feat/week-navigation-demo-data`로 지정합니다. 프로젝트 설정의 Production 환경 변수에 아래 값을 등록한 뒤 재배포합니다. 서버 의존성은 `requirements.txt`에 있습니다.

| 변수 | 값 |
| --- | --- |
| `WEEKEND_PUBLIC_ORIGIN` | 배포 주소의 정확한 HTTPS origin. 예: `https://weekend-lab-mvp.vercel.app` (끝에 `/` 없음) |
| `OPENROUTER_API_KEY` | 본인의 OpenRouter API 키. 서버 환경 변수에만 저장합니다. |
| `OPENROUTER_MODEL` | 예: `openrouter/free` 또는 사용할 모델의 정확한 ID |

배포 후 `/api/provider`의 `{"provider":"openrouter"}` 응답은 제공자 설정이 읽혔음을 뜻하며, 새 추천 생성 성공까지 보장하지는 않습니다. Preview에서는 운영 비밀값 없이 AI API가 `503 preview_unavailable`을 반환하는 것이 정상입니다. 무료 모델도 요청 한도, 지연, 일시적 실패가 있을 수 있습니다.

## 데이터와 운영 범위

- 기록·찜·추천 캐시·미션 카탈로그는 브라우저의 `localStorage`에 남습니다. 현재 앱은 기기 간 자동 동기화를 하지 않습니다. `localhost`와 `127.0.0.1`, 서로 다른 포트는 별도 저장 공간이며, 브라우저 데이터 삭제 시 저장한 내용이 사라질 수 있습니다.
- 새 추천을 요청하면 활동 기록·평가·후기 등이 설정한 AI 제공자에게 전송될 수 있습니다. 요청 전 화면의 전송 안내를 확인하고 민감한 정보를 입력하지 마세요.
- 앱 자체 로그인은 없습니다. 개인용 배포의 접근을 제한하려면 호스팅 수준에서 보호하세요. API 키, 비밀번호, DB 연결 문자열을 Git에 커밋하지 마세요.

## 테스트

Python API 테스트는 실제 AI 키 없이 실행합니다. 테스트 의존성은 가상환경에 설치하는 것을 권장합니다.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests -p 'test_*.py'
```

아래 브라우저 테스트는 로그인 없는 진입, 첫 방문 예시 화면, OpenRouter 설정을 인식하는 화면 동작을 확인합니다. 실제 모델을 호출하지 않습니다.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
TZ=Asia/Seoul node --test --test-concurrency=1 tests/anonymous-app.test.cjs tests/starter-data-ui.test.cjs tests/openrouter-ui.test.cjs
```
