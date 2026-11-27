# 들키지 마! 수목학 기말고사 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 동기들이 링크를 눌러 바로 하는 30초 "AI 컨닝 눈치 게임"을 만들어 GitHub Pages에 올리고, 순위표·가챠·연출을 차례로 붙인다.

**Architecture:** 빌드 없는 정적 사이트. 게임 규칙(점수, 감독관, 라운드, 가챠, 순위표 계산)은 DOM을 모르는 순수 ES 모듈로 만들어 Node 기본 테스트 러너로 검증하고, 화면(`js/ui/*`)은 그 모듈을 호출해 그리기만 한다. 순위표는 Supabase REST API를 `fetch`로 직접 호출한다.

**Tech Stack:** HTML, CSS, 순수 JavaScript(ES modules), Node 24 `node --test`(테스트 전용, 배포물에는 불필요), Supabase(PostgREST), GitHub Pages.

**Spec:** `docs/superpowers/specs/2026-11-27-ai-cheat-exam-game-design.md`

## Global Constraints

- 빌드 단계 없음. `index.html`을 그대로 GitHub Pages에서 연다. npm 의존성 0개.
- 화면 텍스트는 한국어. 폰 세로 화면 우선, PC는 스페이스바(컨닝) + F 연타(직접 풀기).
- 한 판 30초(`ROUND_MS = 30000`).
- 적발(감독관 또는 탐지기) 시 판 즉시 종료, 점수의 절반(`Math.floor(score * 0.5)`)만 인정, 순위표 등록 가능.
- 가챠 등급 5단계, 순서 고정: 일반(common) → 희귀(rare) → 초희귀(superRare) → 에픽(epic) → 전설(legendary). 높은 등급일수록 확실히 강함. 전설 확률 약 1%.
- 첫 판 후 무료 뽑기 1회, 희귀 이상 확정.
- 순위표: "오늘의 순위"(한국 시간 자정 초기화) TOP 10 + "역대 명예의 전당". 닉네임당 최고 점수만 표시, 사용 도구 표시.
- 코인·보유 도구·장착 도구·닉네임은 localStorage. 로그인 없음. 치트 방지 없음.
- 실존 인물 실명 금지. 감독관은 가상 인물.
- 사용자가 직접 해야 하는 것: Supabase 가입·프로젝트 생성, 공개 저장소 생성 승인.

## Review Focus

1. **손가락이 누르는 영역 밖으로 미끄러지거나 터치가 취소됨** → 손을 뗀 것으로 처리(계속 누른 상태로 남으면 억울하게 적발). Task 4.
2. **폰 길게 누르기 기본 동작**(글자 선택, 복사 메뉴, 확대, 진동 메뉴) → 전부 막혀서 게임 조작만 된다. Task 4.
3. **판 도중 앱 전환·화면 꺼짐** → 그 판이 일시정지되고, 돌아오면 3-2-1 후 재개. 숨어 있는 동안 적발되지 않는다. Task 4.
4. **Supabase가 꺼져 있거나 키가 없거나 오프라인** → 게임과 가챠는 그대로 되고, 순위표 자리에 "순위표 연결 실패" 문구만 뜬다. Task 6.
5. **이상한 닉네임**(빈 값, 공백만, 30자, `<script>`) → 앞뒤 공백 제거 후 1~12자만 허용, 화면엔 항상 `textContent`로 출력. Task 6.

---

## File Structure

