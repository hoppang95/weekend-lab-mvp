# Weekend Lab

C ‘경험 스크랩북’ 방향의 로컬 MVP입니다.

## 버전 기록

### V1 — 2026년 10월 29일

- Astra 모델로 만든 Weekend Lab의 첫 화면 버전입니다.
- V1 보관본은 `/home/user/weekend-lab-v1` 및 `v1.0.0` Git 태그로 유지합니다.
- 이후 변경은 V1 보관본을 수정하지 않고 현재 작업본에서 이어갑니다.

## 실행

프로젝트 폴더에서 `python3 -m http.server 8000 --bind 127.0.0.1` 실행 후 http://localhost:8000 을 엽니다.
실행 중인 서버가 있으면 중복 실행하지 않습니다. 별도 빌드나 런타임 패키지가 필요하지 않습니다.

## 현재 동작

- 홈 → 오늘 한 활동 / 활동 후 기분 16개 중 복수 선택 / 경험 평가 → 날짜별 저장·수정
- 현재 주 월~일 기록 목록, 미래 날짜 작성 방지
- 추천 A/B와 대안 새로고침 → 해볼래요 → 지역 입력 → 네이버 검색 링크
- 키보드 탐색, 모바일 화면, 입력 검증, 저장 실패 안내 및 재시도

기록은 이 브라우저·이 origin의 localStorage `records` 키에만 저장됩니다. 다른 브라우저·기기·포트에는 자동 공유되지 않습니다. 이전 `{d,n,moods,rating}` 형식은 유지합니다. 오늘 이미 기록이 있으면 ‘오늘 기록하기’에서 불러옵니다. 화면 이동/새로고침 시 미저장 초안은 보존하지 않습니다.

추천은 이번 주 기록에 대한 로컬 규칙이며 AI 분석이 아닙니다. 검색 화면은 실시간 행사 결과가 아니라 외부 검색 링크입니다. 서버 저장·로그인·실시간 행사 수집·공개 배포는 포함하지 않습니다. 과거 UTC 기준으로 저장된 날짜는 원래 의도를 알 수 없으므로 자동 변경하지 않습니다.

## 파일

- index.html: 화면과 접근성 마크업
- styles.css: C 테마와 반응형 스타일
- app.js: 화면 상태·입력·저장·검색 연결
- core.js: 날짜·검증·저장 어댑터·추천 규칙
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
`node tests/capture.cjs`는 1280px/390px에서 네 화면을 캡처합니다. 브라우저 테스트는 독립된 임시 컨텍스트를 사용하고 실제 사용자 브라우저 데이터를 수정하지 않습니다.
