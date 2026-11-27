import { CONFIG } from '../config.js';
import { PROCTORS } from '../proctor.js';
import { createRound, stepRound, roundResult } from '../engine.js';
import { aiRate } from '../scoring.js';
import { play as sfx } from '../sound.js';
import { proctorSvg } from './proctor-art.js';

const EVENT_TEXT = {
  restroom: ['🚽 교수님 화장실 감! 5초 무적!', 'good'],
  blackout: ['⚡ 정전! 3초간 점수 x3!', 'good'],
  boar: ['🐗 학술림 멧돼지 난입! 다들 창밖 봄', 'good'],
  cough: ['😷 옆자리 기침! 2초 안전!', 'good'],
  phoneBuzz: ['📳 내 폰 진동…!!!', 'panic'],
};

const BOARD_LINES = [
  '1. 침엽수와 활엽수의 차이를 서술하시오 (10점)',
  '2. 소나무의 학명을 쓰시오 (5점)',
  '3. 광릉 숲의 극상림 수종은? (10점)',
];

const STATUS = {
  back: '✅ 칠판 보는 중 — 지금 꾹!',
  warning: '⚠️ 돌아본다! 손 떼!!',
  looking: '🚨 쳐다보는 중 — 누르면 걸림',
};
const CHALK_TEXT = BOARD_LINES.join('\n');
const CHALK_MS_PER_CHAR = 70;

