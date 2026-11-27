const KEY = 'aicheat.save';

export const DEFAULT_SAVE = Object.freeze({
  coins: 0,
  owned: {},
  equipped: null,
  nickname: null,
  firstPullUsed: false,
  gamesPlayed: 0,
  muted: false,
});

export function loadSave(storage = globalThis.localStorage) {
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) return { ...DEFAULT_SAVE, owned: {} };
    const data = JSON.parse(raw);
    return { ...DEFAULT_SAVE, ...data, owned: { ...(data.owned || {}) } };
  } catch {
    return { ...DEFAULT_SAVE, owned: {} };
  }
}

export function saveSave(save, storage = globalThis.localStorage) {
  try {
    storage?.setItem(KEY, JSON.stringify(save));
  } catch {
    // 시크릿 모드 등 저장 불가 — 이번 판은 메모리로만
  }
}