```
ai-cheat-game/
  index.html            # 화면 컨테이너 5개(game, result, gacha, dex, board) + 모듈 로드
  style.css             # 레이아웃, 애니메이션, user-select/touch-action 차단
  package.json          # {"type":"module","scripts":{"test":"node --test tests/"}}
  js/
    config.js           # 밸런스 상수 전부
    scoring.js          # 콤보, 점수, AI 사용률, 최종 점수, 코인 (순수)
    proctor.js          # 감독관 3종과 상태 전이 (순수)
    engine.js           # 한 판 상태 머신 (순수)
    tools.js            # 컨닝 도구 표와 능력치 합성 (순수)
    gacha.js            # 등급 뽑기 (순수)
    storage.js          # localStorage 저장/불러오기
    leaderboard.js      # Supabase 호출, KST 자정, 중복 제거, 경쟁 문구
    supabase-config.js  # URL, anon key (Task 6에서 사용자가 받은 값)
    ui/game.js          # 시험장 화면, 입력 처리, 루프
    ui/result.js        # 결과/부정행위 확인서 화면
    ui/gacha.js         # 뽑기 화면과 연출
    ui/dex.js           # 도감 화면, 장착
    ui/board.js         # 순위표 화면, 닉네임 입력
    main.js             # 화면 전환, 저장 데이터 연결
  tests/
    scoring.test.js  proctor.test.js  engine.test.js
    tools.test.js    gacha.test.js    leaderboard.test.js  storage.test.js
  supabase/schema.sql   # 테이블 + 권한 정책
```

모든 순수 함수는 난수를 `rng: () => number`(0 이상 1 미만)로 주입받는다. 테스트는 고정 수열을 돌려주는 `seq(...values)` 헬퍼를 쓴다.

---

### Task 1: 프로젝트 시작 + 점수 규칙

**Files:**
- Create: `package.json`, `.gitignore`(`node_modules/`), `js/config.js`, `js/scoring.js`, `tests/scoring.test.js`

**Interfaces:**
- Produces:
  - `CONFIG` (config.js): `ROUND_MS:30000, HOLD_POINTS_PER_SEC:10, COMBO_STEP_MS:1000, COMBO_MAX:5, SOLVE_TAP_POINTS:2, NEAR_MISS_MS:200, NEAR_MISS_BONUS:50, DETECTOR_THRESHOLD:0.8, CAUGHT_SCORE_RATIO:0.5, COIN_PER_POINTS:10, MIN_COINS:5, PULL_COST:50, FINAL_PANIC_MS:10000, FEVER_MS:3000, FEVER_MUL:2, RARITY_WEIGHTS:{common:55,rare:27,superRare:12,epic:5,legendary:1}`
  - `DEFAULT_MODS` (config.js): `{scoreMul:1, comboRateMul:1, warnBonusMs:0, detectorThreshold:0.8, aiRateMul:1}`
  - `comboFor(holdMs:number, mods) -> number` — `min(COMBO_MAX, 1 + floor(holdMs * mods.comboRateMul / COMBO_STEP_MS))`
  - `holdPoints(dtMs:number, combo:number, mods) -> number` — `HOLD_POINTS_PER_SEC * dtMs/1000 * combo * mods.scoreMul`
  - `aiRate({aiPoints, selfPoints}, mods) -> number` — `aiPoints*aiRateMul / (aiPoints*aiRateMul + selfPoints)`, 0점이면 0, 최대 1
  - `isDetected(rate:number, mods) -> boolean` — `rate > mods.detectorThreshold`
  - `finalScore(rawScore:number, caught:boolean) -> number` — 정수
  - `coinsFor(final:number) -> number` — `max(MIN_COINS, floor(final / COIN_PER_POINTS))`

- [ ] **Step 1:** `cd ai-cheat-game; git init -b main`, `package.json`과 `.gitignore` 작성.
- [ ] **Step 2: 실패하는 테스트 작성** — `tests/scoring.test.js`:
  - `comboFor(0, DEFAULT_MODS) === 1`, `comboFor(2500, DEFAULT_MODS) === 3`, `comboFor(99999, DEFAULT_MODS) === 5`
  - `comboFor(1000, {...DEFAULT_MODS, comboRateMul:2}) === 3`
  - `holdPoints(1000, 3, DEFAULT_MODS) === 30`
  - `aiRate({aiPoints:0, selfPoints:0}, DEFAULT_MODS) === 0`, `aiRate({aiPoints:80, selfPoints:20}, DEFAULT_MODS) === 0.8`
  - `isDetected(0.8, DEFAULT_MODS) === false`, `isDetected(0.81, DEFAULT_MODS) === true`
  - `finalScore(101.7, false) === 101`, `finalScore(101, true) === 50`
  - `coinsFor(0) === 5`, `coinsFor(237) === 23`
