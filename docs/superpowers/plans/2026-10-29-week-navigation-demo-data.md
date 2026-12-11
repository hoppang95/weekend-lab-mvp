# Weekend Lab Week Navigation & Demo Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** 지난 주와 다음 주를 탐색하고 2026년 9월 1일~10월 31일 예시 기록을 한 번 설치하는 기능을 추가한다.

**Architecture:** `core.js`에 날짜 이동과 결정적 예시 데이터·설치 상태 함수를 추가한다. `app.js`는 선택한 주 시작일을 상태/history에 저장하고 기존 localStorage를 한 번 예시 데이터로 교체한다. 기존 HTML/CSS에 주 탐색과 예시 지우기 UI를 추가한다.

**Tech Stack:** HTML, CSS, vanilla JavaScript, Node node:test, Playwright.

**Spec:** docs/superpowers/specs/2026-10-29-week-navigation-demo-data-design.md

## Global Constraints

- V1 보관본과 `v1.0.0` 태그를 수정하지 않는다.
- 2026-09-01~2026-10-31 예시 기록은 앱의 현재 localStorage `records`를 한 번 덮어쓴다.
- 예시 데이터의 날짜·활동·감정·평가는 실제 사용자 데이터나 실시간 정보로 표시하지 않는다.
- 예시 설치 이후 사용자가 고친 기록을 자동으로 다시 덮어쓰지 않는다.
- localStorage 오류면 덮어쓰지 않는다.

## Review Focus

- 9월 1일이 화요일인 부분 주와 10월 31일이 토요일인 부분 주: 주 경계와 예시 표기가 정확해야 한다.
- 날짜 경계·연도 경계에서 이전/다음 주 버튼: 날짜가 UTC로 하루 밀리지 않아야 한다.
- 새 버전 예시 설치 중 setItem 실패: 기존 records와 표식이 모두 보존돼야 한다.
- 예시 지운 뒤 새로고침: 예시 데이터가 자동 재설치되지 않아야 한다.
- 이전 화면 history와 새 주 history: 뒤로가기/앞으로가기는 선택한 주와 기록 대상 날짜를 함께 복원해야 한다.

### Task 1: 주 이동·예시 데이터 핵심 로직

**Files:**
- Modify: `core.js`
- Modify: `tests/core.test.cjs`

**Interfaces:**
- Produces `weekStart(date: Date|string): string`, `shiftWeek(start: string, count: number): string`, `isDemoDate(date: string): boolean`, `demoRecords(): Record[]`, `installDemoData(storage): {ok,installed,error}`, `clearDemoData(storage): {ok,error}`.

- [ ] Write failing tests for September 1 week start `2026-08-31`, October 31 week start `2026-10-26`, a one-week shift, exactly 2026-09-01..2026-10-31 demo record dates and valid activity/feeling/rating values.
- [ ] Run `TZ=Asia/Seoul node --test tests/core.test.cjs`; confirm new tests fail because core functions are absent.
- [ ] Implement pure date/data functions and a deterministic, varied example record catalogue. `demoRecords()` returns a fresh copy each call.
- [ ] Implement a `weekend-lab-demo-v2` version marker. Install writes records then marker only when successful; clear removes both. Treat matching marker as no-op; clearing sets a permanent `weekend-lab-demo-cleared-v2` marker.
- [ ] Add failing-storage/no-reinstall/clear tests and run core suite to green.

### Task 2: Week navigator and data-reset experience

**Files:**
- Modify: `index.html`
- Modify: `styles.css`
- Modify: `app.js`
- Modify: `tests/ui.test.cjs`

**Interfaces:**
- Consumes core functions from Task 1.
- App state adds `selectedWeekStart: string`; history state extends `{view,date,chosen,region,weekStart}`.

- [ ] Write failing Playwright tests: initial screen has 2026-09/10 demo data; weekly navigator reaches 2026-08-31 and 2026-10-26; switching weeks updates heading and visible record; back/forward restores selected week; clear button removes data and prevents reinstall after reload.
- [ ] Run those UI tests and confirm failures against current screen.
- [ ] Add selected-week header with previous-week, next-week and this-week buttons plus an explicit example-data notice and clear button.
- [ ] On launch, use `installDemoData` only when storage is readable; show status that initial example data replaced previous records. Do not make an additional write after a failed install.
- [ ] Render dates using `weekDates(new Date(selectedWeekStart + 'T12:00:00'))`; compute weekly list from the selected week. Preserve selected week through history/restoration.
- [ ] Clear records and markers only after browser confirmation; leave the selected week visible in empty state and do not auto-reseed after reload.
- [ ] Run full browser and core suite to green.

### Task 3: Verify and publish update

**Files:**
- Modify: `README.md`
- Create: `docs/verification-week-navigation-demo-data.md`

- [ ] Update README with the one-time sample reset behavior and clear action.
- [ ] Run 1280px/390px screenshots for September, October and a blank future week; inspect no clipping and the notice is visible.
- [ ] Run final `TZ=Asia/Seoul NODE_PATH=... node --test tests/*.test.cjs`, syntax checks and HTTP response. Record output and boundaries.
- [ ] Commit the change on a new feature branch, push it, and verify remote branch and commit before reporting.

## Self-review

Task 1 owns deterministic date/data and atomic localStorage behavior. Task 2 owns interactive weekly navigation, state and user-visible reset. Task 3 owns documentation, responsiveness, final verification and remote preservation. Every review-focus input has a planned test.
