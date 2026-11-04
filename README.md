# Weekend Lab

C ‘경험 스크랩북’ 방향의 로컬 MVP입니다.

## 버전 기록

### V1 — 2026년 10월 29일

- Astra 모델로 만든 Weekend Lab의 첫 화면 버전입니다.
- V1 보관본은 `/home/user/weekend-lab-v1` 및 `v1.0.0` Git 태그로 유지합니다.
- 이후 변경은 V1 보관본을 수정하지 않고 현재 작업본에서 이어갑니다.

## 실행

프로젝트 폴더에서 `python3 ai_server.py 8000` 실행 후 http://localhost:8000 을 엽니다. OpenAI 연동 없이 기록만 사용할 수도 있으며, API 키가 없으면 AI 버튼에 오류 안내가 나옵니다.
실행 중인 서버가 있으면 중복 실행하지 않습니다. 특히 다른 포트로 열면 브라우저의 기존 기록이 자동으로 옮겨지지 않습니다. 별도 빌드나 운영용 패키지가 필요하지 않습니다.

이 작업 브랜치에서 Sophie와 연결된 실행 주소는 http://127.0.0.1:8011/ 입니다. Sophie 프로필의 로컬 API 서버가 실행 중일 때 `python3 run_sophie.py 8011`로 다시 시작할 수 있습니다. `run_sophie.py`는 해당 프로필의 권한이 제한된 `.env`에서 API 서버 인증값만 서버 메모리로 읽습니다. 브라우저·저장소·로그에 인증값을 넣지 않습니다. Sophie API는 `127.0.0.1:8643`에만 바인딩하며, 웹 앱이 직접 호출하지 않고 `ai_server.py`가 중계합니다. Sophie 프로필의 API 전용 도구와 MCP는 비활성화되어 있으며, 중계 서버는 요청 직전에 도구 목록을 확인하고 외부 주소로 인증값을 보내지 않습니다. 처음 설정하거나 포트를 바꿀 때는 [Hermes API 서버 문서](https://hermes-agent.nousresearch.com/docs/user-guide/features/api-server)를 참고하고, Sophie 게이트웨이를 재시작해야 합니다.

OpenAI 추천을 쓰려면 본인 단말의 터미널에서 키를 화면에 표시하지 않는 입력으로 설정한 뒤 서버를 시작합니다. 키를 채팅에 보내거나 저장소 파일에 적지 마세요.

    read -rsp 'OpenAI API key: ' OPENAI_API_KEY; printf '\n'; export OPENAI_API_KEY
    python3 ai_server.py 8000

서버를 재시작하면 환경 변수도 다시 설정해야 할 수 있습니다. 기본 모델은 `gpt-4o-mini`이며 `OPENAI_MODEL` 환경 변수로 교체할 수 있습니다. 키는 서버의 메모리에서만 사용하고 브라우저·추천 결과·로그에는 넣지 않습니다. 외부 API를 호출하면 OpenAI의 정책과 요금이 적용됩니다.

## 현재 동작

- 홈 → 오늘 한 활동 / 활동 후 기분 16개 중 복수 선택 / 경험 평가 → 날짜별 저장·수정
- 원하는 주를 이전 주·다음 주·이번 주 버튼으로 탐색하고, 선택한 주는 브라우저 뒤로가기/앞으로가기에서도 복원
- 2026년 9월 1일~10월 31일 예시 기록 61개를 이 버전의 최초 실행 때만 설치하고, 안내 상자에서 전체 삭제 가능
- AI 추천 A/B → 해볼래요 → 구체 활동 3개 또는 직접 입력 1개 선택 → 지역 입력 → 네이버 검색 링크 → 경험 기록
- 키보드 탐색, 모바일 화면, 입력 검증, 저장 실패 안내 및 재시도

기록은 이 브라우저·이 origin의 localStorage `records` 키에만 저장됩니다. 다른 브라우저·기기·포트에는 자동 공유되지 않습니다. 이 업데이트를 처음 여는 origin에서는 기존 `records` 전체를 2026-09-01~2026-10-31 예시 기록으로 한 번 교체합니다. 이후 수정·추가한 기록은 다시 자동 교체하지 않으며, 예시 데이터 지우기 후에도 재설치하지 않습니다. 이전 `{d,n,moods,rating}` 형식은 유지합니다. 오늘 이미 기록이 있으면 ‘오늘 기록하기’에서 불러옵니다. 화면 이동/새로고침 시 미저장 초안은 보존하지 않습니다.

