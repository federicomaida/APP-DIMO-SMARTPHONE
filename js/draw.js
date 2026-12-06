// Disegni dell'app: icone a mano, forme delle percussioni, volti naïf, miniature dei disegni, grafici.
// Tutto in SVG con i filtri #marker (pennarello) e #crayon (pastello a cera) definiti in index.html.

export const INST = [
  { key: 'flute', color: 'var(--i-flute)', hex: '#2fa64e' },
  { key: 'violin', color: 'var(--i-violin)', hex: '#f2b705' },
  { key: 'piano', color: 'var(--i-piano)', hex: '#2f6bd6' },
  { key: 'guitar', color: 'var(--i-guitar)', hex: '#e3342c' },
  { key: 'bass', color: 'var(--i-bass)', hex: '#141414' },
];
// ordine mostrato nelle letture (come nel brief): rosso chitarra, giallo violino, verde flauto, blu piano, nero basso
export const INST_ORDER = [3, 1, 0, 2, 4];
export const DRUM_KEYS = ['kick', 'clap', 'hat', 'snare'];

/** numeri casuali ripetibili */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const hash = (s) => { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// ---------------------------------------------------------------- icone (24 x 24, tratto a pennarello)
const P = {
  home: '<path d="M3.5 11.2 12 4l8.6 7.3"/><path d="M5.8 9.6v10.1h12.5V9.4"/><path d="M10 19.6v-5.4h4.1v5.5"/>',
  library: '<path d="M3.4 6.6h6.2l1.6 2h9.4v10.8H3.5z"/><path d="M9.8 16.3v-4.6l4.6-1v4.4"/><circle cx="8.6" cy="16.4" r="1.3"/><circle cx="13.3" cy="15.2" r="1.3"/>',
  report: '<path d="M3.6 3.8v16.4h16.8"/><path d="m6.6 15.6 3.9-4.6 3.3 2.7 5.4-6.6"/><circle cx="19.3" cy="7.1" r="0.6"/>',
  profile: '<circle cx="12" cy="8.2" r="3.9"/><path d="M4.4 20.4c.7-4.1 3.7-6.3 7.6-6.3s6.9 2.1 7.7 6.3"/>',
  settings: '<circle cx="12" cy="12" r="3.1"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9"/><circle cx="12" cy="12" r="6.6"/>',
  camera: '<path d="M3.4 8h3.8l1.7-2.6h6.2L16.8 8h3.8v11H3.4z"/><circle cx="12" cy="13.3" r="3.6"/>',
  play: '<path d="M7.2 4.6v14.8l12-7.4z"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  share: '<path d="M12 15.2V3.6M7.6 8 12 3.6 16.4 8"/><path d="M5 12.4v8.1h14v-8.1"/>',
  trash: '<path d="M4.4 6.6h15.2M9.3 6.4V4h5.4v2.4M6.3 6.8l1 13.6h9.4l1-13.6"/><path d="M10.2 10.4v6.4M13.8 10.4v6.4"/>',
  calendar: '<rect x="3.6" y="5.2" width="16.8" height="15" rx="2"/><path d="M3.6 9.8h16.8M8 3.4v3.4M16 3.4v3.4"/>',
  left: '<path d="M14.8 5.2 8 12l6.8 6.8"/>',
  right: '<path d="M9.2 5.2 16 12l-6.8 6.8"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m4.6 12.6 4.6 4.6 10.2-10.4"/>',
  export: '<path d="M6 3.4h8.4l3.8 3.9V20.6H6z"/><path d="M14.2 3.6v4h4M12.1 10.4v6.6M9.2 14.2l2.9 2.9 2.9-2.9"/>',
  plus: '<path d="M12 4.8v14.4M4.8 12h14.4"/>',
  minus: '<path d="M4.8 12h14.4"/>',
  scan: '<path d="M3.6 8V4.2h3.8M16.6 4.2h3.8V8M20.4 16v3.8h-3.8M7.4 19.8H3.6V16"/><path d="M3.6 12h16.8"/>',
  save: '<path d="M5 3.8h11.2l2.8 2.8v13.6H5z"/><path d="M8.2 3.9v4.6h6.6V3.9M8 20v-5.8h8V20"/>',
  device: '<rect x="3.4" y="6.6" width="17.2" height="11.6" rx="2.4"/><path d="M8 18.2v2.2M16 18.2v2.2M9 3.6h6"/><circle cx="12" cy="12.4" r="2.6"/>',
  chevron: '<path d="M9.4 5.6 15.8 12l-6.4 6.4"/>',
  down: '<path d="M5.6 9.2 12 15.6l6.4-6.4"/>',
  up: '<path d="M5.6 14.8 12 8.4l6.4 6.4"/>',
  smile: '<circle cx="12" cy="12" r="8.6"/><path d="M8.6 14.2c1.8 2.2 5 2.2 6.8 0"/><path d="M9.2 9.6h.01M14.8 9.6h.01" stroke-width="2.6"/>',
  globe: '<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.4 2.4 3.4 5.4 3.4 8.6s-1 6.2-3.4 8.6c-2.4-2.4-3.4-5.4-3.4-8.6S9.6 5.8 12 3.4"/>',
  lock: '<rect x="5" y="10.6" width="14" height="9.6" rx="2"/><path d="M8.2 10.6V8a3.8 3.8 0 0 1 7.6 0v2.6"/>',
  help: '<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.5"/><path d="M12 16.8h.01" stroke-width="2.6"/>',
  info: '<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><path d="M12 7.8h.01" stroke-width="2.6"/>',
  alert: '<circle cx="12" cy="12" r="8.6"/><path d="M12 7.6v5.2"/><path d="M12 16.2h.01" stroke-width="2.6"/>',
  volume: '<path d="M4.4 9.4h3.4l4.4-3.8v12.8l-4.4-3.8H4.4z"/><path d="M15.6 9.2a4 4 0 0 1 0 5.6M18 6.8a7.4 7.4 0 0 1 0 10.4"/>',
  search: '<circle cx="10.6" cy="10.6" r="6.4"/><path d="m15.4 15.4 4.8 4.8"/>',
  download: '<path d="M12 3.8v11.4M7.4 10.8 12 15.4l4.6-4.6"/><path d="M4.6 16.6v3.4h14.8v-3.4"/>',
  edit: '<path d="M4.6 19.4l1-4.2L15.8 5a2 2 0 0 1 2.9 0l.3.3a2 2 0 0 1 0 2.9L8.8 18.4z"/><path d="M13.8 7l3.2 3.2"/>',
  restart: '<path d="M4.6 12a7.4 7.4 0 1 0 2.3-5.4"/><path d="M4.4 3.8v4.4h4.4"/>',
};
export const icon = (name, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[name] || ''}</svg>`;

/** macchia di pastello giallo dietro l'icona attiva della tab bar */
export function blob(seed = 1, color = 'var(--yellow)') {
  const r = rng(seed); const pts = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; pts.push([26 + Math.cos(a) * (23 + r() * 3), 18 + Math.sin(a) * (14 + r() * 3)]); }
  return `<svg class="blob" viewBox="0 0 52 36" aria-hidden="true"><path d="${smooth(pts)}" fill="${color}"/></svg>`;
}

/** curva morbida chiusa che passa per i punti */
function smooth(pts, closed = true) {
  const n = pts.length; let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + (closed ? 'Z' : '');
}

// ---------------------------------------------------------------- forme delle percussioni
export function shapePath(kind, s = 24) {
  const h = s / 2, q = s * 0.38;
  if (kind === 0) return `<circle cx="${h}" cy="${h}" r="${q}"/>`;
  if (kind === 1) return `<path d="M${h} ${h - q}L${h + q} ${h + q * 0.78}H${h - q}Z"/>`;
  if (kind === 2) return `<path d="M${h} ${h - q}L${h + q * 0.82} ${h}L${h} ${h + q}L${h - q * 0.82} ${h}Z"/>`;
  return `<rect x="${h - q * 0.62}" y="${h - q}" width="${q * 1.24}" height="${q * 2}" rx="1.5"/>`;
}
export function shape(kind, { fill = 'none', stroke = 'var(--ink)', sw = 2.4, cls = '' } = {}) {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><g fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round">${shapePath(kind)}</g></svg>`;
}
/** pallino di colore a pastello (strumento) */
export function swatch(hex, on = true) {
  return `<svg class="sw" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="11" fill="${on ? hex : 'none'}" stroke="${on ? '#141414' : '#8a8780'}" stroke-width="2" ${on ? '' : 'stroke-dasharray="3 3"'}/></svg>`;
}

