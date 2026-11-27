import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG, DEFAULT_MODS } from '../js/config.js';
import { RARITIES, TOOLS, modsFor, power } from '../js/tools.js';
import { rollRarity, pull, applyPull } from '../js/gacha.js';
import { loadSave, saveSave, DEFAULT_SAVE } from '../js/storage.js';

const avgPower = (rarity) => {
  const ts = TOOLS.filter((t) => t.rarity === rarity);
  return ts.reduce((s, t) => s + power(modsFor(t.id)), 0) / ts.length;
};

test('higher rarity is strictly stronger on average', () => {
  for (let i = 1; i < RARITIES.length; i++) {
    assert.ok(avgPower(RARITIES[i]) > avgPower(RARITIES[i - 1]), `${RARITIES[i]} > ${RARITIES[i - 1]}`);
  }
});

test('tool ids unique and at least two per rarity', () => {
  assert.equal(new Set(TOOLS.map((t) => t.id)).size, TOOLS.length);
  for (const r of RARITIES) assert.ok(TOOLS.filter((t) => t.rarity === r).length >= 2, r);
});

test('modsFor(null) is the default', () => {
  assert.deepEqual(modsFor(null), { ...DEFAULT_MODS });
});

test('rarity weights sum to 100 with 1% legendary', () => {
  const w = CONFIG.RARITY_WEIGHTS;
  assert.equal(Object.values(w).reduce((a, b) => a + b, 0), 100);
  assert.equal(w.legendary, 1);
});

test('rollRarity edges and minimum', () => {
  assert.equal(rollRarity(() => 0), 'common');
  assert.equal(rollRarity(() => 0.999), 'legendary');
  assert.equal(rollRarity(() => 0, undefined, { minRarity: 'rare' }), 'rare');
});

test('pull returns a tool of the rolled rarity', () => {
  const t = pull(() => 0.999);
  assert.equal(t.rarity, 'legendary');
});

test('applyPull spends coins or uses the free pull', () => {
  const tool = TOOLS[0];
  assert.throws(() => applyPull({ ...DEFAULT_SAVE, coins: 40 }, tool, { free: false }));
  const s = applyPull({ ...DEFAULT_SAVE, coins: 60 }, tool, { free: false });
  assert.equal(s.coins, 10);
  assert.equal(s.owned[tool.id], 1);
  const f = applyPull({ ...DEFAULT_SAVE, coins: 0 }, tool, { free: true });
  assert.equal(f.coins, 0);
  assert.equal(f.firstPullUsed, true);
});

function memStorage(init = {}) {
  const m = { ...init };
  return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } };
}

test('loadSave survives broken JSON and round-trips', () => {
  assert.deepEqual(loadSave(memStorage({ 'aicheat.save': '{깨짐' })), DEFAULT_SAVE);
  const st = memStorage();
  const s = { ...DEFAULT_SAVE, coins: 77, owned: { penCam: 2 }, equipped: 'penCam', nickname: '솔' };
  saveSave(s, st);
  assert.deepEqual(loadSave(st), s);
});
