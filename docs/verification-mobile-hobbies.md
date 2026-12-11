# 모바일 취미 기록 검증

- 대상: feat/week-navigation-demo-data, 승인된 2026-12-05 설계/계획.
- Node/Playwright: `WEEKEND_URL=http://127.0.0.1:8011 TZ=Asia/Seoul node --test tests/*.test.cjs` → 65 tests, 65 pass, 0 fail.
- Python: `python3 -m unittest discover -s tests -p 'test_*.py' -q` → 19 tests, OK.
- `WEEKEND_URL=http://127.0.0.1:8011 CAPTURE_DIR=/home/user/.hermes/profiles/dev/cache/scratch/weekend-mobile-implementation node tests/capture.cjs` → 320/390/1280px × 5화면, 15 captures, 가로 넘침/JS 오류 없음, 하단 메뉴 고정.
- 320px 홈 및 390px 기록 화면 캡처를 직접 시각 검토. 전체 페이지 캡처에서 고정 메뉴가 중간에 겹쳐 보이는 것은 viewport 고정 캡처 방식이다. 화면을 스크롤하여 마지막 저장 버튼/취소/안내에 접근할 수 있다.
- 앱 HTML 200, 정적 버전 `20261205-mobile-hobbies`, `/api/provider` → sophie. 8011 서버는 이 작업 디렉터리의 run_sophie.py로 재시작.
- 실제 사용자의 localStorage에 접근하지 않은 독립 컨텍스트 테스트. 모든 suite 내 모델 응답은 합성 fixtures. 서버 provider tests는 실제 HTTP 경계와 가짜 upstream을 사용.
- 핵심 검증: 예시 자동 덮어쓰기 중단, raw legacy 보존, 새 5평가 단일 선택/저장/수정/reload, 완료 plan 별도 ID, 저장 quota/손상/후기 보존/history/XSS, 최신 활동일과 같은 날짜 tie, 별칭에 의한 A/B 금지 후보 제거, 캐시 및 stale 선택 우회, 평가 상향 시 제외 해제.
- 실 모델 호출은 이번 실행에서 하지 않음. 다중/다른 분야 추천은 prompt/schema/서버 검증을 테스트했으나 실제 모델의 의미적 새로움은 live 검증 전이다.
- 실제 휴대폰 접속/저장은 아직 검증하지 않음. LAN 접근 주소와 공개 범위 승인 전에는 앱/Sophie API의 네트워크 노출을 늘리지 않음.
- 취미 식별은 보수적인 공유 별칭 사전과 명시적 사용자 수정. 임의의 모든 동의어를 자동 이해하는 범용 분류기가 아니며 unknown 최저평가에는 취미 이름 확인이 필요하다.
- 독립 전체 브랜치 리뷰: Important 3건 재현 후 수정. (1) 같은 날짜의 누락 평가시각을 최솟값으로 처리하는 튜플 비교 (2) 이름 바뀐 완료 활동의 명시적 빈 취미 키를 보존하고 plan 본체/AI snapshot 일치 (3) history에 선택 취미 키를 보존하고 캐시 없이 복원해도 최신 제외 정책 적용.
- 리뷰 재현 테스트 4개 RED→GREEN. 전체 Node 65/65, Python 19/19 재실행 통과. Minor findings 없음. 리뷰가 판단 보류한 실제 기기/실모델/사전 밖 의미 분류는 위 명시된 한계로 유지.

## 구현 중 판단 기록
- Ruling: same-date feedback uses evaluatedAt then sourceKey; activity date always precedes edit time — deterministic resolution — cost if wrong: tie policy change.
- Ruling: Task5 LAN exposure deferred until explicit network scope; no new listening interface — privacy boundary — cost: physical phone access remains pending.
- Final: Ruling: actual phone/keyboard testing remains pending, LAN scope not approved — preserve loopback boundary — cost: user needs a separate phone-access setup.
- Final: Ruling: live model novelty not claimed from mocked tests — do not trigger paid calls without approval — cost: real recommendation quality not yet measured.
- Final: Ruling: out-of-dictionary synonyms remain conservative rather than adding a paid classifier — shared aliases and manual hobby correction are explicit scope — cost: unknown synonyms may require correction.

## 취미찾기 간소화 업데이트
- 사용자 승인: 취향 탭 + 취미 한 장 + 짧은 설명 + 좌우 화살표 + 위치 + 선택하기. 소개·영문 라벨·반복 안내 제거. 추천 이유와 AI 설정/사용량은 접기, 첫 요청 전 전송 안내만 펼침. 구체 활동도 한 장씩 탐색.
- 회귀 테스트: 탭 전환, 1개 카드 노출, 화살표 위치, 현재 후보와 실제 선택 일치, 다음 구체 활동 선택, 복귀 시 탭/위치 보존, 페이지 이동 시 AI 재호출 없음. 기존 블랙리스트/캐시/손상 복구 테스트 유지.
- Node/Playwright 66/66, Python 19/19 통과. 390px 결과 캡처 직접 시각 검토, 가로 넘침 없음. 모델 응답은 합성 fixture이며 실제 AI 호출은 하지 않음.
