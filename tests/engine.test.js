import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MODS } from '../js/config.js';
import { createRound, stepRound, roundResult } from '../js/engine.js';
import { seq } from './helpers.js';

const newRound = (rng = seq(0)) => createRound({ proctorId: 'professor', mods: DEFAULT_MODS, rng });
const HOLD = { holding: true, solveTaps: 0 };
const IDLE = { holding: false, solveTaps: 0 };

// dt를 작은 조각으로 나눠 진행하며 모든 이벤트를 모은다.
function run(r, totalMs, input, rng, dt = 50) {
  const events = [];
  for (let t = 0; t < totalMs && !r.over; t += dt) {
    const step = Math.min(dt, totalMs - t);
    const out = stepRound(r, step, typeof input === 'function' ? input(r) : input, rng);
    r = out.round;
    events.push(...out.events);
  }
  return { round: r, events };
}

test('holding for one second earns 10 AI points', () => {
  const rng = seq(0);
  const { round } = run(newRound(rng), 1000, HOLD, rng);
  assert.equal(Math.round(round.score), 10);
  assert.equal(Math.round(round.aiPoints), 10);
});

test('solve taps count only when not holding', () => {
  const rng = seq(0);
  let r = newRound(rng);
  r = stepRound(r, 16, { holding: false, solveTaps: 3 }, rng).round;
  assert.equal(r.score, 3);
  assert.equal(r.selfPoints, 3);
  r = stepRound(r, 16, { holding: true, solveTaps: 3 }, rng).round;
  assert.equal(r.selfPoints, 3);
});

test('releasing in the last 200ms of the warning is a near miss', () => {
  const rng = seq(0);
  let { round } = run(newRound(rng), 2500, IDLE, rng);
  assert.equal(round.proctor.phase, 'warning');
  ({ round } = run(round, 600, HOLD, rng));
  const before = round.score;
  const out = stepRound(round, 16, IDLE, rng);
  assert.ok(out.events.includes('nearMiss'));
  assert.equal(out.round.score - before, 50);
});

test('releasing early in the warning is not a near miss', () => {
  const rng = seq(0);
  let { round } = run(newRound(rng), 2500, HOLD, rng);
  const out = stepRound(round, 16, IDLE, rng);
  assert.ok(!out.events.includes('nearMiss'));
});

test('holding while the proctor looks gets you caught, half score', () => {
  const rng = seq(0);
  const { round, events } = run(newRound(rng), 5000, HOLD, rng);
  assert.ok(events.includes('caught'));
  assert.equal(round.over, true);
  assert.equal(round.cause, 'proctor');
  assert.equal(roundResult(round).final, Math.floor(round.score * 0.5));
});

test('pure AI play gets flagged by the detector at the end', () => {
  const rng = seq(0);
  const { round, events } = run(newRound(rng), 30000, (r) => (r.proctor.phase === 'back' ? HOLD : IDLE), rng);
  assert.ok(events.includes('detected'));
  assert.equal(round.cause, 'detector');
  assert.equal(round.caught, true);
});

test('mixing in self-solving survives the detector', () => {
  const rng = seq(0);
  const policy = (r) => (r.proctor.phase === 'back' ? HOLD : { holding: false, solveTaps: 1 });
  const { round, events } = run(newRound(rng), 30000, policy, rng);
  assert.ok(events.includes('end'));
  assert.equal(round.caught, false);
  assert.ok(roundResult(round).aiRate < 0.8);
});

test('panic fires once at the last 10 seconds', () => {
  const rng = seq(0);
  const { events } = run(newRound(rng), 25000, IDLE, rng);
  assert.equal(events.filter((e) => e === 'panic').length, 1);
});

test('paused round does not change', () => {
  const rng = seq(0);
  const r = { ...newRound(rng), paused: true };
  const out = stepRound(r, 1000, HOLD, rng);
  assert.deepEqual(out.round, r);
  assert.deepEqual(out.events, []);
});

// ── Task 8: fever, events ──
import { applyEvent } from '../js/engine.js';

const calm = (r) => ({ ...r, proctor: { ...r.proctor, phase: 'back', phaseLeftMs: 1e9 } });

test('reaching max combo starts fever and doubles points', () => {
  const rng = seq(0);
  let { round, events } = run(calm(newRound(rng)), 4000, HOLD, rng);
  assert.equal(events.filter((e) => e === 'fever').length, 1);
  assert.ok(round.feverLeftMs > 0);
  const before = round.score;
  ({ round } = run(round, 1000, HOLD, rng));
  assert.equal(Math.round(round.score - before), 100);
});

test('restroom: proctor stays away for 5s', () => {
  const rng = seq(0);
  const r = applyEvent(newRound(rng), 'restroom');
  const { events } = run(r, 4900, HOLD, rng);
  assert.ok(!events.includes('look'));
  assert.ok(!events.includes('caught'));
});

test('blackout triples points', () => {
  const rng = seq(0);
  const r = applyEvent(calm(newRound(rng)), 'blackout');
  const { round } = run(r, 1000, HOLD, rng);
  assert.equal(Math.round(round.score), 30);
});

test('phoneBuzz makes the proctor start turning', () => {
  const r = applyEvent(newRound(seq(0)), 'phoneBuzz');
  assert.equal(r.proctor.phase, 'warning');
});

test('cough gives 2s of invincibility even while watched', () => {
  const rng = seq(0);
  let r = newRound(rng);
  r = { ...r, proctor: { ...r.proctor, phase: 'looking', phaseLeftMs: 1e9 } };
  r = applyEvent(r, 'cough');
  let out = run(r, 1900, HOLD, rng);
  assert.ok(!out.events.includes('caught'));
  out = run(out.round, 300, HOLD, rng);
  assert.ok(out.events.includes('caught'));
});

test('random events only fire when enabled', () => {
  const rng = seq(0);
  const { events } = run(newRound(rng), 3000, IDLE, rng);
  assert.ok(!events.some((e) => ['restroom', 'blackout', 'boar', 'cough', 'phoneBuzz'].includes(e)));
  const on = createRound({ proctorId: 'professor', mods: DEFAULT_MODS, rng, randomEvents: true });
  const out = run(on, 3000, IDLE, rng);
  assert.ok(out.events.some((e) => ['restroom', 'blackout', 'boar'].includes(e)));
});
