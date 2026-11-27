export function titleFor(final) {
  if (final < 50) return '학사경고';
  if (final < 150) return '재수강 각';
  if (final < 300) return 'AI 조교 의심 대상';
  if (final < 500) return '컨닝 장인';
  return '산림청장감';
}

// extras: { coinsHtml?: string, nickname?: string, showGacha, showBoard, slot?: (div)=>void }
export function showResult(root, result, meta, { onRetry, onGacha, onBoard, extras = {} }) {
  const pct = Math.round(result.aiRate * 100);
  const reason = result.cause === 'detector' ? '🤖 GPT 탐지기 (AI 사용률 ' + pct + '%)' : `${meta.proctorEmoji} ${meta.proctorLabel}에게 현장 적발`;

  root.innerHTML = `
    <div class="result">
      ${result.caught ? `
        <div class="report">
          <h2>부정행위 확인서</h2>
          <dl>
            <dt>성명</dt><dd class="r-name"></dd>
            <dt>과목</dt><dd>수목학 기말고사</dd>
            <dt>적발 사유</dt><dd>${reason}</dd>
            <dt>적발 시 콤보</dt><dd>x${meta.comboAtEnd}</dd>
            <dt>처리</dt><dd>점수 절반 인정 → <b>${result.final}점</b></dd>
          </dl>
          <p class="note">위 학생은 시험 중 AI를 이용한 부정행위가 확인되었음.</p>
          <div class="stamp">F</div>
        </div>` : `
        <div>📝 시험 종료!</div>
        <div class="big">${result.final}<small>점</small></div>
        <div class="title-badge">${titleFor(result.final)}</div>`}
      <div class="stats">
        ${result.caught ? `칭호: <b>${titleFor(result.final)}</b><br>` : ''}
        AI 사용률 ${pct}% · 최고 콤보 x${result.maxCombo}
        <div class="slot"></div>
      </div>
      <div class="actions">
        <button class="btn btn-primary btn-big r-retry">🔁 다시 하기</button>
        <button class="btn share-btn r-share">📣 내 점수 깨봐 (공유)</button>
        <button class="btn r-gacha" ${extras.showGacha ? '' : 'hidden'}>🎰 컨닝 도구 뽑기</button>
        <button class="btn r-board" ${extras.showBoard ? '' : 'hidden'}>🏆 순위표</button>
      </div>
    </div>`;

  const name = root.querySelector('.r-name');
  if (name) name.textContent = extras.nickname || '익명의 산림과학부생';
  root.querySelector('.r-retry').addEventListener('click', onRetry);
  root.querySelector('.r-gacha').addEventListener('click', () => onGacha?.());
  root.querySelector('.r-board').addEventListener('click', () => onBoard?.());
  root.querySelector('.r-share').addEventListener('click', async () => {
    const url = location.href.split('?')[0].split('#')[0];
    const text = `🌳 수목학 기말 ${result.final}점 (${titleFor(result.final)})${result.caught ? ' — 근데 부정행위 걸림 🚨' : ''}
내 점수 깨봐 👉 ${url}`;
    const btn = root.querySelector('.r-share');
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text);
      btn.textContent = '✅ 복사됨! 단톡에 붙여넣기';
    } catch {
      btn.textContent = '공유 취소됨';
    }
  });
  extras.slot?.(root.querySelector('.slot'));
}
