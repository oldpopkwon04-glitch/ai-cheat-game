import { CONFIG } from './config.js';
import { comboFor, holdPoints, aiRate, isDetected, finalScore, coinsFor } from './scoring.js';
import { createProctor, stepProctor, isWatching } from './proctor.js';

export function createRound({ proctorId, mods, rng }) {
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
  };
}

export function stepRound(r, dtMs, input, rng) {
  if (r.paused || r.over) return { round: r, events: [] };
  const events = [];
  const next = { ...r };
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
    const pts = holdPoints(dtMs, sliceCombo, r.mods);
    next.holdMs = (r.holding ? r.holdMs : 0) + dtMs;
    next.combo = comboFor(next.holdMs, r.mods);
    if (next.combo > sliceCombo) events.push('combo');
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

  next.elapsedMs = r.elapsedMs + dtMs;

  if (isWatching(next.proctor) && input.holding) {
    next.over = true;
    next.caught = true;
    next.cause = 'proctor';
    events.push('caught');
    return { round: next, events };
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