- [ ] **Step 3:** `npm test` → `Cannot find module` 로 FAIL 확인.
- [ ] **Step 4:** `config.js`, `scoring.js` 구현.
- [ ] **Step 5:** `npm test` → 모두 PASS.
- [ ] **Step 6:** 커밋 `feat: scoring rules and balance config` (설계 문서·계획 문서도 같이 커밋).

---

### Task 2: 감독관 3종

**Files:**
- Create: `js/proctor.js`, `tests/proctor.test.js`

**Interfaces:**
- Consumes: `CONFIG.ROUND_MS`, `DEFAULT_MODS`
- Produces:
  - `PROCTORS` — `{ professor:{label:'정년 앞둔 교수님', backMs:[2500,4500], warnMs:700, lookMs:1500, fakeChance:0}, fakeTA:{label:'페이크 조교', backMs:[1500,3500], warnMs:500, lookMs:1200, fakeChance:0.4}, cctv:{label:'CCTV', backMs:[1200,3000], warnMs:250, lookMs:1000, fakeChance:0} }`
  - `createProctor(typeId:string, rng) -> Proctor` — `{typeId, phase:'back', phaseLeftMs, willFake:false}`
  - `stepProctor(p:Proctor, dtMs, elapsedMs, rng, mods) -> {proctor:Proctor, events:string[]}` — 단계 순환 `back → warning → looking → back`. warning 진입 시 `rng() < fakeChance`면 `willFake=true`이고 warning 끝에 looking 대신 `back`으로 가며 `'fake'` 이벤트. 진입 이벤트 `'warning'`, `'look'`, `'turnBack'`. back 지속시간 = `backMs` 범위 랜덤 × `speedFactor(elapsedMs)`. warning 지속 = `warnMs + mods.warnBonusMs`.
  - `speedFactor(elapsedMs) -> number` — `1 - 0.5 * min(1, elapsedMs / ROUND_MS)` (끝으로 갈수록 2배 빨라짐)
  - `isWatching(p) -> boolean` — `p.phase === 'looking'`

- [ ] **Step 1: 실패하는 테스트 작성:**
  - `createProctor('professor', seq(0)).phase === 'back'`, `phaseLeftMs === 2500`
  - back 시간이 다 되면 `phase === 'warning'`, events에 `'warning'`
  - professor warning(700ms) 후 `'looking'`, `isWatching === true`; lookMs 후 `'back'`
  - fakeTA에서 `rng`가 0.1을 주면 warning 끝에 `'back'` + `'fake'` 이벤트, looking 안 거침
  - `warnBonusMs:300`이면 professor warning이 1000ms 지속
  - `speedFactor(0) === 1`, `speedFactor(30000) === 0.5`
  - 한 `step`에 dt가 여러 단계를 건너뛰어도(예: dt 10000) 이벤트가 순서대로 모두 나온다
- [ ] **Step 2:** `npm test` → FAIL 확인.
- [ ] **Step 3:** `proctor.js` 구현.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** 커밋 `feat: proctor behaviours`.

---

### Task 3: 한 판 엔진

**Files:**
- Create: `js/engine.js`, `tests/engine.test.js`

