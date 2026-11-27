import { CONFIG } from './config.js';

export const PROCTORS = Object.freeze({
  professor: { label: '정년 앞둔 교수님', emoji: '👴', backMs: [2500, 4500], warnMs: 700, lookMs: 1500, fakeChance: 0 },
  fakeTA: { label: '페이크 조교', emoji: '😏', backMs: [1500, 3500], warnMs: 500, lookMs: 1200, fakeChance: 0.4 },
  cctv: { label: 'CCTV', emoji: '📹', backMs: [1200, 3000], warnMs: 250, lookMs: 1000, fakeChance: 0 },
});

export function speedFactor(elapsedMs) {
  return 1 - 0.5 * Math.min(1, Math.max(0, elapsedMs / CONFIG.ROUND_MS));
}

function backDuration(type, elapsedMs, rng) {
  const [lo, hi] = type.backMs;
  return (lo + (hi - lo) * rng()) * speedFactor(elapsedMs);
}

export function createProctor(typeId, rng) {
  const type = PROCTORS[typeId];
  return { typeId, phase: 'back', phaseLeftMs: backDuration(type, 0, rng), willFake: false };
}

export function isWatching(p) {
  return p.phase === 'looking';
}

// 시간을 dtMs만큼 진행한다. dt가 여러 단계를 건너뛰면 이벤트를 순서대로 모두 낸다.
export function stepProctor(p, dtMs, elapsedMs, rng, mods) {
  const type = PROCTORS[p.typeId];
  const next = { ...p };
  const events = [];
  let left = dtMs;
  let t = elapsedMs;
  while (left >= next.phaseLeftMs) {
    left -= next.phaseLeftMs;
    t += next.phaseLeftMs;
    if (next.phase === 'back') {
      next.phase = 'warning';
      next.willFake = rng() < type.fakeChance;
      next.phaseLeftMs = type.warnMs + mods.warnBonusMs;
      events.push('warning');
    } else if (next.phase === 'warning') {
      if (next.willFake) {
        next.phase = 'back';
        next.willFake = false;
        next.phaseLeftMs = backDuration(type, t, rng);
        events.push('fake');
      } else {
        next.phase = 'looking';
        next.phaseLeftMs = type.lookMs;
        events.push('look');
      }
    } else {
      next.phase = 'back';
      next.phaseLeftMs = backDuration(type, t, rng);
      events.push('turnBack');
    }
  }
  next.phaseLeftMs -= left;
  return { proctor: next, events };
}
