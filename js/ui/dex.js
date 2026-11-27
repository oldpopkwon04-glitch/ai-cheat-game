import { RARITIES, RARITY_LABEL, TOOLS } from '../tools.js';

// ctx: { getSave, setSave, onBack }
export function showDex(root, ctx) {
  function render() {
    const s = ctx.getSave();
    const ownedCount = TOOLS.filter((t) => s.owned[t.id]).length;
    root.innerHTML = `
      <div class="dex">
        <div class="dex-head"><h2>📖 컨닝 도구 도감</h2><span>${ownedCount} / ${TOOLS.length}</span></div>
        <p class="dex-hint">가진 도구를 누르면 장착돼요 (1개)</p>
        <div class="dex-list"></div>
        <button class="btn btn-primary d-back">← 돌아가기</button>
      </div>`;
    const list = root.querySelector('.dex-list');
    for (const r of RARITIES) {
      const h = document.createElement('h3');
      h.className = `r-${r}`;
      h.textContent = RARITY_LABEL[r];
      list.append(h);
      const grid = document.createElement('div');
      grid.className = 'dex-grid';
      for (const t of TOOLS.filter((x) => x.rarity === r)) {
        const owned = s.owned[t.id] || 0;
        const card = document.createElement('button');
        card.className = `dex-card r-${r}${owned ? '' : ' locked'}${s.equipped === t.id ? ' equipped' : ''}`;
        card.type = 'button';
        card.disabled = !owned;
        const em = document.createElement('div');
        em.className = 'dex-emoji';
        em.textContent = owned ? t.emoji : '❓';
        const nm = document.createElement('div');
        nm.className = 'dex-name';
        nm.textContent = owned ? `${t.name} ×${owned}` : '???';
        const ds = document.createElement('div');
        ds.className = 'dex-desc';
        ds.textContent = owned ? (s.equipped === t.id ? '✅ 장착 중' : t.desc) : '';
        card.append(em, nm, ds);
        card.addEventListener('click', () => {
          ctx.setSave({ ...ctx.getSave(), equipped: t.id });
          render();
        });
        grid.append(card);
      }
      list.append(grid);
    }
    root.querySelector('.d-back').addEventListener('click', ctx.onBack);
  }
  render();
}