**Interfaces:**
- Consumes: scoring.js 전부, `createProctor`, `stepProctor`, `isWatching`, `CONFIG`
- Produces:
  - `createRound({proctorId, mods, rng}) -> Round` — `{elapsedMs:0, score:0, aiPoints:0, selfPoints:0, holding:false, holdMs:0, combo:1, maxCombo:1, proctor, mods, over:false, caught:false, cause:null, paused:false}`
  - `stepRound(r:Round, dtMs:number, input:{holding:boolean, solveTaps:number}, rng) -> {round:Round, events:string[]}`
    - 감독관을 먼저 진행한 뒤 입력을 적용.
    - `holding`이면 `holdMs += dt`, `combo = comboFor(holdMs, mods)`, 점수·aiPoints에 `holdPoints(dt, combo, mods)` 추가, `solveTaps` 무시.
    - 누르지 않으면 `holdMs = 0`, `combo = 1`, `solveTaps * SOLVE_TAP_POINTS`를 score·selfPoints에 추가.
    - **아슬아슬:** 이번 step에서 holding true→false로 바뀌었고, 감독관이 `warning`이며 `phaseLeftMs <= NEAR_MISS_MS`면 `NEAR_MISS_BONUS` 추가, `'nearMiss'` 이벤트. (이 판정은 감독관 진행 **전** 상태로 한다.)
    - **적발:** 진행 후 `isWatching && holding` → `over=true, caught=true, cause:'proctor'`, `'caught'`.
    - `elapsedMs >= ROUND_MS - FINAL_PANIC_MS`가 처음 될 때 `'panic'`.
    - `elapsedMs >= ROUND_MS` → 탐지기 검사: `isDetected(aiRate(...))`면 `caught=true, cause:'detector'`, `'detected'`. 아니면 `'end'`. `over=true`.
    - `paused`면 아무것도 바뀌지 않음.
  - `roundResult(r) -> {final:number, caught:boolean, cause:'proctor'|'detector'|null, coins:number, aiRate:number, maxCombo:number}`

- [ ] **Step 1: 실패하는 테스트 작성** (감독관은 professor, `rng=seq(0)` 고정):
  - 1초 누르기 → score 10, aiPoints 10
  - 놓고 `solveTaps:3` → score +6, selfPoints +6; 누른 채 `solveTaps:3` → selfPoints 그대로
  - 2500ms 뒤 warning, 그 후 600ms 지점(남은 100ms)에서 손 떼기 → `'nearMiss'`, +50
  - warning 시작 직후(남은 700ms) 손 떼기 → nearMiss 없음
  - looking 중 누르고 있음 → `caught`, `cause==='proctor'`, `roundResult(r).final === Math.floor(score*0.5)`
  - 감독관 안 볼 때만 누르며 30초 채우고 selfPoints 0 → `cause==='detector'`, `'detected'`
  - 연타를 섞어 aiRate 0.7로 30초 → `'end'`, `caught===false`
  - 20000ms 지점에서 `'panic'`이 한 번만 나옴
  - `paused:true`면 `stepRound`가 상태를 바꾸지 않음
- [ ] **Step 2:** FAIL 확인. **Step 3:** 구현. **Step 4:** PASS 확인.
- [ ] **Step 5:** 커밋 `feat: round engine`.

---

### Task 4: 시험장 화면과 결과 화면 (플레이 가능 버전)

**Files:**
- Create: `index.html`, `style.css`, `js/ui/game.js`, `js/ui/result.js`, `js/main.js`, `.claude/launch.json`(`python -m http.server 8000`, port 8000)

**Interfaces:**
- Consumes: `createRound`, `stepRound`, `roundResult`, `PROCTORS`, `DEFAULT_MODS`
- Produces:
  - `startGame(root:HTMLElement, {mods, onEnd:(result, meta)=>void}) -> {stop():void}` (ui/game.js) — 감독관은 `PROCTORS` 키 중 랜덤. `meta = {proctorLabel, comboAtEnd}`.
  - `showResult(root, result, meta, {onRetry, onGacha, onBoard}) -> void` (ui/result.js)
  - `main.js`의 `show(screenName:'game'|'result'|'gacha'|'dex'|'board')`

화면 구성: 위쪽 감독관(이모지 + 상태별 CSS 클래스 `back/warning/looking`, warning은 헛기침 말풍선 "큼큼"), 가운데 타이머·점수·콤보·AI 사용률 바, 아래 두 버튼 "꾹: AI 컨닝 🤖"(넓게)과 "연타: 직접 풀기 ✍️". 마지막 10초엔 "종료 5분 전입니다!" 배너. 아슬아슬이면 "간발의 차이!! +50" 팝업과 0.4초 슬로모션(CSS 애니메이션 속도 변경으로 충분). 첫 화면은 설명 한 줄 + 큰 "시험 시작" 버튼, 이후 판부터는 바로 시작.