export function startGame(root, { mods, onEnd, rng = Math.random, toolEmoji = '' }) {
  const ids = Object.keys(PROCTORS);
  const proctorId = ids[Math.floor(rng() * ids.length)];
  const type = PROCTORS[proctorId];
  let round = createRound({ proctorId, mods, rng, randomEvents: true });

  root.innerHTML = `
    <div class="hud">
      <span class="timer">0:30</span>
      <span class="score">0</span>
      <span class="combo">x1</span>
    </div>
    <div class="stage">
      <div class="board-text"></div>
      <div class="proctor back type-${proctorId}"><div class="figure">${proctorSvg(proctorId)}</div><span class="bubble">${proctorId === 'cctv' ? '삐빅' : '큼큼'}</span></div>
      <div class="tag"></div>
      <div class="status"></div>
    </div>
    <div class="sheet">
      <div class="sheet-row"><span>🤖 AI 사용률 <span class="tool"></span></span><span class="ai-pct">0%</span></div>
      <div class="meter"><i></i></div>
    </div>
    <div class="controls">
      <button class="ctrl ctrl-hold" type="button">꾹 🤖<br>AI 컨닝<small>PC: 스페이스</small></button>
      <button class="ctrl ctrl-solve" type="button">연타 ✍️<br>직접 풀기<small>PC: F</small></button>
    </div>
    <div class="banner"></div>
    <div class="fever-tag">🔥 AI 각성 모드 x2 🔥</div>
    <div class="pops"></div>
    <div class="danger-overlay"></div>
    <div class="countdown"></div>`;

  const $ = (s) => root.querySelector(s);
  const el = {
    timer: $('.timer'), score: $('.score'), combo: $('.combo'), proctor: $('.proctor'), status: $('.status'),
    aiPct: $('.ai-pct'), meter: $('.meter'), meterBar: $('.meter > i'), hold: $('.ctrl-hold'), solve: $('.ctrl-solve'),
    banner: $('.banner'), countdown: $('.countdown'), pops: $('.pops'),
  };
  root.querySelector('.tag').textContent = `${type.emoji} ${type.label}`;
  const boardText = root.querySelector('.board-text');
  let chalkMs = 0;
  let lastPhase = 'back';
  root.querySelector('.tool').textContent = toolEmoji;

  let holding = false;
  let taps = 0;
  let raf = 0;
  let last = 0;
  let stopped = false;
  let resumeTimer = 0;

  // ── 입력 ── 버튼 밖으로 미끄러지거나 취소되면 뗀 것으로 처리
  const press = (e) => { e.preventDefault(); holding = true; };
  const release = () => { holding = false; };
  el.hold.addEventListener('pointerdown', press);
  ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture'].forEach((t) => el.hold.addEventListener(t, release));
  const tap = (e) => {
    e.preventDefault();
    taps++;
    el.solve.classList.add('tap');
    setTimeout(() => el.solve.classList.remove('tap'), 60);
  };
  el.solve.addEventListener('pointerdown', tap);
  const onKeyDown = (e) => {
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) holding = true; }
    if (e.code === 'KeyF' && !e.repeat) { taps++; }
  };
  const onKeyUp = (e) => { if (e.code === 'Space') holding = false; };
  const noMenu = (e) => e.preventDefault();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', release);
  root.addEventListener('contextmenu', noMenu);

  // ── 앱 전환 시 일시정지 → 돌아오면 3-2-1 ──
  const onVisibility = () => {
    if (round.over) return;
    if (document.hidden) {
      clearInterval(resumeTimer);
      holding = false;
      round = { ...round, paused: true, holding: false, holdMs: 0, combo: 1 };
      el.countdown.textContent = '⏸';
      el.countdown.classList.add('show');
    } else {
      let n = 3;
      el.countdown.textContent = n;
      resumeTimer = setInterval(() => {
        n--;
        if (n > 0) { el.countdown.textContent = n; return; }
        clearInterval(resumeTimer);
        el.countdown.classList.remove('show');
        last = performance.now();
        round = { ...round, paused: false };
      }, 600);
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  function showBanner(text, cls) {
    el.banner.className = 'banner';
    void el.banner.offsetWidth; // 애니메이션 재시작
    el.banner.textContent = text;
    el.banner.classList.add('show', cls);
  }

  function pop(text, cls = '') {
    const d = document.createElement('div');
    d.className = `pop ${cls}`;
    d.textContent = text;
    d.style.left = `${30 + Math.random() * 40}%`;
    el.pops.append(d);
    setTimeout(() => d.remove(), 900);
  }

  function handle(events) {
    for (const ev of events) {
      if (EVENT_TEXT[ev]) { showBanner(...EVENT_TEXT[ev]); sfx(ev === 'phoneBuzz' ? 'warning' : 'event'); }
      if (ev === 'combo') { sfx('combo'); pop(`x${round.combo}!`, 'combo-pop'); }
      if (ev === 'warning') sfx('warning');
      if (ev === 'fever') { sfx('fever'); showBanner('🔥 AI 각성 모드! 점수 2배 🔥', 'good'); }
      if (ev === 'nearMiss') {
        showBanner(`간발의 차이!! +${CONFIG.NEAR_MISS_BONUS}`, 'good');
        sfx('nearMiss');
        pop(`+${CONFIG.NEAR_MISS_BONUS}`, 'big-pop');
        root.classList.add('slowmo');
        setTimeout(() => root.classList.remove('slowmo'), 400);
      } else if (ev === 'panic') {
        showBanner('⏰ 종료 5분 전입니다!', 'panic');
        el.timer.classList.add('panic');
      } else if (ev === 'fake') {
        showBanner('😏 낚였지?', 'good');
      } else if (ev === 'caught') {
        root.classList.add('shake');
        navigator.vibrate?.(200);
        sfx('caught');
        showBanner('🚨 딱 걸렸다!', 'panic');
      } else if (ev === 'detected') {
        showBanner('🤖 GPT 탐지기 작동…', 'panic');
        sfx('caught');
      } else if (ev === 'end') {
        showBanner('📝 시험 종료!', 'good');
        sfx('end');
      }
    }
  }

  function render() {
    const left = Math.max(0, CONFIG.ROUND_MS - round.elapsedMs);
    el.timer.textContent = `0:${String(Math.ceil(left / 1000)).padStart(2, '0')}`;
    el.score.textContent = Math.floor(round.score);
    el.combo.textContent = round.holding ? `x${round.combo}${round.combo >= 3 ? '🔥' : ''}` : 'x1';
    el.combo.classList.toggle('hot', round.holding && round.combo >= 3);
    const phase = round.proctor.phase;
    if (phase !== lastPhase) {
      el.proctor.classList.remove('turn');
      void el.proctor.offsetWidth;
      el.proctor.classList.add('turn');
      lastPhase = phase;
    }
    el.proctor.classList.remove('back', 'warning', 'looking');
    el.proctor.classList.add(phase);
    root.dataset.phase = phase;
    el.status.textContent = STATUS[phase];
    const chars = Math.floor(chalkMs / CHALK_MS_PER_CHAR) % (CHALK_TEXT.length + 20);
    boardText.textContent = CHALK_TEXT.slice(0, chars);
    const rate = aiRate(round, round.mods);
    el.aiPct.textContent = `${Math.round(rate * 100)}%`;
    el.meterBar.style.width = `${rate * 100}%`;
    el.meter.classList.toggle('warn', rate > round.mods.detectorThreshold);
    el.hold.classList.toggle('on', holding);
    root.classList.toggle('fever', round.feverLeftMs > 0);
    root.classList.toggle('invincible', round.buffs.some((b) => b.type === 'invincible'));
    root.classList.toggle('triple', round.buffs.some((b) => b.type === 'triple'));
  }

  function frame(now) {
    if (stopped) return;
    const dt = Math.max(0, Math.min(100, now - last));
    last = now;
    const out = stepRound(round, dt, { holding, solveTaps: taps }, rng);
    if (!round.paused && round.proctor.phase === 'back') chalkMs += dt;
    taps = 0;
    round = out.round;
    handle(out.events);
    render();
    if (round.over) {
      cleanup();
      const result = roundResult(round);
      setTimeout(() => onEnd(result, { proctorLabel: type.label, proctorEmoji: type.emoji, comboAtEnd: round.combo }), round.caught ? 900 : 700);
      return;
    }
    raf = requestAnimationFrame(frame);
  }

  function cleanup() {
    stopped = true;
    cancelAnimationFrame(raf);
    clearInterval(resumeTimer);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', release);
    document.removeEventListener('visibilitychange', onVisibility);
  }

  root.classList.remove('shake', 'slowmo', 'fever', 'invincible', 'triple');
  render();
  last = performance.now();
  raf = requestAnimationFrame(frame);
  return { stop: cleanup };
}
