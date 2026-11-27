import { CONFIG } from '../config.js';
import { RARITY_LABEL, toolById } from '../tools.js';
import { pull, applyPull } from '../gacha.js';

// ctx: { getSave, setSave, onDex, onPlay, rng, sound? }
export function showGacha(root, ctx) {
  const rng = ctx.rng || Math.random;
  root.innerHTML = `
    <div class="gacha">
      <div class="gacha-top">
        <span class="coins"></span>
        <span class="equipped"></span>
      </div>
      <h2>🎰 컨닝 도구 뽑기</h2>
      <p class="gacha-rates">일반 55% · 희귀 27% · 초희귀 12% · 에픽 5% · <b>전설 1%</b></p>
      <div class="reveal"><div class="seed">🌰</div><div class="reveal-text">씨앗을 심어 도구를 키워보자</div></div>
      <div class="actions">
        <button class="btn btn-primary btn-big g-free" hidden>🎁 무료 뽑기 (희귀 이상 확정!)</button>
        <button class="btn btn-primary btn-big g-pull">🪙 ${CONFIG.PULL_COST} 코인으로 뽑기</button>
        <button class="btn g-equip" hidden>✅ 이거 장착하기</button>
        <div class="row">
          <button class="btn g-dex">📖 도감</button>
          <button class="btn g-play">📝 시험 보러 가기</button>
        </div>
      </div>
    </div>`;

  const $ = (s) => root.querySelector(s);
  const reveal = $('.reveal');
  let busy = false;
  let lastTool = null;

  function refresh() {
    const s = ctx.getSave();
    $('.coins').textContent = `🪙 ${s.coins}`;
    const eq = toolById(s.equipped);
    $('.equipped').textContent = eq ? `장착: ${eq.emoji} ${eq.name}` : '장착: 없음';
    $('.g-free').hidden = s.firstPullUsed || s.gamesPlayed < 1;
    $('.g-pull').disabled = busy || s.coins < CONFIG.PULL_COST;
    $('.g-free').disabled = busy;
    $('.g-equip').hidden = !lastTool || s.equipped === lastTool.id;
  }

  function doPull(free) {
    if (busy) return;
    const tool = pull(rng, free ? { minRarity: 'rare' } : {});
    let next;
    try { next = applyPull(ctx.getSave(), tool, { free }); } catch { return refresh(); }
    ctx.setSave(next);
    busy = true;
    lastTool = null;
    refresh();
    reveal.className = 'reveal charging';
    reveal.innerHTML = '<div class="seed">🌰</div><div class="reveal-text">두근두근…</div>';
    ctx.sound?.play('tick');
    setTimeout(() => {
      reveal.className = `reveal burst r-${tool.rarity}`;
      reveal.innerHTML = '';
      const icon = document.createElement('div');
      icon.className = 'tool-icon';
      icon.textContent = tool.emoji;
      const label = document.createElement('div');
      label.className = 'rarity-label';
      label.textContent = RARITY_LABEL[tool.rarity];
      const name = document.createElement('div');
      name.className = 'tool-name';
      name.textContent = tool.name;
      const desc = document.createElement('div');
      desc.className = 'tool-desc';
      desc.textContent = tool.desc;
      reveal.append(label, icon, name, desc);
      if (tool.rarity === 'legendary') {
        document.body.classList.add('gold-flash');
        setTimeout(() => document.body.classList.remove('gold-flash'), 1200);
        ctx.sound?.play('legend');
      } else {
        ctx.sound?.play('combo');
      }
      busy = false;
      lastTool = tool;
      refresh();
    }, tool.rarity === 'legendary' ? 1800 : 1200);
  }

  $('.g-free').addEventListener('click', () => doPull(true));
  $('.g-pull').addEventListener('click', () => doPull(false));
  $('.g-equip').addEventListener('click', () => {
    if (!lastTool) return;
    ctx.setSave({ ...ctx.getSave(), equipped: lastTool.id });
    refresh();
  });
  $('.g-dex').addEventListener('click', ctx.onDex);
  $('.g-play').addEventListener('click', ctx.onPlay);
  refresh();
}
