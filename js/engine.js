import { CONFIG } from './config.js';
import { comboFor, holdPoints, aiRate, isDetected, finalScore, coinsFor } from './scoring.js';
import { PROCTORS, createProctor, stepProctor, isWatching } from './proctor.js';

export const RARE_EVENTS = ['restroom', 'blackout', 'boar'];
export const SMALL_EVENTS = ['cough', 'phoneBuzz'];
const RARE_CHANCE = 0.03; // 1초마다, 판당 최대 1번
const SMALL_CHANCE = 0.05; // 1초마다

export function createRound({ proctorId, mods, rng, randomEvents = false }) {
  return {
    elapsedMs: 0,
    score: 0,
    aiPoints: 0,
    selfPoints: 0,
    holding: false,
    holdMs: 0,
    combo: 1,
    maxCombo: 1,
    proctor: createProctor(proctorId, rng),
    mods,
    over: false,
    caught: false,
    cause: null,
    paused: false,
    feverLeftMs: 0,
    buffs: [],
    randomEvents,
    rareUsed: false,
  };
}

const hasBuff = (r, type) => r.buffs.some((b) => b.type === type && b.leftMs > 0);

// 사건을 즉시 적용한다 (테스트와 랜덤 발생이 같은 경로를 쓴다)
export function applyEvent(r, name) {
  const next = { ...r, buffs: [...r.buffs], proctor: { ...r.proctor } };
  const sendAway = (ms) => { next.proctor = { ...next.proctor, phase: 'back', phaseLeftMs: ms, willFake: false }; };
  if (name === 'restroom') { sendAway(5000); next.buffs.push({ type: 'invincible', leftMs: 5000 }); }
  else if (name === 'blackout') next.buffs.push({ type: 'triple', leftMs: 3000 });
  else if (name === 'boar') sendAway(3000);
  else if (name === 'cough') next.buffs.push({ type: 'invincible', leftMs: 2000 });
  else if (name === 'phoneBuzz') {
    const type = PROCTORS[next.proctor.typeId];
    next.proctor = { ...next.proctor, phase: 'warning', phaseLeftMs: type.warnMs + r.mods.warnBonusMs, willFake: false };
  }
  return next;
}

function rollEvents(r, rng) {
  const events = [];
  let next = r;
  if (!r.rareUsed && rng() < RARE_CHANCE) {
    const name = RARE_EVENTS[Math.floor(rng() * RARE_EVENTS.length)];
    next = { ...applyEvent(next, name), rareUsed: true };
    events.push(name);
  } else if (rng() < SMALL_CHANCE) {
    const name = SMALL_EVENTS[Math.floor(rng() * SMALL_EVENTS.length)];
    next = applyEvent(next, name);
    events.push(name);
  }
  return { round: next, events };
}

export function stepRound(r, dtMs, input, rng) {
  if (r.paused || r.over) return { round: r, events: [] };
  const events = [];
  let next = { ...r };
  const prevProctor = r.proctor;

  // 아슬아슬: 진행 전 감독관 상태로 판정
  if (r.holding && !input.holding && prevProctor.phase === 'warning' && prevProctor.phaseLeftMs <= CONFIG.NEAR_MISS_MS) {
    next.score += CONFIG.NEAR_MISS_BONUS;
    events.push('nearMiss');
  }

  const stepped = stepProctor(prevProctor, dtMs, r.elapsedMs, rng, r.mods);
  next.proctor = stepped.proctor;
  events.push(...stepped.events);

  next.holding = input.holding;
  if (input.holding) {
    // 이번 조각의 점수는 조각 시작 시점의 콤보로 계산
    const sliceCombo = comboFor(r.holding ? r.holdMs : 0, r.mods);
    let mul = 1;
    if (r.feverLeftMs > 0) mul *= CONFIG.FEVER_MUL;
    if (hasBuff(r, 'triple')) mul *= 3;
    const pts = holdPoints(dtMs, sliceCombo, r.mods) * mul;
    next.holdMs = (r.holding ? r.holdMs : 0) + dtMs;
    next.combo = comboFor(next.holdMs, r.mods);
    if (next.combo > sliceCombo) events.push('combo');
    if (next.combo === CONFIG.COMBO_MAX && sliceCombo < CONFIG.COMBO_MAX) {
      next.feverLeftMs = CONFIG.FEVER_MS;
      events.push('fever');
    }
    next.score += pts;
    next.aiPoints = r.aiPoints + pts;
    next.maxCombo = Math.max(r.maxCombo, next.combo);
  } else {
    next.holdMs = 0;
    next.combo = 1;
    const pts = input.solveTaps * CONFIG.SOLVE_TAP_POINTS;
    next.score += pts;
    next.selfPoints = r.selfPoints + pts;
  }

  if (!(next.combo === CONFIG.COMBO_MAX && events.includes('fever'))) {
    next.feverLeftMs = Math.max(0, r.feverLeftMs - dtMs);
  }
  next.buffs = r.buffs.map((b) => ({ ...b, leftMs: b.leftMs - dtMs })).filter((b) => b.leftMs > 0);
  next.elapsedMs = r.elapsedMs + dtMs;

  if (isWatching(next.proctor) && input.holding && !hasBuff(r, 'invincible')) {
    next.over = true;
    next.caught = true;
    next.cause = 'proctor';
    events.push('caught');
    return { round: next, events };
  }

  // 1초마다 랜덤 사건
  if (r.randomEvents && Math.floor(next.elapsedMs / 1000) > Math.floor(r.elapsedMs / 1000) && next.elapsedMs < CONFIG.ROUND_MS) {
    const rolled = rollEvents(next, rng);
    next = rolled.round;
    events.push(...rolled.events);
  }

  const panicAt = CONFIG.ROUND_MS - CONFIG.FINAL_PANIC_MS;
  if (r.elapsedMs < panicAt && next.elapsedMs >= panicAt) events.push('panic');

  if (next.elapsedMs >= CONFIG.ROUND_MS) {
    next.over = true;
    if (isDetected(aiRate(next, r.mods), r.mods)) {
      next.caught = true;
      next.cause = 'detector';
      events.push('detected');
    } else {
      events.push('end');
    }
  }
  return { round: next, events };
}

export function roundResult(r) {
  const final = finalScore(r.score, r.caught);
  return {
    final,
    caught: r.caught,
    cause: r.cause,
    coins: coinsFor(final),
    aiRate: aiRate(r, r.mods),
    maxCombo: r.maxCombo,
  };
}