// ---------------------------------------------------------------- volti naïf (come la locandina NoART)
const FACE_COLORS = ['#ffd23a', '#2f6bd6', '#8a55d6', '#2fa64e', '#e3342c', '#f39bc0', '#f08a24'];
const HAIR_COLORS = ['#141414', '#e3342c', '#2fa64e', '#ffd23a', '#2f6bd6', '#8a55d6', '#7a4a22'];
export function face(seed, size = 140, rot = 0) {
  const r = rng(seed);
  const pick = (a) => a[Math.floor(r() * a.length)];
  const skin = pick(FACE_COLORS); let hair = pick(HAIR_COLORS); if (hair === skin) hair = '#141414';
  const pts = []; const n = 11;
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push([70 + Math.cos(a) * (40 + r() * 9), 76 + Math.sin(a) * (50 + r() * 8)]); }
  const ey = 66 + r() * 8, ex = 18 + r() * 6, er = 9 + r() * 5;
  const eye = (x) => `<ellipse cx="${x}" cy="${ey}" rx="${er + 3}" ry="${er}" fill="#fff" stroke="#141414" stroke-width="3"/><circle cx="${x + (r() - .5) * 6}" cy="${ey + 1}" r="${3.5 + r() * 2}" fill="#141414"/>`;
  const mw = 16 + r() * 14, my = 108 + r() * 6;
  const teeth = r() > 0.45;
  const mouth = teeth
    ? `<rect x="${70 - mw}" y="${my - 7}" width="${mw * 2}" height="15" rx="5" fill="#fff" stroke="#141414" stroke-width="3"/><path d="M${70 - mw / 3} ${my - 7}v15M${70} ${my - 7}v15M${70 + mw / 3} ${my - 7}v15" stroke="#141414" stroke-width="2"/>`
    : `<path d="M${70 - mw} ${my - 4} Q70 ${my + 14} ${70 + mw} ${my - 4}" fill="none" stroke="#141414" stroke-width="3.5" stroke-linecap="round"/>`;
  const hairs = [];
  for (let i = 0; i < 9; i++) {
    const x = 34 + i * 9 + r() * 4, y = 30 + Math.abs(i - 4) * 4 + r() * 4;
    hairs.push(`M${x} ${y + 10} q${(r() - .5) * 14} ${-14 - r() * 10} ${(r() - .5) * 10} ${-24 - r() * 8}`);
  }
  return `<svg width="${size}" height="${size * 1.1}" viewBox="0 0 140 154" aria-hidden="true" style="transform:rotate(${rot}deg)">
    <g filter="url(#crayon)"><path d="${smooth(pts)}" fill="${skin}"/>
    <path d="${hairs.join(' ')}" stroke="${hair}" stroke-width="7" stroke-linecap="round" fill="none"/></g>
    <g filter="url(#marker)">
      <path d="M${70 - ex - 14} ${ey - er - 8} l22 ${(r() - .5) * 8} M${70 + ex - 8} ${ey - er - 8 + (r() - .5) * 6} l22 ${(r() - .5) * 8}" stroke="#141414" stroke-width="4" stroke-linecap="round"/>
      ${eye(70 - ex)}${eye(70 + ex)}
      <path d="M70 ${ey + 8} l-5 18 h9" fill="none" stroke="#141414" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      ${mouth}
    </g></svg>`;
}
/** cornice di volti intorno allo schermo, come la locandina NoART */
export function facesFrame(seed = 1, n = 7, custom = null) {
  const spots = custom || [[-44, -40, -12], [124, -70, 8], [282, -36, -6], [-104, 520, 10], [330, 560, -12]];
  return `<div class="faces-frame">${spots.slice(0, n).map(([x, y, rot], i) => `<div style="position:absolute;left:${x}px;top:${y}px">${face(seed * 31 + i, 150, rot)}</div>`).join('')}</div>`;
}
// ---------------------------------------------------------------- schizzi decorativi (disegni originali da bambino)
// Pochi, piccoli, solo vicino ai titoli: decorano senza coprire i contenuti. Sempre aria-hidden.
const DOODLES = {
  sun: () => `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
      ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<path d="M${(40 + Math.cos(a) * 21).toFixed(1)} ${(40 + Math.sin(a) * 21).toFixed(1)} L${(40 + Math.cos(a + 0.08) * 34).toFixed(1)} ${(40 + Math.sin(a + 0.08) * 34).toFixed(1)}" stroke="#2f6bd6" stroke-width="5"/>`; }).join('')}
      <circle cx="40" cy="40" r="17" fill="#ffc928"/>
      <path d="M33 37h.1M47 37h.1" stroke="#e3342c" stroke-width="4"/><path d="M32 45q8 7 16 0" stroke="#e3342c" stroke-width="3"/></g>`,
  star: () => `<path d="M40 8 L48 30 L72 31 L53 45 L60 69 L40 55 L20 69 L27 45 L8 31 L32 30 Z" fill="#ffc928" stroke="#2f6bd6" stroke-width="3" stroke-linejoin="round"/>
      <path d="M34 40h.1M46 40h.1" stroke="#141414" stroke-width="4" stroke-linecap="round"/><path d="M35 47q5 4 10 0" fill="none" stroke="#141414" stroke-width="2.5" stroke-linecap="round"/>`,
  smiley: () => `<circle cx="40" cy="40" r="30" fill="#ffd23a"/><path d="M30 34v6M50 34v6" stroke="#141414" stroke-width="4.5" stroke-linecap="round"/><path d="M24 46q16 18 32 0" fill="none" stroke="#141414" stroke-width="4" stroke-linecap="round"/>`,
  notes: () => `<g fill="none" stroke="#e3342c" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M28 58V20l30-8v38"/><path d="M28 24l30-8"/></g>
      <ellipse cx="22" cy="58" rx="8" ry="6" fill="#e3342c" transform="rotate(-20 22 58)"/><ellipse cx="52" cy="50" rx="8" ry="6" fill="#e3342c" transform="rotate(-20 52 50)"/>`,
  flower: () => `${Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * Math.PI * 2; return `<ellipse cx="${(40 + Math.cos(a) * 17).toFixed(1)}" cy="${(36 + Math.sin(a) * 17).toFixed(1)}" rx="10" ry="7" fill="#f39bc0" transform="rotate(${(a * 180) / Math.PI} ${(40 + Math.cos(a) * 17).toFixed(1)} ${(36 + Math.sin(a) * 17).toFixed(1)})"/>`; }).join('')}
      <circle cx="40" cy="36" r="9" fill="#ffc928"/><path d="M40 52 Q38 64 42 76" fill="none" stroke="#2fa64e" stroke-width="4" stroke-linecap="round"/>`,
  heart: () => `<path d="M40 68 C14 50 10 30 22 20 C30 13 38 18 40 26 C42 18 50 13 58 20 C70 30 66 50 40 68 Z" fill="#e3342c"/>`,
  squiggle: () => `<path d="M6 44 C14 26 22 58 30 40 S46 24 52 42 S66 56 74 36" fill="none" stroke="#2fa64e" stroke-width="5" stroke-linecap="round"/>`,
  buddy: () => `<path d="M22 70 C18 46 20 26 30 20 C38 15 46 22 46 34 C52 30 60 36 58 46 C56 58 50 66 52 72" fill="#f08a24"/>
      <path d="M30 32h.1M40 32h.1" stroke="#141414" stroke-width="4" stroke-linecap="round"/><path d="M30 40q5 5 10 0" fill="none" stroke="#141414" stroke-width="2.5" stroke-linecap="round"/>`,
};
/** uno schizzo piccolo e un po' storto; cls per posizionarlo */
export function doodle(name, size = 56, rot = 0, cls = '') {
  return `<svg class="doodle ${cls}" width="${size}" height="${size}" viewBox="0 0 80 80" aria-hidden="true" focusable="false" style="transform:rotate(${rot}deg)"><g filter="url(#crayon)">${DOODLES[name]()}</g></svg>`;
}

/** illustrazione per gli stati vuoti */
export function emptyArt(seed = 3) {
  return `<div class="row" style="justify-content:center;gap:0">${face(seed, 96, -8)}${face(seed + 1, 96, 6)}${face(seed + 2, 96, -4)}</div>`;
}

// ---------------------------------------------------------------- miniatura del disegno (dalle note lette)
export function drawingSVG(m, cls = 'drawing') {
  const r = rng(hash(m.id));
  const cols = m.cols; // [[inst, y*100], ...] per colonna
  const strokes = [];
  for (let inst = 0; inst < 5; inst++) {
    let path = '', prev = null;
    for (let c = 0; c < cols.length; c++) {
      const ns = cols[c].filter((n) => n[0] === inst);
      if (!ns.length) { prev = null; continue; }
      const y = ns[0][1];
      const x = 6 + ((c + 0.5) / 64) * 285, yy = 6 + (1 - y / 100) * 198;
      if (prev && Math.abs(prev[1] - yy) < 30) path += ` L${x.toFixed(1)} ${yy.toFixed(1)}`;
      else path += ` M${x.toFixed(1)} ${yy.toFixed(1)} l0.1 0`;
      prev = [x, yy];
    }
    if (path) strokes.push(`<path d="${path}" stroke="${INST[inst].hex}" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  const shapes = [];
  (m.grid || []).forEach((row, k) => row.forEach((on, s) => {
    if (!on) return;
    const x = 6 + ((s + 0.5) / 8) * 285 - 10, y = 20 + r() * 150;
    shapes.push(`<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(0.9)" fill="#141414">${shapePath(k, 24)}</g>`);
  }));
  return `<svg class="${cls}" viewBox="0 0 297 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="297" height="210" fill="#fff"/><g filter="url(#crayon)">${strokes.join('')}${shapes.join('')}</g></svg>`;
}
export const thumbHTML = (m) => (m.thumb ? `<img src="${m.thumb}" alt="">` : drawingSVG(m));

