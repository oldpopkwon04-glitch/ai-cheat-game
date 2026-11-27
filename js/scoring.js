import { CONFIG } from './config.js';

export function comboFor(holdMs, mods) {
  return Math.min(CONFIG.COMBO_MAX, 1 + Math.floor((holdMs * mods.comboRateMul) / CONFIG.COMBO_STEP_MS));
}

export function holdPoints(dtMs, combo, mods) {
  return CONFIG.HOLD_POINTS_PER_SEC * (dtMs / 1000) * combo * mods.scoreMul;
}

export function aiRate({ aiPoints, selfPoints }, mods) {
  const ai = aiPoints * mods.aiRateMul;
  const total = ai + selfPoints;
  if (total <= 0) return 0;
  return Math.min(1, ai / total);
}

export function isDetected(rate, mods) {
  return rate > mods.detectorThreshold;
}

export function finalScore(rawScore, caught) {
  return Math.floor(caught ? rawScore * CONFIG.CAUGHT_SCORE_RATIO : rawScore);
}

export function coinsFor(final) {
  return Math.max(CONFIG.MIN_COINS, Math.floor(final / CONFIG.COIN_PER_POINTS));
}
