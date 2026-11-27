// 밸런스 상수 — 여기 숫자만 바꿔서 게임 감각을 조절한다.
export const CONFIG = Object.freeze({
  ROUND_MS: 30000,
  HOLD_POINTS_PER_SEC: 10,
  COMBO_STEP_MS: 1000,
  COMBO_MAX: 5,
  SOLVE_TAP_POINTS: 1,
  NEAR_MISS_MS: 200,
  NEAR_MISS_BONUS: 50,
  DETECTOR_THRESHOLD: 0.8,
  CAUGHT_SCORE_RATIO: 0.5,
  COIN_PER_POINTS: 10,
  MIN_COINS: 5,
  PULL_COST: 50,
  FINAL_PANIC_MS: 10000,
  FEVER_MS: 3000,
  FEVER_MUL: 2,
  RARITY_WEIGHTS: Object.freeze({ common: 55, rare: 27, superRare: 12, epic: 5, legendary: 1 }),
});

export const DEFAULT_MODS = Object.freeze({
  scoreMul: 1,
  comboRateMul: 1,
  warnBonusMs: 0,
  detectorThreshold: CONFIG.DETECTOR_THRESHOLD,
  aiRateMul: 1,
});
