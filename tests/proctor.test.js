import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MODS } from '../js/config.js';
import { PROCTORS, createProctor, stepProctor, speedFactor, isWatching } from '../js/proctor.js';
import { seq } from './helpers.js';

const step = (p, dt, rng, mods = DEFAULT_MODS, elapsed = 0) => stepProctor(p, dt, elapsed, rng, mods);

test('PROCTORS has three types', () => {
  assert.deepEqual(Object.keys(PROCTORS).sort(), ['cctv', 'fakeTA', 'professor']);
});

test('createProctor starts facing the board', () => {
  const p = createProctor('professor', seq(0));
  assert.equal(p.phase, 'back');
  assert.equal(p.phaseLeftMs, 2500);
  assert.equal(isWatching(p), false);
});

test('professor cycles back -> warning -> looking -> back', () => {
  const rng = seq(0);
  let p = createProctor('professor', rng);
  let r = step(p, 2500, rng);
  assert.equal(r.proctor.phase, 'warning');
  assert.deepEqual(r.events, ['warning']);
  r = step(r.proctor, 700, rng);
  assert.equal(r.proctor.phase, 'looking');
  assert.equal(isWatching(r.proctor), true);
  assert.deepEqual(r.events, ['look']);
  r = step(r.proctor, 1500, rng);
  assert.equal(r.proctor.phase, 'back');
  assert.deepEqual(r.events, ['turnBack']);
});

test('fakeTA can fake the look', () => {
  const rng = seq(0.1);
  let p = createProctor('fakeTA', rng);
  let r = step(p, p.phaseLeftMs, rng);
  assert.equal(r.proctor.phase, 'warning');
  r = step(r.proctor, r.proctor.phaseLeftMs, rng);
  assert.equal(r.proctor.phase, 'back');
  assert.deepEqual(r.events, ['fake']);
});

test('warnBonusMs lengthens the warning', () => {
  const rng = seq(0);
  const mods = { ...DEFAULT_MODS, warnBonusMs: 300 };
  let r = step(createProctor('professor', rng), 2500, rng, mods);
  assert.equal(r.proctor.phaseLeftMs, 1000);
});

test('speedFactor halves durations by the end', () => {
  assert.equal(speedFactor(0), 1);
  assert.equal(speedFactor(30000), 0.5);
});

test('a big dt emits every transition in order', () => {
  const rng = seq(0);
  const r = step(createProctor('professor', rng), 10000, rng);
  assert.deepEqual(r.events.slice(0, 4), ['warning', 'look', 'turnBack', 'warning']);
});
