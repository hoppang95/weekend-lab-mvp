# 찜 해제 변경 및 검증

승인 범위: 찜 카드에 찜 해제 추가. 확인 취소 시 그대로 유지. 확인하면 미완료 항목은 삭제하고 완료 항목은 hiddenFromSaved:true로 목록에서만 숨긴다. 완료 활동·평가·주간 기록·요약·추천 제외 정책은 유지한다.

변경: app.js의 목록 필터 및 해제 처리. 확인 후 최신 저장소를 다시 읽어 완료 여부를 결정하고 ID 한 개만 변경한다. 동시 추가 항목과 알 수 없는 필드 보존. 손상 읽기·저장 실패에서는 목록을 먼저 바꾸거나 성공을 알리지 않는다. 기존 데이터의 일괄 변환 없음.

검증: tests/unfavorite.test.cjs의 3개 테스트가 버튼 미존재로 실패하는 RED를 확인한 뒤 구현하고 GREEN 확인. 취소, 확인, 재로드, 완료 기록/요약/제외 정책 유지, 다른 탭 완료/추가, 용량 오류/재시도, 320px 넘침을 검증했다. 독립 합성 브라우저만 사용했고 사용자 기록은 수정하지 않았다.

전체 Node 기본 병렬 실행은 여러 브라우저 초기 로드/메뉴 대기에 10개 timeout이 발생했다(기존 guide identity, legacy upgrade, mobile capture, saved completion, summary switching, summary navigation, capture navigation, guide empty week, unfavorite pending, unfavorite completed). 같은 코드로 파일 순차 실행 시 전체 90개 PASS, 0 실패. README에 --test-concurrency=1을 명시했다. Python 전체 21개 PASS. 실제 모델 호출 없음.
