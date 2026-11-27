import { CONFIG } from './config.js';
import { modsFor, toolById } from './tools.js';
import { loadSave, saveSave } from './storage.js';
import { startGame } from './ui/game.js';
import { showResult } from './ui/result.js';
import { showGacha } from './ui/gacha.js';
import { showDex } from './ui/dex.js';
import { setMuted, play as sfx } from './sound.js';
import { SUPABASE } from './supabase-config.js';
import { createLeaderboard } from './leaderboard.js';
import { showBoard, mountSubmit } from './ui/board.js';
import { proctorSvg } from './ui/proctor-art.js';

const lb = createLeaderboard(SUPABASE);

const screens = {};
document.querySelectorAll('.screen').forEach((s) => { screens[s.id.replace('screen-', '')] = s; });

export function show(name) {
  for (const [key, el] of Object.entries(screens)) el.classList.toggle('active', key === name);
  screens[name].scrollTop = 0;
}

let save = loadSave();
const getSave = () => save;
const setSave = (s) => { save = s; saveSave(s); };

let current = null;
let lastScreen = 'intro';

function play() {
  current?.stop();
  show('game');
  const tool = toolById(save.equipped);
  current = startGame(screens.game, {
    mods: modsFor(save.equipped),
    toolEmoji: tool ? `· ${tool.emoji}` : '',
    onEnd: (result, meta) => {
      current = null;
      setSave({ ...save, coins: save.coins + result.coins, gamesPlayed: save.gamesPlayed + 1 });
      openResult(result, meta);
    },
  });
}

function openResult(result, meta) {
  show('result');
  lastScreen = 'result';
  showResult(screens.result, result, meta, {
    onRetry: play,
    onGacha: openGacha,
    onBoard: openBoard,
    extras: {
      showGacha: true,
      showBoard: lb.enabled,
      nickname: save.nickname,
      slot: (div) => {
        const coin = document.createElement('div');
        coin.className = 'coin-gain';
        coin.textContent = `🪙 +${result.coins} 코인 (보유 ${save.coins})`;
        div.append(coin);
        if (lb.enabled && result.final > 0) {
          const t = toolById(save.equipped);
          mountSubmit(div, { lb, getSave, setSave, onBoard: openBoard }, { score: result.final, tool: t ? `${t.emoji} ${t.name}` : null });
        }
        if (!save.firstPullUsed) {
          const free = document.createElement('button');
          free.className = 'btn btn-primary free-pull';
          free.textContent = '🎁 무료 뽑기 1회! (희귀 이상 확정)';
          free.addEventListener('click', openGacha);
          div.append(free);
        } else if (save.coins >= CONFIG.PULL_COST) {
          const hint = document.createElement('div');
          hint.className = 'pull-hint';
          hint.textContent = '🎰 뽑기 가능!';
          div.append(hint);
        }
      },
    },
  });
}

function openGacha() {
  show('gacha');
  showGacha(screens.gacha, { getSave, setSave, onDex: openDex, onPlay: play, sound: { play: sfx } });
}

function openBoard() {
  show('board');
  showBoard(screens.board, { lb, getSave, setSave, onBack: () => { show(lastScreen); }, onPlay: play });
}

function openDex() {
  show('dex');
  showDex(screens.dex, { getSave, setSave, onBack: openGacha });
}

const RULES = [
  ['back', '뒤돌아 판서', '꾹! AI 컨닝', 'ok'],
  ['warning', '큼큼, 고개 돌림', '바로 손 떼!', 'warn'],
  ['looking', '정면 감시', '누르면 F', 'bad'],
];
document.getElementById('rule-cards').innerHTML = RULES.map(([phase, what, todo, cls]) => `
  <div class="rule-card ${cls}">
    <div class="proctor ${phase} mini">${proctorSvg('professor')}</div>
    <div class="rule-what">${what}</div>
    <div class="rule-todo">${todo}</div>
  </div>`).join('');

document.getElementById('btn-start').addEventListener('click', play);
document.getElementById('btn-intro-gacha').addEventListener('click', openGacha);
if (save.gamesPlayed > 0) document.getElementById('btn-intro-gacha').hidden = false;
const introBoard = document.getElementById('btn-intro-board');
introBoard.hidden = !lb.enabled;
introBoard.addEventListener('click', () => { lastScreen = 'intro'; openBoard(); });
const muteBtn = document.getElementById('btn-mute');
const syncMute = () => { setMuted(save.muted); muteBtn.textContent = save.muted ? '🔇' : '🔊'; };
muteBtn.addEventListener('click', () => { setSave({ ...save, muted: !save.muted }); syncMute(); });
syncMute();
show('intro');
