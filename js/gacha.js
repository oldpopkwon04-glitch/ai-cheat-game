import { CONFIG } from './config.js';
import { RARITIES, TOOLS } from './tools.js';

export function rollRarity(rng, weights = CONFIG.RARITY_WEIGHTS, { minRarity = 'common' } = {}) {
  const minIdx = RARITIES.indexOf(minRarity);
  const entries = RARITIES.map((r, i) => [r, i < minIdx ? 0 : weights[r]]);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let x = rng() * total;
  for (const [r, w] of entries) {
    if (x < w) return r;
    x -= w;
  }
  return RARITIES[RARITIES.length - 1];
}

export function pull(rng, opts = {}) {
  const rarity = rollRarity(rng, undefined, opts);
  const pool = TOOLS.filter((t) => t.rarity === rarity);
  return pool[Math.floor(rng() * pool.length)];
}

export function applyPull(save, tool, { free }) {
  if (!free && save.coins < CONFIG.PULL_COST) throw new Error('코인이 부족해요');
  return {
    ...save,
    coins: free ? save.coins : save.coins - CONFIG.PULL_COST,
    owned: { ...save.owned, [tool.id]: (save.owned[tool.id] || 0) + 1 },
    firstPullUsed: free ? true : save.firstPullUsed,
  };
}