결과 화면: 정상 종료면 점수와 칭호. 칭호 기준(final): `<50 학사경고`, `<150 재수강 각`, `<300 AI 조교 의심 대상`, `<500 컨닝 장인`, `≥500 산림청장감`. 적발이면 "부정행위 확인서"(걸린 사유: 감독관 이름 또는 "GPT 탐지기", 걸린 순간 콤보, 빨간 F 도장, "점수 절반 인정"). 버튼: 다시하기(0.5초 안에 새 판), 가챠, 순위표(이 두 버튼은 해당 Task 전까지 숨김).

- [ ] **Step 1:** `requestAnimationFrame` 루프로 `stepRound` 호출(dt는 최대 100ms로 자름). 입력은 pointer 이벤트(`pointerdown`/`pointerup`/`pointercancel`/`pointerleave` → 뗌), 키보드 Space/F. 연타 수는 프레임마다 모아 넘기고 0으로 초기화.
- [ ] **Step 2:** Review Focus 2: `style.css`에 `user-select:none; -webkit-touch-callout:none; touch-action:none;`(게임 영역), `contextmenu` preventDefault, viewport `user-scalable=no`.
- [ ] **Step 3:** Review Focus 3: `visibilitychange`가 hidden이면 `paused=true`, 돌아오면 3-2-1 표시 후 재개, 그동안 holding은 false로 초기화.
- [ ] **Step 4: 브라우저 검증** — preview 서버를 켜고 모바일 크기(375×812)로:
  - 감독관이 안 볼 때 누르면 점수가 오르고, 볼 때 누르고 있으면 확인서가 뜬다
  - 누른 채 손가락을 버튼 밖으로 끌면 뗀 것으로 처리된다(콤보 1로)
  - 길게 눌러도 글자 선택·메뉴가 안 뜬다
  - 다른 탭으로 갔다 오면 3-2-1 후 재개된다
  - 다시하기 → 0.5초 안에 새 판
  - 콘솔 에러 0개
- [ ] **Step 5:** `npm test` 여전히 PASS. 커밋 `feat: playable exam screen and result`.

---

### Task 5: GitHub Pages 1차 배포 🚀

**Files:** 없음 (배포만)

- [ ] **Step 1:** **사용자에게 먼저 확인:** 공개 저장소 `ai-cheat-game`을 `oldpopkwon04-glitch` 계정에 만들고 공개 링크를 연다. 승인 후 진행.
- [ ] **Step 2:** `gh repo create ai-cheat-game --public --source . --push`
- [ ] **Step 3:** `gh api repos/oldpopkwon04-glitch/ai-cheat-game/pages -X POST -f "source[branch]=main" -f "source[path]=/"`
- [ ] **Step 4:** `gh api repos/oldpopkwon04-glitch/ai-cheat-game/pages --jq .status` 가 `built`가 될 때까지 기다린 뒤 `https://oldpopkwon04-glitch.github.io/ai-cheat-game/`를 브라우저에서 열어 한 판 플레이. 콘솔 에러 0개.
- [ ] **Step 5:** 사용자에게 링크 전달 ("이제 단톡에 뿌려도 됨").

---

### Task 6: 순위표 (Supabase)

**Files:**
- Create: `supabase/schema.sql`, `js/supabase-config.js`, `js/leaderboard.js`, `js/storage.js`, `js/ui/board.js`, `tests/leaderboard.test.js`, `tests/storage.test.js`
- Modify: `js/ui/result.js`(순위표 버튼, 경쟁 문구), `js/main.js`

