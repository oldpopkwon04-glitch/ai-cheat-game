import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MODS } from '../js/config.js';
import { comboFor, holdPoints, aiRate, isDetected, finalScore, coinsFor } from '../js/scoring.js';

test('comboFor grows one step per second up to max', () => {
  assert.equal(comboFor(0, DEFAULT_MODS), 1);
  assert.equal(comboFor(2500, DEFAULT_MODS), 3);
  assert.equal(comboFor(99999, DEFAULT_MODS), 5);
  assert.equal(comboFor(1000, { ...DEFAULT_MODS, comboRateMul: 2 }), 3);
});

test('holdPoints scales with time and combo', () => {
  assert.equal(holdPoints(1000, 3, DEFAULT_MODS), 30);
});

test('aiRate', () => {
  assert.equal(aiRate({ aiPoints: 0, selfPoints: 0 }, DEFAULT_MODS), 0);
  assert.equal(aiRate({ aiPoints: 80, selfPoints: 20 }, DEFAULT_MODS), 0.8);
});

test('isDetected is strictly above threshold', () => {
  assert.equal(isDetected(0.8, DEFAULT_MODS), false);
  assert.equal(isDetected(0.81, DEFAULT_MODS), true);
});

test('finalScore halves when caught', () => {
  assert.equal(finalScore(101.7, false), 101);
  assert.equal(finalScore(101, true), 50);
});

test('coinsFor has a floor', () => {
  assert.equal(coinsFor(0), 5);
  assert.equal(coinsFor(237), 23);
});
