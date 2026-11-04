# 로컬 규칙 기반 추천 화면 보관

로컬 A/B 추천 카드와 ‘로컬 규칙 기반 활동 아이디어’ 안내는 AI 추천과 중복되어 화면에서 내렸습니다. 기존 실제 기록과 완료한 활동 계획은 지우지 않습니다.

전체 구현의 보관 지점은 Git 커밋 `4d10dd2506a68a5297b050f07b808581a1992b57`입니다. 복원할 때 아래 명령으로 당시 코드를 확인할 수 있습니다(현재 파일을 통째로 덮어쓰지 마세요).

    git show 4d10dd2506a68a5297b050f07b808581a1992b57:index.html
    git show 4d10dd2506a68a5297b050f07b808581a1992b57:app.js
    git show 4d10dd2506a68a5297b050f07b808581a1992b57:core.js
    git show 4d10dd2506a68a5297b050f07b808581a1992b57:tests/ui.test.cjs

당시 화면의 `#a`, `#b`, `#refresh-a`, `#refresh-b` 마크업은 `index.html`에, `renderRecommendations()`와 버튼 동작은 `app.js`에, 추천 규칙과 구체 활동 3개 목록은 `core.js`의 `recommend()`와 `localVariants()`에 있습니다. 핵심 로컬 추천 함수와 단위 테스트는 현재 작업본에도 남겨 두었습니다. 화면에 다시 노출하려면 당시 UI 코드만 선택적으로 이식하고, AI 전송 동의·캐시·기록 저장 흐름은 현재 버전을 유지해야 합니다.
