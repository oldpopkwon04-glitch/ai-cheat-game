import { DEFAULT_MODS } from './config.js';
import { startGame } from './ui/game.js';
import { showResult } from './ui/result.js';

const screens = {};
document.querySelectorAll('.screen').forEach((s) => { screens[s.id.replace('screen-', '')] = s; });

export function show(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('active', key === name);
}

let current = null;

function play() {
  current?.stop();
  show('game');
  current = startGame(screens.game, {
    mods: DEFAULT_MODS,
    onEnd: (result, meta) => {
      current = null;
      show('result');
      showResult(screens.result, result, meta, { onRetry: play });
    },
  });
}

document.getElementById('btn-start').addEventListener('click', play);
show('intro');