**Interfaces:**
- Produces:
  - `SUPABASE = {url:string, anonKey:string}` (supabase-config.js; 비어 있으면 순위표 비활성)
  - `kstMidnightIso(now:Date) -> string` — 그날 한국 시간 00:00의 UTC ISO 문자열
  - `cleanNickname(raw:string) -> string|null` — trim 후 1~12자(문자 단위, 이모지 1자)면 반환, 아니면 null
  - `dedupeBest(rows:{nickname,score,tool}[]) -> rows` — 닉네임당 최고 점수만, 점수 내림차순
  - `rivalryMessage(myScore:number, rows) -> string|null` — 나보다 바로 위 사람이 있으면 `"${닉네임}님까지 ${차이}점!"`, 1등이면 `"오늘의 1등! 👑"`
  - `createLeaderboard({url, anonKey, fetchFn=fetch}) -> {submit({nickname, score, tool}):Promise<void>, top({period:'today'|'all', limit=10, now=new Date()}):Promise<rows>}` — 실패 시 throw
  - `loadSave(storage=localStorage) -> Save`, `saveSave(save, storage=localStorage)` — `Save = {coins:0, owned:{}, equipped:null, nickname:null, firstPullUsed:false, gamesPlayed:0}`; 깨진 JSON이면 기본값
- `schema.sql`: 테이블 `scores(id bigint identity pk, nickname text not null check (char_length(nickname) between 1 and 12), score int not null check (score between 0 and 100000), tool text, created_at timestamptz default now())`, `created_at`·`score` 인덱스, RLS 켜고 `anon`에 select·insert 정책만.
- `top`: `GET {url}/rest/v1/scores?select=nickname,score,tool&order=score.desc&limit=200` (+ today면 `&created_at=gte.{kstMidnightIso}`) 받아 `dedupeBest` 후 `limit`개. 헤더 `apikey`, `Authorization: Bearer {anonKey}`.

- [ ] **Step 1:** **사용자와 함께:** supabase.com 가입(사용자가 직접) → 새 프로젝트 → SQL Editor에 `schema.sql` 실행 → Project Settings > API에서 URL과 anon public key를 받아 `supabase-config.js`에 넣는다. (anon key는 공개용 키라 저장소에 올려도 됨. service_role 키는 절대 받지 않음.)
- [ ] **Step 2: 실패하는 테스트 작성:**
  - `kstMidnightIso(new Date('2026-11-27T16:30:00Z')) === '2026-11-27T15:00:00.000Z'`(KST 28일 01:30 → 28일 0시), `kstMidnightIso(new Date('2026-11-27T14:59:00Z')) === '2026-11-26T15:00:00.000Z'`
  - `cleanNickname('  솔  ') === '솔'`, `cleanNickname('   ') === null`, `cleanNickname('a'.repeat(13)) === null`, `cleanNickname('<script>') === '<script>'`(저장은 그대로, 출력은 textContent)
  - `dedupeBest`가 같은 닉네임 두 줄 중 높은 점수만 남기고 내림차순
  - `rivalryMessage(90, [{nickname:'민',score:102},{nickname:'준',score:80}]) === '민님까지 12점!'`
  - 가짜 `fetchFn`으로: `top({period:'today'})` URL에 `created_at=gte.` 포함, `all`이면 미포함, 헤더 두 개 포함; 응답 `ok:false`면 throw
  - `loadSave`가 `'{깨짐'` 저장값에서 기본값 반환, `saveSave` 후 `loadSave`가 같은 값
- [ ] **Step 3:** FAIL 확인. **Step 4:** 구현. **Step 5:** PASS 확인.
- [ ] **Step 6:** `ui/board.js`: "오늘의 순위 / 명예의 전당" 탭, TOP 10(순위·닉네임·점수·도구 이모지), 모든 텍스트 `textContent`. 결과 화면에 "순위 등록" → 닉네임 없으면 입력창(Review Focus 5) → 등록 → `rivalryMessage` 표시. 실패하면 "순위표 연결 실패 😢" 문구, 게임은 계속(Review Focus 4).
- [ ] **Step 7: 브라우저 검증:** 등록 → 탭 전환 → 같은 닉네임 낮은 점수 재등록 시 순위표 변화 없음. `supabase-config.js` URL을 일부러 틀리게 해도 게임·결과 화면이 정상이고 실패 문구만 뜸(확인 후 원복).
- [ ] **Step 8:** 커밋 `feat: daily and all-time leaderboard`, push → Pages 재배포 확인.

