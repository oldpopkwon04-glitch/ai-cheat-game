// 감독관 그림: 세 자세(뒤돌아 판서 / 고개 돌리는 중 / 정면 감시)를 한 SVG에 넣고 CSS로 하나만 보인다.
const SKIN = '#f2c9a0';

const LOOKS = {
  professor: { shirt: '#6b7f99', hair: '#d9d9d9', bald: true, glasses: true },
  fakeTA: { shirt: '#e07a3f', hair: '#2b1d14', bald: false, glasses: false, smirk: true },
};

function person({ shirt, hair, bald, glasses, smirk }) {
  const body = `<path d="M28 150 Q28 96 60 92 Q92 96 92 150Z" fill="${shirt}"/>`;
  const backHead = `
    <circle cx="35" cy="64" r="5" fill="${SKIN}"/><circle cx="85" cy="64" r="5" fill="${SKIN}"/>
    <circle cx="60" cy="62" r="25" fill="${hair}"/>
    ${bald ? `<ellipse cx="60" cy="48" rx="13" ry="9" fill="${SKIN}"/>` : ''}`;
  const frontHair = bald
    ? `<path d="M35 66 Q33 46 42 42 Q40 54 42 66Z" fill="${hair}"/><path d="M85 66 Q87 46 78 42 Q80 54 78 66Z" fill="${hair}"/>`
    : `<path d="M35 60 Q36 34 60 35 Q84 34 85 60 Q74 46 60 47 Q46 46 35 60Z" fill="${hair}"/>`;
  const sideHair = bald
    ? `<path d="M36 70 Q33 50 44 44 Q42 58 44 72Z" fill="${hair}"/>`
    : `<path d="M35 70 Q32 38 62 36 Q74 37 70 46 Q50 46 46 72Z" fill="${hair}"/>`;

  return `
  <g class="pose pose-back">
    ${body}
    <path d="M84 106 L106 54" stroke="${shirt}" stroke-width="13" stroke-linecap="round" class="writing-arm"/>
    <circle cx="106" cy="52" r="6" fill="${SKIN}" class="writing-hand"/>
    <rect x="104" y="40" width="4" height="9" rx="1" fill="#fff" class="writing-hand"/>
    ${backHead}
  </g>
  <g class="pose pose-warning">
    ${body}
    <circle cx="60" cy="62" r="25" fill="${SKIN}"/>
    ${sideHair}
    <circle cx="74" cy="60" r="3.2" fill="#1d1d1f"/>
    <path d="M70 52 L80 55" stroke="#1d1d1f" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M84 62 L91 67 L84 69" fill="${SKIN}" stroke="#c99" stroke-width="1"/>
    ${glasses ? '<circle cx="75" cy="60" r="7" fill="none" stroke="#1d1d1f" stroke-width="2"/>' : ''}
    <path d="M90 40 q4 6 0 10" stroke="#9fd3ff" stroke-width="3" fill="none" stroke-linecap="round"/>
  </g>
  <g class="pose pose-looking">
    ${body}
    <path d="M36 112 L84 112" stroke="${SKIN}" stroke-width="12" stroke-linecap="round"/>
    <path d="M38 118 L82 106" stroke="${shirt}" stroke-width="12" stroke-linecap="round" opacity=".85"/>
    <circle cx="60" cy="62" r="25" fill="${SKIN}"/>
    ${frontHair}
    <circle cx="51" cy="63" r="3.6" fill="#1d1d1f"/><circle cx="69" cy="63" r="3.6" fill="#1d1d1f"/>
    <path d="M43 52 L56 57 M77 52 L64 57" stroke="#1d1d1f" stroke-width="3.2" stroke-linecap="round"/>
    ${glasses ? '<circle cx="51" cy="63" r="7.5" fill="none" stroke="#1d1d1f" stroke-width="2"/><circle cx="69" cy="63" r="7.5" fill="none" stroke="#1d1d1f" stroke-width="2"/><path d="M58.5 63 L61.5 63" stroke="#1d1d1f" stroke-width="2"/>' : ''}
    ${smirk ? '<path d="M52 77 Q62 80 68 73" stroke="#1d1d1f" stroke-width="2.6" fill="none" stroke-linecap="round"/>' : '<path d="M51 78 Q60 72 69 78" stroke="#1d1d1f" stroke-width="2.6" fill="none" stroke-linecap="round"/>'}
  </g>`;
}

function cctv() {
  return `
  <rect x="88" y="20" width="10" height="40" rx="3" fill="#555"/>
  <g class="cam">
    <rect x="30" y="34" width="66" height="34" rx="8" fill="#e8e8e8" stroke="#888" stroke-width="2"/>
    <rect x="18" y="38" width="16" height="26" rx="4" fill="#333"/>
    <circle class="cam-lens" cx="22" cy="51" r="8" fill="#222"/>
    <circle class="cam-led" cx="86" cy="42" r="4" fill="#3ecf6e"/>
  </g>
  <g class="pose pose-looking">
    <circle cx="60" cy="100" r="30" fill="#222" stroke="#888" stroke-width="4"/>
    <circle cx="60" cy="100" r="16" fill="#e5383b" class="cam-eye"/>
    <circle cx="54" cy="94" r="5" fill="#fff" opacity=".8"/>
  </g>`;
}

export function proctorSvg(typeId) {
  const inner = typeId === 'cctv' ? cctv() : person(LOOKS[typeId] || LOOKS.professor);
  return `<svg class="figure-svg" viewBox="0 0 120 150" aria-hidden="true">${inner}</svg>`;
}
