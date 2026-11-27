import { DEFAULT_MODS } from './config.js';

export const RARITIES = ['common', 'rare', 'superRare', 'epic', 'legendary'];
export const RARITY_LABEL = { common: '일반', rare: '희귀', superRare: '초희귀', epic: '에픽', legendary: '전설' };

// 높은 등급일수록 확실히 강하다 (tests/gacha.test.js가 보장)
export const TOOLS = [
  { id: 'eraserNote', name: '지우개 속 쪽지', emoji: '🧽', rarity: 'common', mods: { scoreMul: 1.1 }, desc: '점수 +10%' },
  { id: 'sleeveNote', name: '소매 커닝페이퍼', emoji: '👕', rarity: 'common', mods: { warnBonusMs: 100 }, desc: '헛기침 예고 +0.1초' },
  { id: 'penCam', name: '볼펜캠', emoji: '🖊️', rarity: 'rare', mods: { scoreMul: 1.2, comboRateMul: 1.2 }, desc: '점수 +20%, 콤보 빨리 쌓임' },
  { id: 'waterLabel', name: '생수병 라벨', emoji: '🥤', rarity: 'rare', mods: { warnBonusMs: 200, detectorThreshold: 0.83 }, desc: '예고 +0.2초, 탐지기 둔감' },
  { id: 'smartwatch', name: '스마트워치', emoji: '⌚', rarity: 'superRare', mods: { warnBonusMs: 300, scoreMul: 1.2 }, desc: '예고 +0.3초, 점수 +20%' },
  { id: 'earbud', name: '투명 이어폰', emoji: '🎧', rarity: 'superRare', mods: { comboRateMul: 1.5, scoreMul: 1.15 }, desc: '콤보 1.5배 빠름, 점수 +15%' },
  { id: 'hudGlasses', name: '안경 HUD', emoji: '🕶️', rarity: 'epic', mods: { warnBonusMs: 400, scoreMul: 1.35, detectorThreshold: 0.86 }, desc: '예고 +0.4초, 점수 +35%, 탐지기 둔감' },
  { id: 'droneBird', name: '학술림 새 드론', emoji: '🐦', rarity: 'epic', mods: { comboRateMul: 1.8, scoreMul: 1.3, aiRateMul: 0.85 }, desc: '콤보 1.8배, 점수 +30%, AI 티 덜 남' },
  { id: 'laptopHack', name: '교수님 노트북 해킹', emoji: '💻', rarity: 'legendary', mods: { scoreMul: 1.6, comboRateMul: 2, detectorThreshold: 0.92, aiRateMul: 0.7 }, desc: '점수 +60%, 콤보 2배, 탐지기 거의 무력화' },
  { id: 'ancientTree', name: '천연기념물 나무의 정령', emoji: '🌳', rarity: 'legendary', mods: { warnBonusMs: 600, scoreMul: 1.5, comboRateMul: 1.6, detectorThreshold: 0.9 }, desc: '예고 +0.6초, 점수 +50%, 콤보 1.6배' },
];

export function toolById(id) {
  return TOOLS.find((t) => t.id === id) || null;
}

export function modsFor(toolId) {
  const tool = toolById(toolId);
  return { ...DEFAULT_MODS, ...(tool ? tool.mods : {}) };
}

export function power(mods) {
  return mods.scoreMul + (mods.comboRateMul - 1) + mods.warnBonusMs / 1000 + (mods.detectorThreshold - 0.8) * 2 + (1 - mods.aiRateMul);
}