---

### Task 7: 가챠 + 도감

**Files:**
- Create: `js/tools.js`, `js/gacha.js`, `js/ui/gacha.js`, `js/ui/dex.js`, `tests/tools.test.js`, `tests/gacha.test.js`
- Modify: `js/ui/result.js`(코인 획득 표시, 가챠 버튼), `js/ui/game.js`(장착 도구 mods 사용, 화면에 장착 도구 이모지), `js/main.js`

**Interfaces:**
- Produces:
  - `RARITIES = ['common','rare','superRare','epic','legendary']`, `RARITY_LABEL = {common:'일반', rare:'희귀', superRare:'초희귀', epic:'에픽', legendary:'전설'}`
  - `TOOLS` — 최소 10개, 등급마다 2개. 예: 일반 `eraserNote 지우개 속 쪽지 🧽`, `sleeveNote 소매 커닝페이퍼 👕`; 희귀 `penCam 볼펜캠 🖊️`, `waterLabel 생수병 라벨 🥤`; 초희귀 `smartwatch 스마트워치 ⌚`, `earbud 투명 이어폰 🎧`; 에픽 `hudGlasses 안경 HUD 🕶️`, `droneBird 학술림 새 드론 🐦`; 전설 `laptopHack 교수님 노트북 해킹 💻`, `ancientTree 천연기념물 나무의 정령 🌳`. 각 `{id, name, emoji, rarity, mods:Partial<Mods>, desc}`.
  - `modsFor(toolId|null) -> Mods` — `DEFAULT_MODS`에 도구 mods 덮어쓰기
  - `power(mods) -> number` — 강함 점수: `scoreMul + (comboRateMul-1) + warnBonusMs/1000 + (detectorThreshold-0.8)*2 + (1-aiRateMul)`
  - `rollRarity(rng, weights=CONFIG.RARITY_WEIGHTS, {minRarity='common'}={}) -> rarity` — minRarity 미만 등급은 가중치 0으로
  - `pull(rng, opts) -> tool` — 등급 뽑고 그 등급 도구 중 균등
  - `applyPull(save, tool, {free:boolean}) -> Save` — 무료가 아니면 `PULL_COST` 차감(부족하면 throw), `owned[id]++`, 무료면 `firstPullUsed=true`, 처음 얻은 도구면 자동 장착하지 않음

- [ ] **Step 1: 실패하는 테스트 작성:**
  - 등급별 평균 `power`가 엄격히 증가(일반 < 희귀 < 초희귀 < 에픽 < 전설) — 사용자 결정 "높을수록 확실히 강함"
  - 모든 도구 id 고유, 각 등급 2개 이상
  - `rollRarity(()=>0)==='common'`, `rollRarity(()=>0.999)==='legendary'`
  - `rollRarity(()=>0, undefined, {minRarity:'rare'})==='rare'`
  - 가중치 합 100, legendary 1
  - `applyPull({coins:40,...}, tool, {free:false})` throw; `{coins:60}`이면 coins 10, owned 증가
  - `modsFor(null)`이 `DEFAULT_MODS`와 같음
- [ ] **Step 2:** FAIL. **Step 3:** 구현. **Step 4:** PASS.
- [ ] **Step 5:** UI: 결과 화면에서 `coinsFor(final)`만큼 코인 지급·표시. 첫 판 후 `firstPullUsed===false`면 "무료 뽑기 1회! (희귀 이상 확정)" 버튼. 가챠 화면: 씨앗이 흔들리다 터지는 연출, 등급별 빛 색(일반 회색, 희귀 초록, 초희귀 파랑, 에픽 보라, 전설 금색 + 화면 전체 금빛 플래시). 도감: 5등급 순서로 전체 도구, 미보유는 실루엣 "???", 보유 도구 탭하면 장착(1개). 순위 등록 시 `tool`에 장착 도구 이모지+이름.
- [ ] **Step 6: 브라우저 검증:** 첫 판 후 무료 뽑기가 희귀 이상, 코인 부족하면 뽑기 버튼 비활성, 장착 후 게임 화면에 도구 표시, 새로고침해도 코인·도구 유지.
- [ ] **Step 7:** 커밋 `feat: gacha and tool dex`, push, Pages 재배포 확인.