화면에는 AI 추천만 표시합니다. 기존 로컬 규칙 기반 A/B 추천 화면은 [보관 문서](docs/archives/local-recommendations.md)에 코드 위치와 복원 방법을 남기고 내렸으며, 기존 기록·활동 계획은 그대로 유지됩니다. 추천 화면을 여는 것만으로는 AI 요청이나 기록 전송이 일어나지 않습니다. ‘AI 추천받기’를 누르면 예시를 제외한 실제 기록과 완료 경험의 후기 원문을 선택한 AI 제공자(OpenAI 또는 Hermes Agent의 Sophie)에 전송합니다. Sophie 실행 시에는 Sophie 대화 기록에도 남을 수 있고, Sophie의 모델 제공자 사용량이 발생합니다. 기존 OpenAI 캐시는 Sophie의 취향 요약으로 재사용하지 않습니다. 한 번 생성한 추천과 취향 요약은 이 브라우저에 보관되어, 기록이 그대로면 재진입 시 다시 전송하지 않습니다. ‘새 추천 만들기’를 누를 때만 요약 중심으로 새 요청을 보냅니다. 새 기록은 요약과 함께 보내고, 과거 기록을 고치거나 지우면 오래된 요약을 무효화한 뒤 원문 전체로 다시 분석합니다. 추천 화면에서 AI 추천 데이터만 지울 수 있습니다. 검색 화면은 실시간 행사 결과가 아니라 외부 검색 링크입니다. 웹 앱 자체의 서버 기록 저장·로그인·실시간 행사 수집·공개 배포는 포함하지 않습니다. 과거 UTC 기준으로 저장된 날짜는 원래 의도를 알 수 없으므로 자동 변경하지 않습니다.

## 파일

- index.html: 화면과 접근성 마크업
- styles.css: C 테마와 반응형 스타일
- app.js: 화면 상태·입력·저장·검색 연결
- core.js: 날짜·검증·저장 어댑터·추천 규칙
- ai_server.py: localhost 정적 서버와 OpenAI/Sophie 요청 중계(브라우저에 키 노출 없음)
- run_sophie.py: 개인 Sophie 프로필의 로컬 인증값을 읽어 8011번 포트에서 중계 서버 실행
- backups/index-before-c.html: 변경 전 원본
- docs/superpowers/: 승인 범위와 구현 계획
- docs/verification-c-scrapbook.md: 검증 결과

## 테스트

Node.js와 Playwright가 필요합니다. 개발 테스트 도구만 설치하려면:

    npm install --no-save --package-lock=false playwright
    npx playwright install chromium
    TZ=Asia/Seoul node --test tests/*.test.cjs

서버가 http://localhost:8000 에 실행 중이어야 합니다. 다른 서버는 `WEEKEND_URL` 환경 변수로 테스트에 전달할 수 있습니다.
핵심 로직만 테스트할 때에는 패키지 설치 없이 `TZ=Asia/Seoul node --test tests/core.test.cjs`를 실행합니다.
서버 계약은 `python3 -m unittest discover -s tests -p 'test_*.py' -v`로 확인합니다. 테스트는 합성 기록을 쓰며 실제 Sophie 호출을 수행하지 않습니다.
실제 Sophie까지 확인하려면 서버가 Sophie 모드로 실행 중인 상태에서 `node scripts/live-sophie-smoke.cjs`를 명시적으로 실행합니다. 독립된 브라우저 컨텍스트에 넣은 합성 기록 한 건만 전송하며, 사용자 브라우저의 기록을 읽지 않습니다. 이 검증은 모델 요청 1회를 사용합니다.
`node tests/capture.cjs`는 1280px/390px에서 네 화면을 캡처합니다. 브라우저 테스트는 독립된 임시 컨텍스트를 사용하고 실제 사용자 브라우저 데이터를 수정하지 않습니다.