// ---------------------------------------------------------------- grafici disegnati a mano
// Come un bambino che colora: il riempimento è fatto di tratti di pastello a zig-zag che a volte escono un po' dal bordo,
// senza contorni neri. Nessuna linea è dritta.
const esc = (x) => String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = (n) => n.toFixed(1);
/** tratti a zig-zag che riempiono un rettangolo; vertical=true: i tratti vanno su e giù (barre orizzontali) */
function scribble(x, y, w, h, color, r, vertical = false, pass = 0) {
  const step = vertical ? 4.4 : 4, d = [];
  if (!vertical) {
    let yy = y + h - 2 - pass * step * 0.5, left = pass === 0;
    d.push(`M${f1(x + 1 + r() * 2)} ${f1(yy)}`);
    while (yy > y + 1) {
      const xe = left ? x + w - 1 + (r() - 0.3) * 3 : x + 1 + (r() - 0.7) * 3;
      yy -= step * (0.75 + r() * 0.5);
      d.push(`Q${f1((x + xe) / 2 + (r() - 0.5) * 6)} ${f1(yy + step * 0.6)} ${f1(xe)} ${f1(Math.max(y + 1, yy))}`);
      left = !left;
    }
  } else {
    let xx = x + 2 + pass * step * 0.5, up = pass === 0;
    d.push(`M${f1(xx)} ${f1(y + h - 1 - r() * 2)}`);
    while (xx < x + w - 1) {
      const ye = up ? y + 1 + (r() - 0.7) * 3 : y + h - 1 + (r() - 0.3) * 3;
      xx += step * (0.75 + r() * 0.5);
      d.push(`Q${f1(Math.min(x + w - 1, xx) - step * 0.6)} ${f1((y + ye) / 2 + (r() - 0.5) * 6)} ${f1(Math.min(x + w - 1, xx))} ${f1(ye)}`);
      up = !up;
    }
  }
  const path = `<path d="${d.join(' ')}" fill="none" stroke="${color}" stroke-width="${pass ? 4 : 5.2}" ${pass ? 'opacity="0.85"' : ''} stroke-linecap="round" stroke-linejoin="round" filter="url(#grain)"/>`;
  return pass ? path : path + scribble(x, y, w, h, color, r, vertical, 1); // seconda passata sfalsata: copre i vuoti come un bambino che ripassa
}
/** contorno a pennarello: rettangolo storto ripassato due volte */
function roughBox(x, y, w, h, r) {
  const p = () => `M${f1(x + (r() - .5) * 2)} ${f1(y + h + (r() - .5) * 2)} L${f1(x + (r() - .5) * 2.4)} ${f1(y + (r() - .5) * 2.4)} L${f1(x + w + (r() - .5) * 2.4)} ${f1(y + (r() - .5) * 2.4)} L${f1(x + w + (r() - .5) * 2)} ${f1(y + h + (r() - .5) * 2)} Z`;
  return `<path d="${p()}" fill="none" stroke="#141414" stroke-width="2.2" stroke-linejoin="round" filter="url(#marker)"/><path d="${p()}" fill="none" stroke="#141414" stroke-width="1" opacity="0.6" stroke-linejoin="round"/>`;
}
/** riga di base tremolante */
function roughLine(x1, y1, x2, r) {
  const n = 6, pts = [];
  for (let i = 0; i <= n; i++) pts.push(`${f1(x1 + ((x2 - x1) * i) / n)} ${f1(y1 + (r() - 0.5) * 2.2)}`);
  return `<path d="M${pts.join(' L')}" fill="none" stroke="#141414" stroke-width="2.4" stroke-linecap="round" filter="url(#marker)"/>`;
}
/** cerchio fatto a mano: un giro che non si chiude perfettamente */
function roughDot(cx, cy, rad, fill, r) {
  const pts = [];
  for (let i = 0; i <= 9; i++) { const a = (i / 9) * Math.PI * 2.15 + r(); const k = rad * (0.9 + r() * 0.2); pts.push(`${f1(cx + Math.cos(a) * k)} ${f1(cy + Math.sin(a) * k)}`); }
  return `<path d="M${pts.join(' L')}Z" fill="${fill}" stroke="${fill}" stroke-width="2" stroke-linejoin="round" filter="url(#grain)"/>`;
}

