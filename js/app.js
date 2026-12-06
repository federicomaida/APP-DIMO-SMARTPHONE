// DIMO companion app — schermate e interazioni.
// Principi applicati (Human Digital Interaction): euristiche di Nielsen, CTA primaria/secondaria/terziaria,
// tab bar solo per navigare, barra in alto con "Indietro" a sinistra, menu a tendina per i filtri,
// filtri attivi come tag rimovibili, messaggi d'errore accanto al campo, colore mai come unico segnale.
import { analyze, STEPS } from './dimo-core.js';
import { t, setLang, getLang } from './i18n.js';
import { db, persist, uid, MOODS, putRec, getRec, delRec, childById, groupById, melodiesOf, whoLabel } from './store.js';
import { scanPastel, sketchIcon, personSketch, hash, icon, shape, swatch, facesFrame, emptyArt, doodle, thumbHTML, barChart, lineChart, hBarChart, INST, INST_ORDER } from './draw.js';
import * as audio from './audio.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const moodName = (m) => t('mood' + m[0].toUpperCase() + m.slice(1));
const fmtDate = (iso) => { const d = new Date(iso); return `${d.getDate()} ${t('months')[d.getMonth()]} ${d.getFullYear()}`; };
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const initial = (name) => (name.replace(/^(Ms\.|Mr\.|Mrs\.|Prof\.)\s*/i, '')[0] || '?').toUpperCase();

const S = {
  tab: 'home',            // pagine della tab bar: library · home · report
  profile: false,         // Profilo e impostazioni (dall'icona in alto a destra)
  sub: null,              // sottopagina del Profilo: {type:'account'|'child'|'group', id, draft}
  onb: { step: 0, checked: false, tried: false, how: 0 },
  replay: false,          // intro rivista da Profilo (help: true = solo l'ultima pagina)
  home: { phase: 'idle', reading: null, params: { bpm: 100, scale: 'pentatonic', transpose: 0 }, rec: null, recording: false, savedId: null },
  lib: { when: 'any', day: null, mood: null },
  openDD: null,
  rep: { view: 'children', childId: null, groupId: null },
  helpOpen: false,
  playPos: -1,
  focus: null,
};
setLang(db.settings.lang);