---

### Task 8: 2차 연출 (도파민 장치)

**Files:**
- Modify: `js/engine.js`, `tests/engine.test.js`, `js/ui/game.js`, `js/ui/result.js`, `style.css`
- Create: `js/sound.js`(Web Audio로 짧은 효과음 합성, 외부 파일 없음)

**Interfaces:**
- `Round`에 추가: `feverLeftMs:0, buffs:[]` (buff = `{type:'invincible'|'triple', leftMs}`)
- `stepRound` 추가 동작:
  - 콤보가 `COMBO_MAX`에 처음 닿으면 `feverLeftMs = FEVER_MS`, `'fever'` 이벤트, 피버 중 holdPoints × `FEVER_MUL`
  - 판마다 한 번 이하 희귀 이벤트, 매 1초 `rng() < 0.03`로 발생: `'restroom'`(감독관 5초 back 고정 + invincible 5초), `'blackout'`(triple 3초: 점수 ×3), `'boar'`(감독관 3초 back 고정). 랜덤 사건(1초마다 `rng() < 0.05`): `'cough'`(2초 invincible), `'phoneBuzz'`(감독관 즉시 warning으로)
  - invincible 동안은 적발 안 됨
- `sound.play(name:'tick'|'combo'|'nearMiss'|'caught'|'fever'|'legend')`, 음소거 토글(localStorage)

- [ ] **Step 1: 실패하는 테스트 작성:** 콤보 5 도달 시 `'fever'` 한 번, 피버 중 1초 = `10*5*2 = 100`점; `rng`로 restroom 강제 시 5초간 looking 없음·적발 없음; blackout 동안 점수 ×3; phoneBuzz 직후 proctor `phase==='warning'`.
- [ ] **Step 2:** FAIL. **Step 3:** 구현. **Step 4:** PASS.
- [ ] **Step 5:** 연출: 점수 팝업 숫자, 적발 시 화면 흔들림 + `navigator.vibrate?.(200)`, 피버 배경 번쩍임, 이벤트 배너 문구("교수님 화장실 감 🚽 5초 무적!", "정전 ⚡ x3!", "학술림 멧돼지 난입 🐗", "옆자리 기침 😷 안전!", "📳 내 폰 진동…!!!"). 결과 화면에 `rivalryMessage`, "7위 → 4위 ⬆" (등록 전후 내 순위 비교), "내 점수 깨봐" 버튼 → `navigator.share` 또는 클립보드에 `"수목학 기말 ${final}점 (${칭호}) 깨봐 👉 ${링크}"`.
- [ ] **Step 6: 브라우저 검증:** 각 효과가 보이고 소리 토글이 되며 콘솔 에러 0개, 폰 크기에서 프레임 끊김 없음.
- [ ] **Step 7:** 커밋 `feat: fever, events, juice, share`, push, 재배포.

---

### Task 9: 마무리 배포

- [ ] **Step 1:** **사용자 확인 후** Supabase SQL Editor에서 개발 중 테스트 점수 삭제(`delete from scores;` — 지울 개수를 먼저 `select count(*)`로 보여주고 승인받기).
- [ ] **Step 2:** 실제 폰 크기로 배포 링크에서 전체 흐름(첫 판 → 확인서/칭호 → 무료 뽑기 → 장착 → 순위 등록 → 공유) 1회.
- [ ] **Step 3:** 사용자에게 최종 링크와 "단톡용 문구" 전달.