export function barChart(labels, values, { color = '#ffc928', h = 200, label = '' } = {}) {
  const W = 326, top = 28, bottom = 32, max = Math.max(1, ...values), r = rng(hash(labels.join() + values.join()));
  const bw = W / labels.length;
  const bars = values.map((v, i) => {
    const bh = ((h - top - bottom) * v) / max, x = i * bw + bw * 0.18, w = bw * 0.64, y = h - bottom - bh;
    return `${v ? scribble(x, y, w, bh, color, r) : ''}
      <text class="val" x="${x + w / 2}" y="${y - 9}" text-anchor="middle">${v}</text>
      <text x="${x + w / 2}" y="${h - 8}" text-anchor="middle">${esc(labels[i])}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}: ${labels.map((l, i) => `${l} ${values[i]}`).join(', ')}">${roughLine(0, h - bottom, W, r)}${bars}</svg>`;
}
export function lineChart(labels, values, { h = 200, max = 9, label = '' } = {}) {
  const W = 326, top = 30, bottom = 32, left = 18, r = rng(hash(labels.join() + values.join() + 'l'));
  const step = labels.length > 1 ? (W - left * 2) / (labels.length - 1) : 0;
  const pts = values.map((v, i) => [left + i * step, h - bottom - ((h - top - bottom) * v) / max]);
  const stroke = (w, op, jit) => `<path d="M${pts.map((p) => `${f1(p[0] + (r() - .5) * jit)} ${f1(p[1] + (r() - .5) * jit)}`).join(' L')}" fill="none" stroke="#2f6bd6" stroke-width="${w}" opacity="${op}" stroke-linecap="round" stroke-linejoin="round" filter="url(#grain)"/>`;
  const line = pts.length > 1 ? stroke(6, 1, 1.5) + stroke(3.5, 0.7, 3) : '';
  const dots = pts.map((p, i) => `${roughDot(p[0], p[1], 7.5, '#ffc928', r)}<text class="val" x="${p[0]}" y="${p[1] - 13}" text-anchor="middle">${values[i]}</text><text x="${p[0]}" y="${h - 8}" text-anchor="middle">${esc(labels[i])}</text>`).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}: ${labels.map((l, i) => `${l} ${values[i]}`).join(', ')}">${roughLine(0, h - bottom, W, r)}${line}${dots}</svg>`;
}
export function hBarChart(rows, { label = '' } = {}) {
  const W = 326, rowH = 46, h = rows.length * rowH, labelW = 84, max = Math.max(1, ...rows.map((x) => x.value)), r = rng(hash(rows.map((x) => x.value).join()));
  const body = rows.map((row, i) => {
    const y = i * rowH, bw = ((W - labelW - 36) * row.value) / max;
    return `<text x="0" y="${y + 27}" style="font-size:14px;fill:#141414;font-weight:700">${esc(row.label)}</text>
      ${row.value ? scribble(labelW, y + 8, bw, 28, row.color, r, true) : ''}
      <text class="val" x="${labelW + bw + 10}" y="${y + 28}">${row.value}</text>`;
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${h}" role="img" aria-label="${esc(label)}: ${rows.map((x) => `${x.label} ${x.value}`).join(', ')}">${body}</svg>`;
}


// ---------------------------------------------------------------- avatar a matita: tratti ripassati, pastello nero su foglio
function catmull(pts, closed = false) {
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [p0, p1, p2, p3] = [p[i - 1], p[i], p[i + 1], p[i + 2]];
    d += `C${(p1[0] + (p2[0] - p0[0]) / 6).toFixed(1)} ${(p1[1] + (p2[1] - p0[1]) / 6).toFixed(1)} ${(p2[0] - (p3[0] - p1[0]) / 6).toFixed(1)} ${(p2[1] - (p3[1] - p1[1]) / 6).toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}
function sketchRing(r, cx, cy, rad, passes, wob) {
  let d = '';
  for (let k = 0; k < passes; k++) {
    const a0 = r() * Math.PI * 2, sweep = Math.PI * 2 + 0.25 + r() * 0.35, n = 26, ph = r() * 6, amp = rad * wob * (0.6 + r() * 0.8), off = (r() - 0.5) * rad * 0.07;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const a = a0 + (sweep * i) / n, rr = rad + off + Math.sin(a * 2 + ph) * amp + (r() - 0.5) * amp * 0.6;
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
    d += catmull(pts);
  }
  return d;
}
function sketchLine(r, base, passes, j) {
  let d = '';
  for (let k = 0; k < passes; k++) d += catmull(base.map(([x, y]) => [x + (r() - 0.5) * j, y + (r() - 0.5) * j]));
  return d;
}
/** Icona persona disegnata a mano. sw = spessore del tratto in unità su 100. */
export function personSketch(seed = 7, sw = 3.4) {
  const r = rng(seed);
  const outer = sketchRing(r, 50, 50, 43, 5, 0.03);
  const head = sketchRing(r, 50, 37, 14.5, 3, 0.05);
  const body = sketchLine(r, [[21, 72], [27, 63], [36, 58.5], [50, 57.5], [64, 58.5], [73, 63], [79, 72]], 4, 3.2);
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" fill="#fff"/>
    <g class="person-fill" fill="none"><circle cx="50" cy="37" r="14.5"/><path d="M21 72 C27 62 38 58 50 58 C62 58 73 62 79 72 A36.4 36.4 0 0 1 21 72 Z"/></g>
    <g filter="url(#pencil)" fill="none" stroke="#111" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="0.9">
    <path class="ring" d="${outer}"/><path d="${head}"/><path d="${body}"/></g></svg>`;
}

// ---------------------------------------------------------------- icone a pastello (tab bar e impostazioni)
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
function gearPts() {
  const pts = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 - Math.PI / 2, w = 0.27, v = 0.26;
    for (const [da, rr] of [[-w - v, 14.5], [-w, 15], [-w * 0.9, 20.5], [w * 0.9, 20.5], [w, 15]]) pts.push([24 + Math.cos(a + da) * rr, 24 + Math.sin(a + da) * rr]);
  }
  pts.push(pts[0]);
  return pts;
}
// rettangolo con angoli arrotondati, come punti per il tratto a pastello
function roundRect(x0, y0, x1, y1, rad) {
  const pts = [], arc = (cx, cy, a0) => { for (let k = 0; k <= 4; k++) { const a = a0 + (k * Math.PI) / 8; pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); } };
  arc(x1 - rad, y0 + rad, -Math.PI / 2); arc(x1 - rad, y1 - rad, 0); arc(x0 + rad, y1 - rad, Math.PI / 2); arc(x0 + rad, y0 + rad, Math.PI);
  pts.push(pts[0]); return pts;
}
// angolo del mirino: da (ax,ay) curva fino a (bx,by) passando per l'angolo (cx,cy)
function corner(ax, ay, cx, cy, bx, by) {
  const pts = [];
  for (let k = 0; k <= 6; k++) { const t = k / 6, u = 1 - t; pts.push([u * u * ax + 2 * u * t * cx + t * t * bx, u * u * ay + 2 * u * t * cy + t * t * by]); }
  return pts;
}
const SKETCH = {
  scan: () => [roundRect(4, 4, 44, 44, 7), corner(12, 19, 12, 12, 19, 12), corner(29, 12, 36, 12, 36, 19), corner(12, 29, 12, 36, 19, 36), corner(29, 36, 36, 36, 36, 29), [[14, 24], [34, 24]]],
  home: () => [[[6, 23], [24, 7.5], [42, 23]], [[11, 19.5], [11, 41], [37, 41], [37, 19.5]], [[20, 41], [20, 30], [28, 30], [28, 41]]],
  library: () => [[[5.5, 12], [17, 12], [21, 16], [42.5, 16], [42.5, 39], [5.5, 39], [5.5, 12]], [[9, 20.5], [39, 20.5]],
    [[28.5, 33.5], [28.5, 23.5], [34.5, 26.5]], 'ring:25:33.8:3.6'],
  report: () => [[[5, 42], [43, 42]], rect(9, 32, 15, 42), rect(20, 27, 26, 42), rect(31, 21, 37, 42), [[7, 25], [16, 17.5], [20.5, 21], [36, 8]], [[29.5, 8.2], [36.5, 7.5], [35.8, 14.5]]],
  settings: () => [gearPts(), 'ring:24:24:6.2'],
};
export function sketchIcon(name, { seed = 3, sw = 3.4, passes = 2, cls = '' } = {}) {
  const r = rng(seed + name.length * 17);
  let d = '';
  for (const part of SKETCH[name]()) {
    if (typeof part === 'string') { const [, x, y, rad] = part.split(':').map(Number); d += sketchRing(r, x, y, rad, passes, 0.06); continue; }
    for (let k = 0; k < passes; k++) d += part.map(([x, y], i) => `${i ? 'L' : 'M'}${(x + (r() - 0.5) * 1.3).toFixed(1)} ${(y + (r() - 0.5) * 1.3).toFixed(1)}`).join('');
  }
  return `<svg class="si ${cls}" viewBox="0 0 48 48" aria-hidden="true"><g filter="url(#pencil)" fill="none" stroke="#111" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></g></svg>`;
}

// ---------------------------------------------------------------- icona scan "colorata" a pastello nero: tratti pieni, morbidi, senza contorno
let _pid = 0;
export function scanPastel(cls = '') {
  const id = 'sp' + (++_pid);
  // forme morbide: quadrato arrotondato, quattro angoli curvi del mirino, linea centrale
  const shapes = `<rect x="5.5" y="5.5" width="37" height="37" rx="9" ry="9"/>
    <path d="M13 19 Q13 13 19 13"/><path d="M29 13 Q35 13 35 19"/>
    <path d="M13 29 Q13 35 19 35"/><path d="M29 35 Q35 35 35 29"/>
    <path d="M17 24 H31"/>`;
  // tratteggio fitto e leggermente irregolare, come il pastello passato più volte
  let hatch = '';
  const r = rng(91);
  for (let i = -48; i < 96; i += 1.1) hatch += `M${(i + (r() - 0.5) * 0.6).toFixed(2)} 50 L${(i + 26 + (r() - 0.5) * 0.8).toFixed(2)} -2 `;
  return `<svg class="si ${cls}" viewBox="0 0 48 48" aria-hidden="true">
    <defs><mask id="${id}"><g fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" filter="url(#soft-edge)">${shapes}</g></mask></defs>
    <g mask="url(#${id})" filter="url(#pastel-fill)">
      <rect width="48" height="48" fill="#2a2a2a" opacity="0.78"/>
      <path d="${hatch}" stroke="#0e0e0e" stroke-width="0.55" opacity="0.9"/>
    </g></svg>`;
}