// ================================================================ render
function render() {
  if (!db.onboarded || !db.settings.consent || S.replay) { $app.innerHTML = onboarding(); afterRender(); return; }
  let body;
  if (S.sub) body = { account: accountForm, child: childForm, group: groupForm }[S.sub.type]();
  else if (S.profile) body = profile();
  else body = { home, library, report }[S.tab]();
  const page = S.sub ? 'sub' : S.profile ? 'profile' : S.tab === 'home' && S.home.phase === 'result' ? 'result' : S.tab;
  const mainHTML = `<main class="screen${page === 'home' ? ' fit' : ''}" id="main" data-page="${page}">${body}</main>`;
  const active = S.profile || S.sub ? null : S.tab;
  const oldMain = $app.querySelector('#main'), nav = $app.querySelector('.tabbar');
  // la barra in basso resta la stessa: così la pillola bianca può scorrere da una voce all'altra
  if (oldMain && nav) { oldMain.outerHTML = mainHTML; updateTabbar(active, false); }
  else { $app.innerHTML = mainHTML + tabbar(); updateTabbar(active, true); }
  // passaggio fluido tra le pagine della barra: la nuova pagina entra dal lato della voce scelta
  const order = ['home', 'library', 'report'];
  if (active && lastTab && active !== lastTab && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const dir = Math.sign(order.indexOf(active) - order.indexOf(lastTab));
    $app.querySelector('#main').animate([{ opacity: 0, transform: `translateX(${dir * 28}px)` }, { opacity: 1, transform: 'none' }],
      { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' });
  }
  lastTab = active;
  afterRender();
}
let lastTab = null;
const TAB_GROW = 1.7;
/** sposta la pillola bianca sotto la voce attiva (con animazione, se non è la prima volta) */
function updateTabbar(active, instant) {
  const nav = $app.querySelector('.tabbar'); if (!nav) return;
  const tabs = [...nav.querySelectorAll('.tab')], pill = nav.querySelector('.tab-pill');
  tabs.forEach((b) => { if (b.dataset.k === active) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
  const i = tabs.findIndex((b) => b.dataset.k === active);
  if (i < 0) { pill.style.opacity = '0'; return; }
  // larghezze finali calcolate in anticipo (le voci cambiano larghezza con un'animazione)
  const pad = 8, gap = 8, inner = nav.clientWidth - pad * 2 - gap * (tabs.length - 1), unit = inner / (tabs.length - 1 + TAB_GROW);
  const w = (k) => (k === i ? unit * TAB_GROW : unit);
  let left = pad; for (let k = 0; k < i; k++) left += w(k) + gap;
  if (instant) pill.style.transition = 'none';
  Object.assign(pill.style, { opacity: '1', width: `${w(i)}px`, transform: `translateX(${left}px)` });
  if (instant) { pill.getBoundingClientRect(); pill.style.transition = ''; }
}
function afterRender() {
  updatePlayUI();
  setupScrollers();
  if (S.focus) { document.querySelector(S.focus)?.focus(); S.focus = null; }
}
/** righe che scorrono in orizzontale: frecce a destra e sinistra solo se c'è altro da vedere, rotella del mouse in orizzontale */
let repScroll = 0;
function setupScrollers() {
  document.querySelectorAll('.hscroll').forEach((wrap) => {
    const tr = wrap.querySelector('.hs-track');
    const upd = () => {
      wrap.classList.toggle('can-left', tr.scrollLeft > 4);
      wrap.classList.toggle('can-right', tr.scrollLeft + tr.clientWidth < tr.scrollWidth - 4);
      repScroll = tr.scrollLeft;
    };
    tr.scrollLeft = repScroll;
    tr.addEventListener('scroll', upd, { passive: true });
    tr.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { tr.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    upd();
  });
}
function go(fn) { fn(); render(); window.scrollTo(0, 0); }

/** Schizzi grandi ai bordi che escono in parte dallo schermo (come i volti della locandina NoART).
 *  Stanno sempre sullo sfondo: card, grafici, liste e testi li coprono, si vedono solo nei margini e negli spazi vuoti. [schizzo, lato, distanza dall'alto, dimensione, rotazione] */
const EDGE = {
  home: [['notes', 'r', 150, 130, 14], ['sun', 'l', 600, 130, -10], ['buddy', 'r', 630, 130, 8]],
  result: [['squiggle', 'r', 300, 130, -14], ['star', 'l', 820, 126, 16], ['flower', 'r', 1350, 130, 10], ['smiley', 'l', 1900, 122, -8]],
  library: [['star', 'l', 330, 120, 12], ['notes', 'l', 980, 116, -12], ['sun', 'l', 1600, 124, 6], ['heart', 'l', 2200, 110, -10]],
  report: [['flower', 'l', 280, 126, -8], ['star', 'r', 900, 122, 18], ['squiggle', 'l', 1500, 130, 12], ['smiley', 'r', 2100, 122, -6]],
  profile: [['notes', 'r', 150, 116, 10], ['buddy', 'l', 700, 122, -6], ['star', 'r', 1000, 116, -14]],
  sub: [['squiggle', 'r', 520, 130, 8], ['heart', 'l', 760, 112, -12]],
};
function edgeDoodles(page) {
  const list = EDGE[page] || [];
  return `<div class="edge-doodles" aria-hidden="true">${list.map(([n, side, top, size, rot]) =>
    `<div style="position:absolute;top:${top}px;${side === 'l' ? 'left' : 'right'}:${-Math.round(size * 0.5)}px">${doodle(n, size, rot)}</div>`).join('')}</div>`;
}

/** Intestazione di ogni pagina: logo DIMO piccolo e fermo in alto a sinistra (porta alla Home di scansione),
 *  sotto il titolo della pagina allineato all'icona del profilo. */
function header(title, back = null, deco = '') {
  return `<header class="appbar"><span class="appbar-side" aria-hidden="true"></span>
      <button class="logo-btn" data-a="go-home" aria-label="${t('goHome')}"><img class="logo-sm" src="assets/dimo-logo.png" alt=""></button>
      <button class="avatar-btn" data-a="open-profile" aria-label="${t('profileBtn')}" ${S.profile && !S.sub ? 'aria-current="page"' : ''}><span class="kid-av av-top">${PROFILE_ICON}</span></button></header>
    <div class="page-head">${back ? `<button class="icon-btn back" data-a="${back}" aria-label="${t('back')}">${icon('left')}</button>` : ''}
      <h1 class="title">${title}</h1>${deco}</div>`;
}
function tabbar() {
  const tabs = [['home', 'home', 'tabHome'], ['library', 'library', 'tabLibrary'], ['report', 'report', 'tabReport']];
  return `<nav class="tabbar" aria-label="Main"><span class="tab-pill" aria-hidden="true"></span>${tabs.map(([k, ic, lb]) => `
    <button class="tab" data-a="tab" data-k="${k}" aria-label="${t(lb)}">
      <span class="ico">${sketchIcon(ic)}</span><span class="lbl">${t(lb)}</span></button>`).join('')}</nav>`;
}

// ================================================================ onboarding (3 passi, tutti con i volti naïf)
// cornici di volti diverse per ogni pagina, solo ai bordi per non disturbare i contenuti
const FACES = {
  0: [[-44, -40, -12], [124, -70, 8], [282, -36, -6], [-104, 520, 10], [330, 560, -12]],
  1: [[250, -64, 10], [338, 120, -14], [-96, 600, 8], [340, 640, -6]],
  2: [[300, -58, -10], [-92, -70, 12], [-110, 690, -6], [350, 700, 10]],
};
function onboarding() {
  const lock = db.onboarded && !db.settings.consent && !S.replay; // consenso tolto: si riparte da qui
  const step = lock ? 1 : S.onb.step;
  const dots = `<div class="dots" role="img" aria-label="${t('stepOf', step + 1, 3)}">${[0, 1, 2].map((i) => `<span class="${i === step ? 'on' : ''}"></span>`).join('')}</div>`;
  const back = step > 0 && !lock ? `<button class="icon-btn" data-a="onb-back" aria-label="${t('back')}">${icon('left')}</button>` : '';
  const frame = (seed) => facesFrame(seed, FACES[step].length, FACES[step]);
  if (step === 0) {
    return `<section class="onb">${frame(3)}
      <div class="center claim stack-24">
        <img class="logo" src="assets/dimo-logo.png" alt="DIMO">
        <h1 class="title xl">${t('claim')}</h1>
        <p class="lead">${t('welcomeSub')}</p>
      </div>
      <div class="onb-foot">${dots}<button class="btn primary" data-a="onb-next">${t('start')}</button></div>
    </section>`;
  }
  if (step === 1) {
    const ok = S.onb.checked;
    return `<section class="onb">${frame(17)}<div class="onb-top"><span class="onb-back">${back}</span><img class="onb-logo" src="assets/dimo-logo.png" alt="DIMO"><span class="onb-back"></span></div>
      <div class="center stack-24">
        <h1 class="title">${t('consentTitle')}</h1>
        <p class="lead">${t('consentText')}</p>
        <button class="check" role="checkbox" aria-checked="${ok}" data-a="consent-check" aria-describedby="consent-err">
          <span class="box">${icon('check')}</span><span class="p">${t('consentCheck')}</span>
        </button>
        <p class="small row" style="margin-top:32px">${icon('lock')}${t('consentNote')}</p>
      </div>
      <div class="onb-foot">${dots}
      <p class="err" id="consent-err" role="alert">${!ok && S.onb.tried ? icon('alert') + t('consentNeeded') : ''}</p>
      <button class="btn primary" data-a="consent-ok" aria-disabled="${!ok}" ${ok ? '' : 'style="opacity:.4"'}>${t('next')}</button></div>
    </section>`;
  }
  // pagina 3: i 4 punti uno alla volta, quello attivo è più grande
  const h = S.onb.how, last = h === 3;
  const items = t('how').map(([b, d], i) => `<li class="how-item ${i === h ? 'now' : i < h ? 'done' : 'next'}" ${i === h ? 'aria-current="step"' : ''}>
      <button class="how-btn" data-a="how-go" data-k="${i}" ${i > h ? 'disabled' : ''} aria-label="${i + 1}. ${b}">
        <span class="n" aria-hidden="true">${i < h ? icon('check') : i + 1}</span>
        <span class="grow"><b>${b}</b>${i === h ? `<span class="d">${d}</span>` : ''}</span></button></li>`).join('');
  return `<section class="onb">${frame(29)}<div class="onb-top"><span class="onb-back">${back}</span><img class="onb-logo" src="assets/dimo-logo.png" alt="DIMO"><span class="onb-back"></span></div>
    <div class="center stack-24">
      <h1 class="title">${t('howTitle')}</h1>
      <ol class="how-steps" aria-label="${t('stepOf', h + 1, 4)}">${items}</ol>
    </div>
    <div class="onb-foot">${dots}
    <button class="btn primary" data-a="${last ? 'onb-finish' : 'how-next'}">${last ? t('letsGo') : t('goStep', h + 2)}</button></div>
  </section>`;
}

// ================================================================ HOME
function home() {
  const H = S.home;
  if (H.phase === 'result') return homeResult();
  const scanning = H.phase === 'scanning';
  const box = scanning
    ? `<div class="frame" aria-busy="true">${H.preview ? `<img class="drawing" src="${H.preview}" alt="">` : ''}<div class="scanline"></div>
        <div class="progress-msg" role="status"><span class="spinner" aria-hidden="true"></span>${t('scanning')}</div></div>`
    : `<div class="frame"><div class="waiting">${scanPastel()}<p class="h2">${t('waiting')}</p><p class="small">${t('waitingSub')}</p></div></div>`;
  return `${header(t('homeTitle'))}
    <div class="stack home-stack">
      ${box}
      <div class="actions">
        <button class="btn primary" data-a="scan-device" ${scanning ? 'disabled' : ''}>${icon('scan')}${t('scanDevice')}</button>
        <button class="btn" data-a="scan-phone" ${scanning ? 'disabled' : ''}>${icon('camera')}${t('usePhone')}</button>
      </div>
      <div class="row"><button class="link" data-a="help-intro">${icon('help')}${t('howLink')}</button></div>
      <input type="file" id="cam" accept="image/*" capture="environment" hidden>
    </div>`;
}

function homeResult() {
  const H = S.home, R = H.reading, p = H.params;
  const playing = audio.isPlaying('home');
  const notes = R.cols.reduce((n, c) => n + c.length, 0);
  const pct = ((p.bpm - 60) / 100) * 100;
  const off = H.off || { inst: [], drum: [] };
  const toggle = (kind, k, sym, name, foundIt) => {
    const on = !off[kind].includes(k);
    return `<button class="read-item toggle mini ${on ? '' : 'off'}" data-a="mute" data-kind="${kind}" data-k="${k}" aria-pressed="${on}" aria-label="${name}${foundIt ? '' : ' · ' + t('notInDrawing')}">${sym}
      <b>${name}</b><span class="switch" aria-hidden="true"><span></span></span></button>`;
  };
  const colorItems = INST_ORDER.map((i) => toggle('inst', i, swatch(INST[i].hex, true), t('inst')[i], R.colors[i])).join('');
  const shapeItems = [0, 1, 2, 3].map((k) => toggle('drum', k, shape(k, { cls: 'sw', fill: 'var(--ink)', stroke: 'var(--ink)', sw: 2 }), t('drums')[k], R.shapeKinds[k])).join('');
  return `${header(t('yourMelody'), 'scan-another', doodle('smiley', 40, -8))}
    <p class="page-sub">${t('listenLead')}</p>
    ${R.warning ? `<p class="small row warn-line">${icon('info')}${R.warning}</p>` : ''}
    <div class="result-flow">
      <section class="stack" aria-label="${t('musicTitle')}">
        <div class="sub-group"><h3 class="label sub-h" id="h-matrix">${t('matrixTitle')}</h3>
        <div class="photo-frame matrix-photo">${R.matrixThumb ? `<img src="${R.matrixThumb}" alt="${t('matrixTitle')}">` : `<p class="small">${t('matrixMissing')}</p>`}</div>
        </div>
        <div class="sub-group"><h3 class="label sub-h" id="h-photo">${t('photoTitle')}</h3>
        <div class="photo-frame">${R.thumb ? `<img src="${R.thumb}" alt="${t('melodyAlt', notes)}">` : thumbHTML({ id: 'x', cols: R.cols, grid: H.grid })}</div>
      </div>
      </section>
      <section class="stack" aria-labelledby="h-score">
        <div class="row between"><h2 class="h2" id="h-score">${t('scoreTitle')}</h2>${doodle('notes', 40, 10)}</div>
        ${scoreHTML(R.cols)}
        <div class="axis-hint" aria-hidden="true"><span>${t('timeLbl')}</span><span>${t('highLbl')}</span></div>
        <button class="btn primary" data-a="preview" aria-pressed="${playing}">${icon(playing ? 'stop' : 'play')}<span>${playing ? t('stopPlay') : t('play')}</span></button>
        <div class="sub-group read-gap"><p class="label sub-h">${t('colorsLbl')}</p><div class="read-row cols5">${colorItems}</div></div>
        <div class="sub-group"><p class="label sub-h">${t('shapesLbl')}</p><div class="read-row cols4">${shapeItems}</div></div>
      </section>

      <section class="stack" aria-labelledby="h-sound">
        <h2 class="h2" id="h-sound">${t('soundSettings')}</h2>
        <div class="ctl"><div class="ctl-head"><label class="label" for="bpm">${t('speed')}</label><span class="ctl-value" id="bpm-val">${p.bpm} <small>BPM</small></span></div>
          <input class="range" id="bpm" type="range" min="60" max="160" step="5" value="${p.bpm}" data-a="bpm" style="--pct:${pct}%" aria-valuetext="${p.bpm} BPM">
          <div class="range-labels" aria-hidden="true"><span>${t('slow')}</span><span>${t('fast')}</span></div></div>
        <div class="ctl"><span class="label" id="scale-lbl">${t('scale')}</span>
          <div class="seg" role="radiogroup" aria-labelledby="scale-lbl">${['pentatonic', 'major', 'minor'].map((s) => `<button role="radio" aria-checked="${p.scale === s}" data-a="scale" data-k="${s}">${t(s)}</button>`).join('')}</div></div>
        <div class="ctl"><div class="ctl-head"><span class="label" id="tr-lbl">${t('transpose')}</span>
          <div class="stepper" role="group" aria-labelledby="tr-lbl"><button class="icon-btn bordered" data-a="tr" data-k="-1" aria-label="${t('lower')}" ${p.transpose <= -6 ? 'disabled' : ''}>${icon('minus')}</button>
          <output aria-live="polite">${p.transpose > 0 ? '+' + p.transpose : p.transpose}</output>
          <button class="icon-btn bordered" data-a="tr" data-k="1" aria-label="${t('higher')}" ${p.transpose >= 6 ? 'disabled' : ''}>${icon('plus')}</button></div></div></div>
      </section>



      <section class="actions">
        <button class="btn primary" data-a="save-open" ${H.savedId ? 'disabled' : ''}>${icon(H.savedId ? 'check' : 'save')}${H.savedId ? t('savedOk') : t('saveIt')}</button>
        <button class="link" style="justify-self:center" data-a="scan-another">${icon('scan')}${t('scanAnother')}</button>
      </section>
      <input type="file" id="cam" accept="image/*" capture="environment" hidden>
    </div>`;
}
/** Spartito: il foglio A4 diviso in 4 quarti (come il foglio condiviso). Pallino = nota breve, pillola = nota lunga.
 *  Colori degli strumenti. La batteria si sente ma non si disegna. */
function scoreHTML(cols) {
  const X0 = 4, W = 289, cw = W / 64, Y0 = 10, H = 170, ROWS = 25;
  const parts = [];
  let count = 0;
  for (const inst of INST_ORDER) {
    const at = cols.map((c) => new Set(c.filter((n) => n[0] === inst).map((n) => Math.round(n[1] / 4))));
    for (let c = 0; c < 64; c++) {
      for (const q of at[c]) {
        if (c > 0 && at[c - 1].has(q)) continue; // continua da prima
        let len = 1;
        while (c + len < 64 && at[c + len].has(q)) len++;
        const y = Y0 + (1 - q / ROWS) * H, x = X0 + c * cw, col = INST[inst].hex;
        count++;
        parts.push(len <= 2
          ? `<circle cx="${(x + (len * cw) / 2).toFixed(1)}" cy="${y.toFixed(1)}" r="4" fill="${col}"/>`
          : `<rect x="${(x - 1).toFixed(1)}" y="${(y - 4).toFixed(1)}" width="${(len * cw + 2).toFixed(1)}" height="8" rx="4" fill="${col}"/>`);
      }
    }
  }
  const strips = [1, 2, 3].map((i) => `<line x1="${(297 / 4) * i}" y1="8" x2="${(297 / 4) * i}" y2="202" stroke="#ffffff" stroke-width="1.8" stroke-linecap="round"/>`).join('');
  const labels = [0, 1, 2, 3].map((i) => `<text x="${(297 / 4) * i + (i ? 6 : 12)}" y="198" font-size="9" font-family="Inter, sans-serif" font-weight="600" fill="#55534e">${i + 1}/4</text>`).join('');
  return `<div class="score"><svg viewBox="0 0 297 210" role="img" aria-label="${t('scoreAlt', count)}">
    <rect x="0" y="0" width="297" height="210" rx="16" fill="#f1f0eb"/><g filter="url(#chalk)">${strips}</g>${labels}<g filter="url(#crayon)">${parts.join('')}</g>
    <rect id="score-bar" x="-4" y="0" width="1.6" height="210" fill="#141414"/></svg></div>`;
}
/** barra che scorre e celle illuminate, senza ridisegnare la schermata */
function matrixHTML(grid) {
  const steps = Array.from({ length: STEPS }, (_, s) => `<span class="${s % 4 === 0 ? 'beat' : ''}">${s + 1}</span>`).join('');
  const offD = S.home.off?.drum || [];
  const lanes = grid.map((row, r) => `<div class="lane ${offD.includes(r) ? 'muted' : ''}" role="group" aria-label="${t('drums')[r]}"><div class="lane-name" aria-hidden="true">${shape(r, { fill: 'var(--ink)', sw: 2 })}${t('drums')[r]}</div>
    <div class="cells">${row.map((on, s) => `<button class="cell ${on ? 'on' : ''} ${s % 4 === 0 ? 'beat' : ''}" data-a="cell" data-r="${r}" data-s="${s}" role="switch" aria-checked="${on}" aria-label="${t('drums')[r]}, ${t('stepLbl')} ${s + 1}">
      <span class="box">${on ? shape(r, { fill: 'var(--ink)', sw: 2 }) : ''}</span></button>`).join('')}</div></div>`).join('');
  return `<div class="matrix"><div class="steps" aria-hidden="true">${steps}</div><div class="grid-wrap">${lanes}<div class="playbar" id="playbar" style="left:-10px"></div></div></div>`;
}
function updatePlayUI() {
  const pos = S.playPos;
  const bar = document.getElementById('playbar');
  const mbar = document.getElementById('melody-bar');
  if (bar) {
    const wrap = bar.parentElement, w = wrap.clientWidth - 6;
    bar.style.left = pos < 0 ? '-10px' : `${3 + pos * w}px`;
    const step = pos < 0 ? -1 : Math.floor(pos * STEPS);
    wrap.querySelectorAll('.cell').forEach((c) => c.classList.toggle('hit', +c.dataset.s === step && c.classList.contains('on')));
  }
  if (mbar) mbar.setAttribute('x', pos < 0 ? -2 : ((6 + pos * 285) / 297) * 100);
  const sbar = document.getElementById('score-bar');
  if (sbar) sbar.setAttribute('x', pos < 0 ? -4 : 4 + pos * 289 - 0.8);
}

// ---------- lettura della foto
async function imageToPixels(src) {
  const img = new Image();
  const url = typeof src === 'string' ? src : URL.createObjectURL(src);
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const w = Math.min(1200, img.naturalWidth), h = Math.round((img.naturalHeight * w) / img.naturalWidth);
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.drawImage(img, 0, 0, w, h);
  const id = g.getImageData(0, 0, w, h);
  return { img: { width: w, height: h, data: new Uint8Array(id.data.buffer) }, preview: cv.toDataURL('image/jpeg', 0.6) };
}
function rgbaToDataURL(r, w = 297, h = 210) {
  const cv = document.createElement('canvas'); cv.width = r.width; cv.height = r.height;
  cv.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(r.data.buffer), r.width, r.height), 0, 0);
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  small.getContext('2d').drawImage(cv, 0, 0, w, h);
  return small.toDataURL('image/jpeg', 0.72);
}
async function scan(source) {
  audio.stop(); S.playPos = -1;
  const H = S.home;
  H.phase = 'scanning'; H.preview = null; H.rec = null; H.savedId = null; render();
  try {
    const t0 = performance.now();
    const { img, preview } = await imageToPixels(source);
    H.preview = preview; render();
    await new Promise((r) => setTimeout(r, 60));
    const a = analyze(img);
    const wait = 1600 - (performance.now() - t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const cols = audio.fromCore(a.cols);
    const notes = cols.reduce((n, c) => n + c.length, 0);
    H.reading = { cols, colors: a.colors, shapeKinds: a.shapeKinds, thumb: rgbaToDataURL(a.rectified), matrixThumb: a.rectifiedMatrix ? rgbaToDataURL(a.rectifiedMatrix, 640, 200) : null, warning: !a.foundSheet ? t('noSheetFound') : notes === 0 ? t('noNotes') : '' };
    H.grid = a.grid; H.off = { inst: [], drum: [] };
    H.phase = 'result';
  } catch (e) {
    console.error(e); H.phase = 'idle'; toast(String(e.message || e));
  }
  render(); window.scrollTo(0, 0);
}
// strumenti e percussioni spenti dall'utente: non suonano e non vengono salvati
const liveCols = () => { const o = S.home.off?.inst || []; return S.home.reading.cols.map((c) => c.filter((n) => !o.includes(n[0]))); };
const liveGrid = () => { const o = S.home.off?.drum || []; return S.home.grid.map((r, k) => (o.includes(k) ? r.map(() => false) : [...r])); };
const currentMelody = () => ({ id: 'home', cols: liveCols(), grid: liveGrid(), params: S.home.params });
async function refreshPlay() { if (audio.isPlaying('home')) await audio.play(currentMelody(), 'home', onPos); }
function onPos(p) { S.playPos = p; updatePlayUI(); }

// ================================================================ LIBRARY
function filteredMelodies() {
  const L = S.lib, now = Date.now();
  return db.melodies.filter((m) => {
    const d = new Date(m.date);
    if (L.when === 'last7' && now - d > 7 * 86400000) return false;
    if (L.when === 'older' && now - d <= 7 * 86400000) return false;
    if (L.when === 'day' && dayKey(d) !== L.day) return false;
    if (L.mood && m.mood !== L.mood) return false;
    return true;
  }).sort((a, b) => new Date(b.date) - new Date(a.date));
}
const whenLabel = () => (S.lib.when === 'day' ? fmtDate(S.lib.day + 'T12:00') : { any: t('anyTime'), last7: t('last7'), older: t('older') }[S.lib.when]);

/** menu a tendina (dropdown): titolo con icona e freccia verso il basso, scelte in un elenco */
function dropdown(id, ic, title, options, selected, alignRight = false) {
  const open = S.openDD === id, active = selected !== options[0][0];
  return `<div class="dd">
    <button class="dd-btn ${active ? 'active' : ''}" id="dd-${id}" data-a="dd" data-k="${id}" aria-haspopup="listbox" aria-expanded="${open}" aria-controls="ddm-${id}">
      ${icon(ic)}<span class="ttl">${title}</span>${icon('down', 'chev')}</button>
    ${open ? `<ul class="dd-menu ${alignRight ? 'right' : ''}" id="ddm-${id}" role="listbox" aria-labelledby="dd-${id}">
      ${options.map(([k, lb]) => `<li role="option" tabindex="0" aria-selected="${k === selected}" data-a="dd-opt" data-dd="${id}" data-k="${k}">${icon('check', 'ck')}${lb}</li>`).join('')}
    </ul>` : ''}</div>`;
}
function library() {
  const L = S.lib, list = filteredMelodies(), noFilter = L.when === 'any' && !L.mood;
  const whenOpts = [['any', t('anyTime')], ['last7', t('last7')], ['older', t('older')], ...(L.when === 'day' ? [['day', fmtDate(L.day + 'T12:00')]] : []), ['pick', t('pickDate')]];
  const moodOpts = [['', t('anyMood')], ...MOODS.map((m) => [m, moodName(m)])];
  const tags = [];
  if (L.when !== 'any') tags.push(`<span class="tag">${icon('calendar')}${esc(whenLabel())}<button data-a="clear-when" aria-label="${t('removeFilter')}: ${esc(whenLabel())}">${icon('close')}</button></span>`);
  if (L.mood) tags.push(`<span class="tag">${icon('smile')}${moodName(L.mood)}<button data-a="clear-mood" aria-label="${t('removeFilter')}: ${moodName(L.mood)}">${icon('close')}</button></span>`);
  const items = list.map((m) => `<div class="item">
      <button class="item-main" data-a="open" data-id="${m.id}">
        <span class="thumb">${thumbHTML(m)}</span>
        <span class="grow"><span class="name">${esc(m.name)}</span><span class="meta">${fmtDate(m.date)} · ${esc(whoLabel(m))}</span>
        <span class="mood">${icon('smile')}${moodName(m.mood)}</span></span></button>
      <button class="export-btn" data-a="export-one" data-id="${m.id}" aria-label="${t('exportPdf')}: ${esc(m.name)}">${icon('download')}<span>PDF</span></button>
    </div>`).join('');
  const empty = `<div class="empty">${emptyArt(L.when === 'day' ? 11 : 21)}<p class="h2">${L.when === 'day' ? t('emptyDay') : db.melodies.length ? t('emptyList') : t('emptyStart')}</p><p class="small">${t('emptyHint')}</p></div>`;
  return `${header(t('libTitle'))}
    <div class="stack">
      <div class="filterbar" role="group" aria-label="Filters">
        <button class="chip" data-a="lib-all" aria-pressed="${noFilter}">${t('all')}</button>
        ${dropdown('when', 'calendar', t('when'), whenOpts, L.when)}
        ${dropdown('mood', 'smile', t('mood'), moodOpts, L.mood || '', true)}
      </div>
      ${tags.length ? `<div class="active-filters">${tags.join('')}</div>` : ''}
      <div class="section-head"><h2 class="h2">${t('allDrawings')}</h2><span class="small" role="status">${t('results', list.length)}</span></div>
      <div class="list">${list.length ? items : empty}</div>
    </div>`;
}

// ================================================================ REPORT
function report() {
  const head = header(t('repTitle'));
  const R = S.rep, isKids = R.view === 'children';
  const list = isKids ? db.children : db.groups;
  if (isKids && !childById(R.childId)) R.childId = db.children[0]?.id ?? null;
  if (!isKids && !groupById(R.groupId)) R.groupId = db.groups[0]?.id ?? null;
  const selId = isKids ? R.childId : R.groupId;
  const tabs = `<div class="seg" role="tablist" aria-label="${t('repTitle')}">
      <button role="tab" aria-selected="${isKids}" aria-pressed="${isKids}" data-a="rep-view" data-k="children">${t('childrenTitle')}</button>
      <button role="tab" aria-selected="${!isKids}" aria-pressed="${!isKids}" data-a="rep-view" data-k="groups">${t('groupsTitle')}</button></div>`;
  const q = (R.q || '').trim().toLowerCase();
  const chips = list.map((x) => `<button class="chip" ${q && !x.name.toLowerCase().includes(q) ? 'hidden' : ''} data-name="${esc(x.name.toLowerCase())}" role="radio" aria-checked="${x.id === selId}" aria-pressed="${x.id === selId}" data-a="rep-pick" data-id="${x.id}">${esc(x.name)}</button>`).join('')
    + `<button class="chip add" data-a="${isKids ? 'child-new' : 'group-new'}">${icon('plus')}${isKids ? t('addChild') : t('newGroup')}</button>`;
  // i nomi vanno a capo quando finisce lo spazio (niente scorrimento orizzontale)
  const noMatch = `<p class="small" id="rep-nomatch" ${q && !list.some((x) => x.name.toLowerCase().includes(q)) ? '' : 'hidden'}>${t('noMatch')}</p>`;
  const scroller = `<div class="pick" role="radiogroup" aria-label="${isKids ? t('childLbl') : t('groupTitle')}">${chips}</div>${noMatch}`;
  const search = `<div class="search" role="search">
      ${icon('search')}<label class="vh" for="rep-q">${isKids ? t('searchKid') : t('searchGroup')}</label>
      <input id="rep-q" class="search-in" type="search" autocomplete="off" placeholder="${isKids ? t('searchKid') : t('searchGroup')}" value="${esc(R.q || '')}" data-a="rep-q">
      <button class="search-x" data-a="rep-q-clear" aria-label="${t('clearSearch')}" ${R.q ? '' : 'hidden'}>${icon('close')}</button></div>`;
  const pickHead = `<div class="section-head"><h2 class="label" id="pick-h">${isKids ? t('chooseChild') : t('chooseGroup')}</h2><span class="small">${isKids ? t('nKids', list.length) : t('nGroups', list.length)}</span></div>`;
  if (!selId) return `${head}<div class="stack-24">${tabs}${search}<section class="pick-panel" aria-labelledby="pick-h">${pickHead}${scroller}</section><div class="empty">${emptyArt(5)}<p class="lead">${isKids ? t('noChildren') : t('noGroups')}</p></div></div>`;

  const sel = isKids ? childById(selId) : groupById(selId);
  const ms = isKids ? melodiesOf(selId) : db.melodies.filter((m) => m.groupId === selId);
  const info = isKids ? `${sel.age} ${t('years')} · ${ms.length} ${t('melodies')}`
    : `${sel.members.map((id) => childById(id)?.name).filter(Boolean).join(', ') || '—'} · ${ms.length} ${t('shared')}`;
  const now = new Date(), months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push([d.getFullYear(), d.getMonth()]); }
  const inMonth = (m, [y, mo]) => { const d = new Date(m.date); return d.getFullYear() === y && d.getMonth() === mo; };
  const perMonth = months.map((mo) => ms.filter((m) => inMonth(m, mo)).length);
  const variety = months.map((mo) => {
    const set = new Set();
    ms.filter((m) => inMonth(m, mo)).forEach((m) => { m.cols.forEach((c) => c.forEach((n) => set.add('i' + n[0]))); m.grid.forEach((row, k) => row.some(Boolean) && set.add('d' + k)); });
    return set.size;
  });
  // valori dimostrativi del grafico "Instruments used" (richiesti per la demo)
  const DEMO_INST = [4, 3, 2, 5, 1];
  const instUse = INST_ORDER.map((i, k) => ({ label: t('inst')[i], color: INST[i].hex, value: DEMO_INST[k] ?? 0 }));
  const labels = months.map(([, mo]) => t('months')[mo]);
  return `${head}<div class="stack-24">
    ${tabs}
    ${search}
    <section class="pick-panel" aria-labelledby="pick-h">
      ${pickHead}
      ${scroller}
      <div class="sel-info">${isKids ? kidAvatar(sel.photo, 56, sel.name) : ''}<div class="grow"><p class="h2">${esc(sel.name)}</p><p class="small">${esc(info)}</p></div>
        <button class="btn compact" data-a="${isKids ? 'child-edit' : 'group-edit'}" data-id="${sel.id}">${icon('edit')}${t('edit')}</button></div>
    </section>
    <section class="chart-card stack"><h2 class="chart-title">${t('perMonth')}</h2>${barChart(labels, perMonth, { label: t('perMonth') })}</section>
    <section class="chart-card stack"><h2 class="chart-title">${t('variety')}</h2>${lineChart(labels, variety, { label: t('variety') })}<p class="small">${t('varietyNote')}</p></section>
    <section class="chart-card stack"><h2 class="chart-title">${t('instUse')}</h2>${hBarChart(instUse, { label: t('instUse') })}</section>
  </div>`;
}

// ================================================================ PROFILE + impostazioni
const sw = (a, on, label) => `<label class="switch"><input type="checkbox" role="switch" data-a="${a}" ${on ? 'checked' : ''} aria-label="${label}"><span class="track"></span><span class="knob"></span></label>`;
function profile() {
  const a = db.account, st = db.settings;
  return `${header(t('profTitle'), 'close-profile')}
    <div class="stack-32">
      <section class="card stack">
        <div class="row" style="gap:12px"><span class="kid-av av-top" style="--s:56px" aria-hidden="true">${PROFILE_ICON}</span>
        <div class="grow"><p class="h2">${esc(a.name)}</p><p class="small">${esc(a.email)} · ${t('teacher')}</p></div></div>
        <button class="btn compact" style="width:100%" data-a="account-edit">${t('modify')}</button>
      </section>
      <section class="stack-8" aria-labelledby="h-set"><h2 class="h2 row" id="h-set" style="gap:8px">${sketchIcon('settings', { sw: 3 })}${t('setTitle')}</h2>
        <div class="group">
          <div class="set-row"><span class="t" id="lang-lbl">${t('language')}</span>
            <div class="seg" style="width:132px" role="radiogroup" aria-labelledby="lang-lbl">${['en', 'it'].map((l) => `<button role="radio" aria-checked="${getLang() === l}" data-a="lang" data-k="${l}">${l.toUpperCase()}</button>`).join('')}</div></div>
          <div class="set-row"><span class="t">${t('consentRow')}<span class="s">${t('privacy')}</span></span>${sw('set-consent', st.consent, t('consentRow'))}</div>
          <div class="set-row note">${icon('lock')}<span>${t('privacyNote')}</span></div>
          <div class="set-row note">${icon('volume')}<span>${t('volumeNote')}</span></div>
          <button class="list-row" data-a="help-intro"><span class="grow"><span class="t">${t('helpRow')}</span><span class="s">${t('helpSub')}</span></span>${icon('chevron', 'chev')}</button>
          <div class="set-row"><span class="t">${t('replayRow')}</span><button class="btn compact" data-a="replay">${icon('restart')}${t('replay')}</button></div>
        </div></section>
      <footer class="app-foot"><img src="assets/dimo-logo.png" alt="DIMO"><p class="small">v1.2</p></footer>
    </div>`;
}
const field = (id, label, value, { type = 'text', ph = '', err = '' } = {}) => `<div class="field"><label for="${id}">${label}</label>
  <input class="input" id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}" ${type === 'number' ? 'inputmode="numeric" min="5" max="14"' : ''} aria-describedby="${id}-err" ${err ? 'aria-invalid="true"' : ''}>
  <p class="err" id="${id}-err" role="alert">${err ? icon('alert') + err : ''}</p></div>`;
function accountForm() {
  return `${header(t('modify'), 'sub-back')}<div class="stack-24">${field('f-name', t('nameLbl'), db.account.name)}${field('f-email', t('email'), db.account.email, { type: 'email' })}
    <button class="btn primary" data-a="account-save">${t('save')}</button></div>`;
}
// foto del bambino: se manca, avatar standard (cerchio bianco con sagoma grigia)
const AVATAR_STD = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="50" fill="#5f5f5f"/><circle cx="50" cy="50" r="42" fill="#fff"/><circle cx="50" cy="35" r="14" fill="none" stroke="#5f5f5f" stroke-width="2.6"/><path d="M28 77 V71 a22 22 0 0 1 44 0 V77" fill="none" stroke="#5f5f5f" stroke-width="2.6" stroke-linecap="round"/></svg>`;
// icona profilo: contorno esterno e sagoma con lo stesso spessore
// sw = spessore delle linee (in unità su 100): uguale per cerchio, testa e spalle
const personIcon = (sw = 6) => `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${50 - sw / 2 - 1}" fill="#fff" stroke="#5f5f5f" stroke-width="${sw}"/><circle cx="50" cy="37" r="14" fill="none" stroke="#5f5f5f" stroke-width="${sw}"/><path d="M27 80 V72 a23 23 0 0 1 46 0 V80" fill="none" stroke="#5f5f5f" stroke-width="${sw}" stroke-linecap="round"/></svg>`;
const PROFILE_ICON = personSketch(7, 3.6);
function kidAvatar(photo, size = 56, name = '') {
  return `<span class="kid-av" style="--s:${size}px">${photo ? `<img src="${photo}" alt="${esc(name)}">` : personSketch(hash(name || 'x'), size > 80 ? 2.2 : 3.4)}</span>`;
}
function resizePhoto(file, max = 320) {
  return new Promise((ok, ko) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = max;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, max, max);
      URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = ko; img.src = url;
  });
}
function childForm() {
  const id = S.sub.id, c = childById(id) || { name: '', age: 8 };
  const photo = S.sub.photo !== undefined ? S.sub.photo : c.photo || '';
  return `${header(id ? t('childTitle') : t('newChild'), 'sub-back')}<div class="stack-24">
    <div class="photo-pick">
      <label class="photo-edit" aria-label="${photo ? t('changePhoto') : t('addPhoto')}">${kidAvatar(photo, 112, c.name)}<span class="pen-badge" aria-hidden="true">${icon('edit')}</span><input type="file" accept="image/*" data-a="kid-photo" class="vh"></label>
      ${photo ? `<button class="btn compact" data-a="kid-photo-rm">${icon('trash')}${t('removePhoto')}</button>` : ''}
    </div>
    ${field('f-name', t('nameLbl'), S.sub.name ?? c.name, { err: S.sub.err })}${field('f-age', t('ageLbl'), S.sub.age ?? c.age, { type: 'number' })}
    <button class="btn primary" data-a="child-save">${t('save')}</button>
    ${id ? `<button class="btn danger" data-a="child-del">${icon('trash')}${t('delChild')}</button>` : ''}</div>`;
}
function groupForm() {
  const id = S.sub.id, g = S.sub.draft;
  return `${header(id ? t('groupTitle') : t('newGroup'), 'sub-back')}<div class="stack-24">${field('f-name', t('groupName'), g.name, { err: S.sub.err })}
    <div class="field"><span class="label">${t('members')} · ${g.members.length}/4</span><p class="small">${t('pickKids')}</p>
    <div class="pick">${db.children.map((c) => `<button class="chip" aria-pressed="${g.members.includes(c.id)}" data-a="group-pick" data-id="${c.id}">${g.members.includes(c.id) ? icon('check') : ''}${esc(c.name)}</button>`).join('')}</div></div>
    <button class="btn primary" data-a="group-save">${t('save')}</button>
    ${id ? `<button class="btn danger" data-a="group-del">${icon('trash')}${t('delGroup')}</button>` : ''}</div>`;
}

// ================================================================ pannelli dal basso, dialoghi, avvisi
let lastFocus = null;
function openSheet(title, html, onClick) {
  closeSheet(false);
  lastFocus = document.activeElement;
  const bd = document.createElement('div');
  bd.className = 'sheet-backdrop'; bd.id = 'sheet';
  bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-title"><div class="grabber" aria-hidden="true"></div>
    <div class="sheet-head"><h2 class="h2" id="sheet-title">${title}</h2><button class="icon-btn" data-s="close" aria-label="${t('close')}">${icon('close')}</button></div><div class="sheet-body">${html}</div></div>`;
  bd.addEventListener('click', (e) => {
    if (e.target === bd) return closeSheet();
    const el = e.target.closest('[data-s]');
    if (!el) return;
    if (el.dataset.s === 'close') return closeSheet();
    onClick(el.dataset.s, el, bd);
  });
  document.body.appendChild(bd);
  bd.querySelector('[data-s="close"]').focus({ preventScroll: true });
  return bd;
}
function setSheetBody(bd, html) { bd.querySelector('.sheet-body').innerHTML = html; }
function closeSheet(restore = true) {
  const s = document.getElementById('sheet');
  if (!s) return;
  s.remove();
  if (restore && lastFocus?.isConnected) lastFocus.focus({ preventScroll: true });
}
function confirmDialog(text, yes) {
  return new Promise((res) => {
    const prev = document.activeElement;
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop'; bd.style.alignItems = 'center'; bd.style.zIndex = 70;
    bd.innerHTML = `<div class="dialog stack" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t"><p class="lead" id="dlg-t">${text}</p>
      <div class="actions-2"><button class="btn" data-r="0">${t('cancel')}</button><button class="btn primary" data-r="1">${yes}</button></div></div>`;
    const done = (v) => { bd.remove(); prev?.focus?.({ preventScroll: true }); res(v); };
    bd.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) done(b.dataset.r === '1'); else if (e.target === bd) done(false); });
    bd.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(false); } });
    document.body.appendChild(bd);
    bd.querySelector('[data-r="0"]').focus();
  });
}
let toastT = 0;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el); clearTimeout(toastT); toastT = setTimeout(() => el.remove(), 2600);
}

function helpSheet() {
  openSheet(t('howTitle'), howList(), () => {});
}

// ---------- Salva
function saveSheet() {
  const draft = { name: '', who: null, mood: 'happy', word: '', errName: '', errWho: '' };
  const html = () => `<div class="stack-24">
    ${field('s-name', t('nameLbl'), draft.name, { ph: t('namePh'), err: draft.errName })}
    <div class="field" role="radiogroup" aria-labelledby="who-lbl" aria-describedby="who-err"><span class="label" id="who-lbl">${t('whoLbl')}</span><div class="pick">
      ${db.children.map((c) => `<button class="chip" role="radio" data-s="who" data-id="c:${c.id}" aria-checked="${draft.who === 'c:' + c.id}" aria-pressed="${draft.who === 'c:' + c.id}">${esc(c.name)}</button>`).join('')}
      ${db.groups.map((g) => `<button class="chip" role="radio" data-s="who" data-id="g:${g.id}" aria-checked="${draft.who === 'g:' + g.id}" aria-pressed="${draft.who === 'g:' + g.id}">${esc(g.name)}</button>`).join('')}</div>
      <p class="err" id="who-err" role="alert">${draft.errWho ? icon('alert') + draft.errWho : ''}</p></div>
    <div class="field" role="radiogroup" aria-labelledby="mood-lbl"><span class="label" id="mood-lbl">${t('moodLbl')}</span><div class="pick">${MOODS.map((m) => `<button class="chip" role="radio" data-s="mood" data-k="${m}" aria-checked="${draft.mood === m}" aria-pressed="${draft.mood === m}">${moodName(m)}</button>`).join('')}</div></div>
    ${field('s-word', t('wordLbl'), draft.word, { ph: t('wordPh') })}
    <button class="btn primary" data-s="save">${icon('save')}${t('saveBtn')}</button></div>`;
  const keep = (bd) => { draft.name = bd.querySelector('#s-name').value; draft.word = bd.querySelector('#s-word').value; };
  openSheet(t('saveTitle'), html(), async (a, el, bd) => {
    keep(bd);
    if (a === 'who') { draft.who = el.dataset.id; draft.errWho = ''; setSheetBody(bd, html()); bd.querySelector(`[data-id="${draft.who}"]`)?.focus(); }
    if (a === 'mood') { draft.mood = el.dataset.k; setSheetBody(bd, html()); bd.querySelector(`[data-k="${draft.mood}"]`)?.focus(); }
    if (a === 'save') {
      draft.errName = draft.name.trim() ? '' : t('needName');
      draft.errWho = draft.who ? '' : t('needWho');
      if (draft.errName || draft.errWho) { setSheetBody(bd, html()); bd.querySelector(draft.errName ? '#s-name' : '[data-s="who"]')?.focus(); return; }
      const H = S.home, [kind, id] = draft.who.split(':');
      const m = {
        id: uid(), name: draft.name.trim(), word: draft.word.trim(), mood: draft.mood, date: new Date().toISOString(),
        childIds: kind === 'g' ? [...groupById(id).members] : [id], groupId: kind === 'g' ? id : null,
        cols: liveCols(), grid: liveGrid(), params: { ...H.params }, thumb: H.reading.thumb, hasRec: !!H.rec,
      };
      if (H.rec) await putRec(m.id, H.rec);
      db.melodies.unshift(m); persist();
      H.savedId = m.id; closeSheet(false); toast(t('saved')); render();
    }
  });
}

// ---------- Export PDF di un foglio (disegno + suoni)
function exportOne(m) {
  const gridTxt = (g) => g.map((row, k) => t('drums')[k].padEnd(11) + row.map((v) => (v ? '■' : '·')).join(' ')).join('\n');
  const instTxt = INST_ORDER.filter((i) => m.cols.some((c) => c.some((n) => n[0] === i))).map((i) => t('inst')[i]).join(', ') || '—';
  document.getElementById('print-area').innerHTML = `<h1>DIMO · ${esc(m.name)}</h1>
    <div class="p-item"><div class="p-thumb">${thumbHTML(m)}</div><div>
      <p>${fmtDate(m.date)} · ${esc(whoLabel(m))} · ${moodName(m.mood)}${m.word ? ` · “${esc(m.word)}”` : ''}</p>
      <p>${t('colorsLbl')}: ${instTxt}<br>${t('speed')}: ${m.params.bpm} BPM · ${t('scale')}: ${t(m.params.scale)} · ${t('transpose')}: ${m.params.transpose || 0}</p>
      <div class="p-grid">${gridTxt(m.grid)}</div></div></div>
    <div class="p-score">${scoreHTML(m.cols)}</div>`;
  toast(t('exportHint'));
  setTimeout(() => { try { window.print(); } catch {} }, 150);
}

// ---------- calendario (date picker)
function calendarSheet() {
  const has = new Set(db.melodies.map((m) => dayKey(new Date(m.date))));
  const cur = S.lib.day ? new Date(S.lib.day + 'T12:00') : new Date();
  let y = cur.getFullYear(), mo = cur.getMonth();
  const html = () => {
    const first = new Date(y, mo, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = dayKey(new Date());
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span aria-hidden="true"></span>');
    for (let d = 1; d <= days; d++) {
      const k = dayKey(new Date(y, mo, d));
      cells.push(`<button class="day ${k === today ? 'today' : ''}" data-s="day" data-k="${k}" aria-pressed="${S.lib.day === k}" aria-label="${d} ${t('monthsLong')[mo]}${has.has(k) ? ', ' + t('hasMelodies') : ''}">${d}${has.has(k) ? '<span class="d" aria-hidden="true"></span>' : ''}</button>`);
    }
    return `<div class="stack"><div class="cal-head"><button class="icon-btn bordered" data-s="prev" aria-label="${t('prevMonth')}">${icon('left')}</button>
      <p class="h2" aria-live="polite">${t('monthsLong')[mo]} ${y}</p><button class="icon-btn bordered" data-s="next" aria-label="${t('nextMonth')}">${icon('right')}</button></div>
      <div class="cal-grid">${t('wd').map((w, i) => `<span class="wd"><abbr title="${t('wdLong')[i]}" style="text-decoration:none">${w}</abbr></span>`).join('')}${cells.join('')}</div></div>`;
  };
  openSheet(t('calTitle'), html(), (a, el, bd) => {
    if (a === 'prev' || a === 'next') {
      mo += a === 'prev' ? -1 : 1; if (mo < 0) { mo = 11; y--; } if (mo > 11) { mo = 0; y++; }
      setSheetBody(bd, html()); bd.querySelector(`[data-s="${a}"]`)?.focus();
    }
    if (a === 'day') { S.lib.when = 'day'; S.lib.day = el.dataset.k; closeSheet(false); S.focus = '#dd-when'; render(); }
  });
}

// ---------- scheda della melodia
async function detailSheet(id) {
  const m = db.melodies.find((x) => x.id === id);
  if (!m) return;
  const rec = await getRec(m.id);
  let playingHere = false, recAudio = null;
  const html = () => `<div class="detail">
    <div class="detail-thumb" role="img" aria-label="${esc(m.name)}">${thumbHTML(m)}</div>
    <dl class="meta-rows">
      <div><dt>${t('when')}</dt><dd>${fmtDate(m.date)}</dd></div>
      <div><dt>${t('by')}</dt><dd>${esc(whoLabel(m))}</dd></div>
      <div><dt>${t('mood')}</dt><dd>${moodName(m.mood)}</dd></div>
      <div><dt>${t('speed')}</dt><dd>${m.params.bpm} BPM · ${t(m.params.scale)}</dd></div>
      ${m.word ? `<div><dt>${t('wordBack')}</dt><dd>“${esc(m.word)}”</dd></div>` : ''}
    </dl>
    <div class="detail-actions">
      <button class="btn primary" data-s="play" aria-pressed="${playingHere}">${icon(playingHere ? 'stop' : 'play')}${playingHere ? t('stopPlay') : t('play')}</button>
      <div class="actions-3">
        <button class="btn compact" data-s="share">${icon('share')}${t('share')}</button>
        <button class="btn compact" data-s="pdf">${icon('download')}${t('exportShort')}</button>
        <button class="btn compact danger" data-s="del">${icon('trash')}${t('del')}</button>
      </div>
    </div></div>`;
  const stopHere = () => { audio.stop(); recAudio?.pause(); playingHere = false; };
  const bd = openSheet(esc(m.name), html(), async (a) => {
    if (a === 'play') {
      if (playingHere) stopHere();
      else {
        audio.audioCtx();
        if (rec) { recAudio = audio.playBlob(rec); recAudio.onended = () => { playingHere = false; redraw(); }; } else await audio.play(m, 'lib-' + m.id, () => {});
        playingHere = true;
      }
      redraw(); bd.querySelector('[data-s="play"]')?.focus();
    }
    if (a === 'pdf') exportOne(m);
    if (a === 'share') {
      try {
        const file = rec ? new File([rec], `${m.name}.webm`, { type: rec.type }) : await audio.wavFile(m);
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: m.name, text: t('shareText') });
        else { const u = URL.createObjectURL(file); const l = document.createElement('a'); l.href = u; l.download = file.name; l.click(); }
      } catch (e) { if (e.name !== 'AbortError') toast(String(e.message || e)); }
    }
    if (a === 'del' && await confirmDialog(t('delQ'), t('delYes'))) {
      stopHere(); db.melodies = db.melodies.filter((x) => x.id !== m.id); delRec(m.id); persist(); closeSheet(false); render();
    }
  });
  function redraw() { if (document.getElementById('sheet') === bd) setSheetBody(bd, html()); }
  const obs = new MutationObserver(() => { if (!document.getElementById('sheet')) { stopHere(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
}

// ================================================================ eventi
function chooseDD(dd, k) {
  S.openDD = null;
  if (dd === 'when') {
    if (k === 'pick') { render(); calendarSheet(); return; }
    if (k !== 'day') { S.lib.when = k; S.lib.day = null; }
  }
  if (dd === 'mood') S.lib.mood = k || null;
  S.focus = '#dd-' + dd; render();
}
document.addEventListener('click', async (e) => {
  // un click fuori dal menu a tendina lo chiude
  if (S.openDD && !e.target.closest('.dd')) { const id = S.openDD; S.openDD = null; S.focus = '#dd-' + id; render(); }
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('#sheet')) return;
  const a = el.dataset.a, k = el.dataset.k, id = el.dataset.id, H = S.home;
  switch (a) {
    // onboarding
    case 'onb-next': S.onb.step = 1; S.onb.tried = false; render(); break;
    case 'onb-back':
      if (S.onb.step === 2 && S.onb.how > 0) { S.onb.how--; render(); break; }
      if (S.replay === 'help') { S.replay = false; go(() => { S.profile = true; }); break; }
      S.onb.step = Math.max(0, S.onb.step - 1); render(); break;
    case 'how-next': S.onb.how = Math.min(3, S.onb.how + 1); S.focus = '[data-a="how-next"],[data-a="onb-finish"]'; render(); break;
    case 'how-go': S.onb.how = +k; render(); break;
    case 'consent-check': S.onb.checked = !S.onb.checked; S.onb.tried = false; S.focus = '[data-a="consent-check"]'; render(); break;
    case 'consent-ok':
      if (!S.onb.checked) { S.onb.tried = true; render(); break; }
      db.settings.consent = true; persist();
      if (db.onboarded && !S.replay) { render(); break; }
      S.onb.step = 2; S.onb.how = 0; render(); break;
    case 'onb-finish': {
      const fromHelp = S.replay === 'help';
      db.onboarded = true; persist(); S.replay = false; S.onb = { step: 0, checked: false, tried: false, how: 0 };
      go(() => { if (!fromHelp) { S.tab = 'home'; S.profile = false; } }); break;
    }
    case 'help-intro': audio.stop(); S.replay = 'help'; S.onb = { step: 2, checked: true, tried: false, how: 0 }; go(() => {}); break;
    // navigazione
    case 'tab': audio.stop(); S.playPos = -1; go(() => { S.tab = k; S.profile = false; S.sub = null; S.openDD = null; }); break;
    case 'export-one': { const m = db.melodies.find((x) => x.id === id); if (m) exportOne(m); break; }
    case 'rep-q-clear': S.rep.q = ''; S.focus = '#rep-q'; render(); break;
    case 'rep-view': S.rep.q = ''; S.rep.view = k; repScroll = 0; S.focus = `[data-a="rep-view"][data-k="${k}"]`; render(); break;
    case 'rep-pick': if (S.rep.view === 'children') S.rep.childId = id; else S.rep.groupId = id; S.focus = `[data-a="rep-pick"][data-id="${id}"]`; render(); break;
    case 'go-home': audio.stop(); S.playPos = -1; go(() => { S.tab = 'home'; S.profile = false; S.sub = null; S.replay = false; S.openDD = null; Object.assign(H, { phase: 'idle', reading: null, rec: null, recording: false, savedId: null }); }); break;
    case 'open-profile': audio.stop(); S.playPos = -1; go(() => { S.profile = true; S.sub = null; }); break;
    case 'close-profile': go(() => { S.profile = false; S.sub = null; }); break;
    case 'sub-back': go(() => { S.sub = null; }); break;
    // home
    case 'scan-device': audio.audioCtx(); scan('assets/sample-drawing.jpg'); break;
    case 'scan-phone': audio.audioCtx(); document.getElementById('cam')?.click(); break;
    case 'scan-another': audio.stop(); S.playPos = -1; go(() => Object.assign(H, { phase: 'idle', reading: null, rec: null, recording: false, savedId: null })); break;
    case 'mute': {
      const kind = el.dataset.kind, k = +el.dataset.k; H.off = H.off || { inst: [], drum: [] };
      const list = H.off[kind]; H.off[kind] = list.includes(k) ? list.filter((x) => x !== k) : [...list, k];
      H.savedId = null; S.focus = `[data-a="mute"][data-kind="${kind}"][data-k="${k}"]`; render(); refreshPlay(); break;
    }
    case 'cell': {
      const r = +el.dataset.r, s = +el.dataset.s, row = H.grid[r];
      if (!row[s] && row.filter(Boolean).length >= 3) { toast(t('maxMarks')); break; }
      row[s] = !row[s]; H.savedId = null; S.focus = `[data-a="cell"][data-r="${r}"][data-s="${s}"]`; render(); refreshPlay(); break;
    }
    case 'preview':
      if (audio.isPlaying('home')) { audio.stop(); S.playPos = -1; }
      else { el.disabled = true; await audio.play(currentMelody(), 'home', onPos); }
      S.focus = '[data-a="preview"]'; render(); break;
    case 'scale': H.params.scale = k; H.savedId = null; S.focus = `[data-a="scale"][data-k="${k}"]`; render(); refreshPlay(); break;
    case 'tr': H.params.transpose = Math.max(-6, Math.min(6, H.params.transpose + +k)); H.savedId = null; S.focus = `[data-a="tr"][data-k="${k}"]`; render(); refreshPlay(); break;
    case 'rec':
      if (!H.recording) {
        if (!audio.isPlaying('home')) await audio.play(currentMelody(), 'home', onPos);
        if (!audio.recStart()) { toast('Recording is not supported here'); break; }
        H.recording = true;
      } else { H.rec = await audio.recStop(); H.recording = false; }
      S.focus = '[data-a="rec"]'; render(); break;
    case 'save-open': if (H.recording) { H.rec = await audio.recStop(); H.recording = false; render(); } saveSheet(); break;
    // library
    case 'lib-all': S.lib = { when: 'any', day: null, mood: null }; S.openDD = null; render(); break;
    case 'dd': S.openDD = S.openDD === k ? null : k; S.focus = S.openDD ? `#ddm-${k} [aria-selected="true"]` : '#dd-' + k; render(); break;
    case 'dd-opt': chooseDD(el.dataset.dd, k); break;
    case 'clear-when': S.lib.when = 'any'; S.lib.day = null; S.focus = '#dd-when'; render(); break;
    case 'clear-mood': S.lib.mood = null; S.focus = '#dd-mood'; render(); break;
    case 'open': detailSheet(id); break;
    case 'export-open': exportSheet(); break;
    // report
    case 'hs': el.parentElement.querySelector('.hs-track').scrollBy({ left: +k * 180, behavior: 'smooth' }); break;
    case 'rep-child': S.rep.childId = id; S.focus = `[data-a="rep-child"][data-id="${id}"]`; render(); break;
    // profilo
    case 'account-edit': go(() => { S.sub = { type: 'account' }; }); break;
    case 'child-edit': go(() => { S.sub = { type: 'child', id }; }); break;
    case 'child-new': go(() => { S.sub = { type: 'child', id: null }; }); break;
    case 'group-edit': { const g = groupById(id); go(() => { S.sub = { type: 'group', id, draft: { name: g.name, members: [...g.members] } }; }); break; }
    case 'group-new': go(() => { S.sub = { type: 'group', id: null, draft: { name: '', members: [] } }; }); break;
    case 'account-save': db.account.name = val('f-name').trim() || db.account.name; db.account.email = val('f-email').trim(); persist(); go(() => { S.sub = null; }); toast('✓ ' + t('save')); break;
    case 'child-save': {
      const name = val('f-name').trim(), age = Math.max(5, Math.min(14, parseInt(val('f-age'), 10) || 8));
      if (!name) { S.sub.err = t('needName').replace('melody', 'folder').replace('melodia', 'cartella'); S.sub.name = ''; S.focus = '#f-name'; render(); break; }
      const photo = S.sub.photo !== undefined ? S.sub.photo : childById(S.sub.id)?.photo || '';
      if (S.sub.id) Object.assign(childById(S.sub.id), { name, age, photo }); else db.children.push({ id: uid(), name, age, photo });
      persist(); go(() => { S.sub = null; }); break;
    }
    case 'kid-photo-rm': S.sub.name = val('f-name'); S.sub.age = val('f-age'); S.sub.photo = ''; render(); break;
    case 'child-del':
      if (await confirmDialog(t('delChildQ'), t('delYes'))) {
        const cid = S.sub.id; db.children = db.children.filter((c) => c.id !== cid);
        db.groups.forEach((g) => { g.members = g.members.filter((x) => x !== cid); }); persist(); go(() => { S.sub = null; });
      }
      break;
    case 'group-pick': {
      const d = S.sub.draft; d.name = val('f-name');
      if (d.members.includes(id)) d.members = d.members.filter((x) => x !== id);
      else if (d.members.length >= 4) { toast(t('max3')); break; } else d.members.push(id);
      S.focus = `[data-a="group-pick"][data-id="${id}"]`; render(); break;
    }
    case 'group-save': {
      const d = S.sub.draft; d.name = val('f-name').trim();
      if (!d.name) { S.sub.err = t('needName').replace('the melody', 'the group').replace('la melodia', 'il gruppo'); S.focus = '#f-name'; render(); break; }
      if (S.sub.id) Object.assign(groupById(S.sub.id), { name: d.name, members: d.members }); else db.groups.push({ id: uid(), ...d });
      persist(); go(() => { S.sub = null; }); break;
    }
    case 'group-del':
      if (await confirmDialog(t('delGroupQ'), t('delYes'))) { db.groups = db.groups.filter((g) => g.id !== S.sub.id); persist(); go(() => { S.sub = null; }); }
      break;
    case 'lang': db.settings.lang = k; setLang(k); persist(); S.focus = `[data-a="lang"][data-k="${k}"]`; render(); break;
    case 'help-toggle': S.helpOpen = !S.helpOpen; S.focus = '[data-a="help-toggle"]'; render(); break;
    case 'replay': audio.stop(); S.replay = true; S.onb = { step: 0, checked: true, tried: false, how: 0 }; go(() => {}); break;
  }
});
const val = (id) => document.getElementById(id)?.value ?? '';

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.a === 'rep-q') {
    // filtro dal vivo, senza ridisegnare la pagina (così la tastiera resta aperta)
    S.rep.q = el.value; const q = el.value.trim().toLowerCase(); let any = false;
    document.querySelectorAll('.pick [data-name]').forEach((c) => { const ok = !q || c.dataset.name.includes(q); c.hidden = !ok; any = any || ok; });
    document.getElementById('rep-nomatch').hidden = any || !q;
    el.parentElement.querySelector('.search-x').hidden = !el.value;
  }
  if (el.dataset.a === 'bpm') {
    S.home.params.bpm = +el.value; S.home.savedId = null;
    el.style.setProperty('--pct', `${((el.value - 60) / 100) * 100}%`);
    el.setAttribute('aria-valuetext', `${el.value} BPM`);
    document.getElementById('bpm-val').innerHTML = `${el.value} <small>BPM</small>`;
  }
});
document.addEventListener('change', async (e) => {
  const el = e.target, a = el.dataset.a;
  if (el.id === 'cam' && el.files?.[0]) { scan(el.files[0]); el.value = ''; }
  if (a === 'bpm') refreshPlay();
  if (a === 'kid-photo' && el.files?.[0]) {
    try { S.sub.photo = await resizePhoto(el.files[0]); } catch { toast(t('photoErr')); }
    S.sub.name = val('f-name'); S.sub.age = val('f-age'); render();
  }
  if (a === 'set-consent') {
    if (el.checked) { db.settings.consent = true; persist(); return; }
    if (await confirmDialog(t('consentOffQ'), t('turnOff'))) { audio.stop(); db.settings.consent = false; S.onb.checked = false; persist(); render(); }
    else el.checked = true;
  }
});
document.addEventListener('keydown', (e) => {
  // tastiera nel menu a tendina: frecce per muoversi, Invio/Spazio per scegliere, Esc per chiudere
  const opt = e.target.closest?.('[data-a="dd-opt"]');
  if (opt) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); chooseDD(opt.dataset.dd, opt.dataset.k); return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); (opt.nextElementSibling || opt.parentElement.firstElementChild).focus(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); (opt.previousElementSibling || opt.parentElement.lastElementChild).focus(); return; }
  }
  if (e.key === 'Escape') {
    if (S.openDD) { const id = S.openDD; S.openDD = null; S.focus = '#dd-' + id; render(); return; }
    closeSheet();
  }
});

// avvio
render();
audio.loadBank().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:' && location.hostname.endsWith('github.io')) navigator.serviceWorker.register('sw.js').catch(() => {});
