// DIMO companion app — schermate e interazioni.
import { analyze, STEPS } from './dimo-core.js';
import { t, setLang, getLang } from './i18n.js';
import { db, persist, uid, MOODS, putRec, getRec, delRec, childById, groupById, melodiesOf, whoLabel } from './store.js';
import { icon, blob, shape, swatch, facesFrame, emptyArt, thumbHTML, barChart, lineChart, hBarChart, deviceArt, INST, INST_ORDER } from './draw.js';
import * as audio from './audio.js';

const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const moodName = (m) => t('mood' + m[0].toUpperCase() + m.slice(1));
const fmtDate = (iso) => { const d = new Date(iso); return `${d.getDate()} ${t('months')[d.getMonth()]} ${d.getFullYear()}`; };
const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const emptyGrid = () => [0, 1, 2, 3].map(() => new Array(STEPS).fill(false));

const S = {
  tab: 'home',
  sub: null, // sottopagina del Profilo: {type:'account'|'child'|'group', id}
  onb: { step: 0, checked: false, pair: 'search' },
  replay: false,
  home: { phase: 'idle', reading: null, params: { bpm: 100, scale: 'pentatonic', transpose: 0 }, rec: null, recording: false, savedId: null },
  lib: { date: 'all', day: null, mood: null },
  rep: { childId: null },
  helpOpen: false,
  playPos: -1,
};
setLang(db.settings.lang);

// ================================================================ render
function render() {
  if (!db.onboarded || !db.settings.consent || S.replay) { $app.innerHTML = onboarding(); return; }
  const body = { home, library, report, profile, settings }[S.tab]();
  $app.innerHTML = `<main class="screen" id="main">${body}</main>${tabbar()}`;
  afterRender();
}
function afterRender() {
  updatePlayUI();
}

function tabbar() {
  const tabs = [['home', 'home', 'tabHome'], ['library', 'library', 'tabLibrary'], ['report', 'report', 'tabReport'], ['profile', 'profile', 'tabProfile'], ['settings', 'settings', 'tabSettings']];
  return `<nav class="tabbar" aria-label="Main">${tabs.map(([k, ic, lb], i) => `
    <button class="tab" data-a="tab" data-k="${k}" ${S.tab === k ? 'aria-current="page"' : ''}>
      <span class="ico">${blob(i + 3)}${icon(ic)}</span><span>${t(lb)}</span>
    </button>`).join('')}</nav>`;
}

// ================================================================ onboarding (3 passi)
function onboarding() {
  const step = db.onboarded && !db.settings.consent && !S.replay ? 1 : S.onb.step;
  const dots = `<div class="onb-dots" aria-label="Step ${step + 1} of 3">${[0, 1, 2].map((i) => `<span class="${i <= step ? 'on' : ''}"></span>`).join('')}</div>`;
  if (step === 0) {
    return `<section class="onb">${facesFrame(3, 5)}
      <div class="center claim stack-24">
        <img class="logo" src="assets/dimo-logo.png" alt="DIMO">
        <h1 class="title" style="font-size:76px">${t('claim')}</h1>
        <p class="lead">${t('welcomeSub')}</p>
      </div>
      <div style="position:relative;z-index:1">${dots}<button class="btn primary mk" data-a="onb-next">${t('start')}</button></div>
    </section>`;
  }
  if (step === 1) {
    const ok = S.onb.checked;
    return `<section class="onb">
      <div class="center stack-24">
        <img class="logo sm" src="assets/dimo-logo.png" alt="DIMO">
        <h1 class="title">${t('consentTitle')}</h1>
        <p class="lead">${t('consentText')}</p>
        <button class="check mk" role="checkbox" aria-checked="${ok}" data-a="consent-check">
          <span class="box mk">${icon('check')}</span><span class="p">${t('consentCheck')}</span>
        </button>
        <p class="small">${t('consentNote')}</p>
      </div>
      ${dots}<button class="btn primary mk" data-a="consent-ok" ${ok ? '' : 'disabled aria-disabled="true"'}>${t('agree')}</button>
    </section>`;
  }
  const p = S.onb.pair;
  return `<section class="onb">
    <div class="center stack-24" style="text-align:center">
      <h1 class="title">${t('pairTitle')}</h1>
      ${deviceArt(p === 'paired')}
      <p class="lead">${p === 'search' ? t('searching') : p === 'found' ? t('found') : t('paired')}</p>
      ${p === 'search' ? `<svg class="spinner" viewBox="0 0 40 40" aria-hidden="true"><path d="M20 4a16 16 0 1 1-15 10" fill="none" stroke="#141414" stroke-width="4" stroke-linecap="round" filter="url(#marker)"/></svg>` : ''}
      <p class="small">${t('pairText')}</p>
    </div>
    ${dots}
    ${p === 'found' ? `<button class="btn primary mk" data-a="pair-do">${t('pairBtn')}</button>` : ''}
    ${p === 'paired' ? `<button class="btn primary mk" data-a="onb-finish">${t('letsGo')}</button>` : ''}
    <button class="link" style="align-self:center" data-a="onb-skip">${t('pairSkip')}</button>
  </section>`;
}
function startPairSearch() {
  S.onb.pair = 'search';
  setTimeout(() => { if (S.onb.pair === 'search') { S.onb.pair = 'found'; render(); } }, 1800);
}

// ================================================================ HOME
function home() {
  const H = S.home, paired = db.settings.paired;
  const status = `<div class="status mk thin">
      <span class="dot ${paired ? 'on' : ''}"></span>
      <div class="grow"><div class="caption">DIMO · ${paired ? t('connected') : t('notPaired')}</div>
      <div class="small">${paired ? t('sheetIn') : t('noSheet')}</div></div>
      ${paired ? icon('device') : `<button class="btn mk small-btn" data-a="pair-quick">${t('pairNow')}</button>`}
    </div>`;
  const head = `<div class="row between"><h1 class="title sm">${t('homeTitle').replace('<br>', ' ')}</h1></div>`;
  if (H.phase !== 'result') {
    const box = H.phase === 'scanning'
      ? `<div class="frame mk"><div class="scanline"></div>${H.preview ? `<img class="drawing" src="${H.preview}" alt="">` : ''}<div class="scanning-label"><span>${t('scanning')}</span></div></div>`
      : `<div class="frame mk"><div class="waiting"><svg viewBox="0 0 24 24" width="56" height="56" aria-hidden="true" class="i">${'<path d="M3.6 8V4.2h3.8M16.6 4.2h3.8V8M20.4 16v3.8h-3.8M7.4 19.8H3.6V16"/><path d="M7 14c2-4 3 1 5-2s3 1 5-1"/>'}</svg><h2 class="h2">${t('waiting')}</h2><p class="p">${t('waitingSub')}</p></div></div>`;
    return `<div class="stack">${head}${status}${box}
      <button class="btn primary mk" data-a="scan-device" ${H.phase === 'scanning' || !paired ? 'disabled' : ''}>${icon('scan')}${t('scanDevice')}</button>
      <button class="btn mk" data-a="scan-phone" ${H.phase === 'scanning' ? 'disabled' : ''}>${icon('camera')}${t('usePhone')}</button>
      <input type="file" id="cam" accept="image/*" capture="environment" hidden>
    </div>`;
  }
  return homeResult(status);
}

function homeResult(status) {
  const H = S.home, R = H.reading, p = H.params;
  const playing = audio.isPlaying('home');
  const colorsRow = INST_ORDER.map((i) => `<span class="read-chip mk ${R.colors[i] ? '' : 'off'}">${swatch(INST[i].hex, R.colors[i])}${t('inst')[i]}</span>`).join('');
  const shapesRow = [0, 1, 2, 3].map((k) => `<span class="read-chip mk ${R.shapeKinds[k] ? '' : 'off'}">${shape(k, { cls: 'sw', fill: R.shapeKinds[k] ? 'var(--ink)' : 'none', stroke: R.shapeKinds[k] ? 'var(--ink)' : '#cfcdc7' })}${t('drums')[k]}</span>`).join('');
  return `<div class="stack">
    ${status}
    <h1 class="title sm">${t('yourMelody')}</h1>
    ${R.warning ? `<p class="small">${R.warning}</p>` : ''}
    <div>
      <div class="melody-frame mk thin">${R.thumb ? `<img src="${R.thumb}" alt="">` : thumbHTML({ id: 'x', cols: R.cols, grid: H.grid })}${notesOverlay(R.cols)}</div>
      <div class="axis-hint"><span>${t('timeLbl')}</span><span>${t('highLbl')}</span></div>
    </div>
    <div class="readings"><h2 class="h3">${t('colorsLbl')}</h2><div class="chips">${colorsRow}</div></div>
    <div class="readings"><h2 class="h3">${t('shapesLbl')}</h2><div class="chips">${shapesRow}</div></div>
    <div><h2 class="h2">${t('drumTitle')}</h2>${matrixHTML(H.grid)}<p class="matrix-note">${t('shapeHint')}</p></div>
    <button class="btn primary mk" data-a="preview">${icon(playing ? 'stop' : 'play')}<span>${playing ? t('stopPlay') : t('preview')}</span></button>
    <div class="ctl"><div class="row between"><span class="caption">${t('speed')}</span><span class="h2" style="font-size:26px">${p.bpm} <span class="small">BPM</span></span></div>
      <input class="range" type="range" min="60" max="160" step="5" value="${p.bpm}" data-a="bpm" aria-label="${t('speed')}">
      <div class="range-labels"><span>${t('slow')}</span><span>${t('fast')}</span></div></div>
    <div class="ctl"><span class="caption">${t('scale')}</span>
      <div class="seg">${['pentatonic', 'major', 'minor'].map((s) => `<button class="mk" aria-pressed="${p.scale === s}" data-a="scale" data-k="${s}">${t(s)}</button>`).join('')}</div></div>
    <div class="ctl"><div class="row between"><span class="caption">${t('transpose')}</span>
      <div class="stepper"><button class="icon-btn mk" data-a="tr" data-k="-1" aria-label="−">${icon('minus')}</button>
      <output>${p.transpose > 0 ? '+' + p.transpose : p.transpose}</output>
      <button class="icon-btn mk" data-a="tr" data-k="1" aria-label="+">${icon('plus')}</button></div></div></div>
    <div class="big-actions">
      <button class="btn mk ${H.recording ? 'rec-on' : ''}" data-a="rec"><span class="rec-dot"></span>${H.recording ? t('recStop') : t('rec')}</button>
      <button class="btn primary mk" data-a="save-open" ${H.savedId ? 'disabled' : ''}>${icon('save')}${H.savedId ? t('saved').split(' ')[0] : t('saveIt')}</button>
    </div>
    ${H.rec && !H.recording ? `<p class="small" style="text-align:center">✓ ${t('recDone')}</p>` : ''}
    <button class="btn mk" data-a="scan-another">${icon('scan')}${t('scanAnother')}</button>
    <input type="file" id="cam" accept="image/*" capture="environment" hidden>
  </div>`;
}
function notesOverlay(cols) {
  const dots = [];
  cols.forEach((c, i) => c.forEach((n) => {
    const x = ((6 + ((i + 0.5) / 64) * 285) / 297) * 100, y = ((6 + (1 - n[1] / 100) * 198) / 210) * 100;
    dots.push(`<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="1.1" fill="${INST[n[0]].hex}" stroke="#fff" stroke-width="0.35"/>`);
  }));
  return `<svg class="notes" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${dots.join('')}<rect id="melody-bar" x="-2" y="0" width="0.9" height="100" fill="#141414"/></svg>`;
}
function matrixHTML(grid) {
  const steps = Array.from({ length: STEPS }, (_, s) => `<span class="${s % 4 === 0 ? 'beat' : ''}">${s + 1}</span>`).join('');
  const lanes = grid.map((row, r) => `<div class="lane"><div class="lane-name">${shape(r, { fill: 'var(--ink)' })}${t('drums')[r]}</div>
    <div class="cells">${row.map((on, s) => `<button class="cell ${on ? 'on' : ''} ${s % 4 === 0 ? 'beat' : ''}" data-a="cell" data-r="${r}" data-s="${s}" role="switch" aria-checked="${on}" aria-label="${t('drums')[r]} ${s + 1}">
      <span class="box">${on ? shape(r, { fill: 'var(--ink)' }) : ''}</span></button>`).join('')}</div></div>`).join('');
  return `<div class="matrix"><div class="steps" aria-hidden="true">${steps}</div><div class="grid-wrap">${lanes}<div class="playbar" id="playbar" style="left:-10px"></div></div></div>`;
}

/** aggiorna barra che scorre e celle illuminate senza ridisegnare la schermata */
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
  if (mbar) mbar.setAttribute('x', pos < 0 ? -2 : (6 + pos * 285) / 297 * 100);
}

// ---------- lettura della foto
async function imageToPixels(srcBlobOrUrl) {
  const img = new Image();
  const url = typeof srcBlobOrUrl === 'string' ? srcBlobOrUrl : URL.createObjectURL(srcBlobOrUrl);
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
    const wait = 1800 - (performance.now() - t0); // la linea scorre almeno un po': si vede che legge
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    const cols = audio.fromCore(a.cols);
    const notes = cols.reduce((n, c) => n + c.length, 0);
    H.reading = { cols, colors: a.colors, shapeKinds: a.shapeKinds, thumb: rgbaToDataURL(a.rectified), warning: !a.foundSheet ? t('noSheetFound') : notes === 0 ? t('noNotes') : '' };
    H.grid = a.grid;
    H.phase = 'result';
  } catch (e) {
    console.error(e); H.phase = 'idle'; toast(String(e.message || e));
  }
  render();
  window.scrollTo(0, 0);
}
function currentMelody() {
  const H = S.home;
  return { id: 'home', cols: H.reading.cols, grid: H.grid, params: H.params };
}
async function refreshPlay() { if (audio.isPlaying('home')) await audio.play(currentMelody(), 'home', onPos); }
function onPos(p) { S.playPos = p; updatePlayUI(); }

// ================================================================ LIBRARY
function filteredMelodies() {
  const L = S.lib, now = Date.now();
  return db.melodies.filter((m) => {
    const d = new Date(m.date);
    if (L.date === 'last7' && now - d > 7 * 86400000) return false;
    if (L.date === 'older' && now - d <= 7 * 86400000) return false;
    if (L.date === 'day' && dayKey(d) !== L.day) return false;
    if (L.mood && m.mood !== L.mood) return false;
    return true;
  }).sort((a, b) => new Date(b.date) - new Date(a.date));
}
function library() {
  const L = S.lib, list = filteredMelodies();
  const dateChips = L.date === 'day'
    ? `<button class="chip mk removable" data-a="day-clear" aria-label="Remove date filter">${icon('calendar')}${fmtDate(L.day + 'T12:00')}${icon('close')}</button>`
    : ['all', 'last7', 'older'].map((k) => `<button class="chip mk" aria-pressed="${L.date === k}" data-a="date" data-k="${k}">${t(k)}</button>`).join('')
      + `<button class="chip mk" data-a="cal-open" aria-label="${t('calTitle')}">${icon('calendar')}</button>`;
  const moodChips = MOODS.map((m) => `<button class="chip mk" aria-pressed="${L.mood === m}" data-a="mood" data-k="${m}">${moodName(m)}</button>`).join('');
  const items = list.map((m) => `<button class="item mk" data-a="open" data-id="${m.id}">
      <span class="thumb">${thumbHTML(m)}</span>
      <span class="grow"><span class="name">${esc(m.name)}</span><br><span class="meta">${fmtDate(m.date)} · ${esc(whoLabel(m))}</span><br><span class="mood">${moodName(m.mood)}</span></span>
    </button>`).join('');
  const empty = `<div class="empty stack">${emptyArt(L.date === 'day' ? 11 : 21)}<h2 class="h2">${L.date === 'day' ? t('emptyDay') : t('emptyList')}</h2><p class="p">${t('emptyHint')}</p></div>`;
  return `<div class="stack">
    <div class="row between"><h1 class="title">${t('libTitle')}</h1><button class="btn mk small-btn" data-a="export-open">${icon('export')}${t('exportPdf')}</button></div>
    <div class="filters" role="group" aria-label="Date">${dateChips}</div>
    <div class="filters" role="group" aria-label="${t('moodLbl')}" style="margin-top:0">${moodChips}</div>
    <h2 class="h3">${t('allDrawings')} · ${list.length}</h2>
    <div class="list">${list.length ? items : empty}</div>
  </div>`;
}

// ================================================================ REPORT
function report() {
  if (!db.children.length) return `<div class="stack"><h1 class="title">${t('repTitle')}</h1><div class="empty">${emptyArt(5)}<p class="lead">${t('noChildren')}</p></div></div>`;
  if (!childById(S.rep.childId)) S.rep.childId = db.children[0].id;
  const id = S.rep.childId, ms = melodiesOf(id);
  const now = new Date(), months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push([d.getFullYear(), d.getMonth()]); }
  const inMonth = (m, [y, mo]) => { const d = new Date(m.date); return d.getFullYear() === y && d.getMonth() === mo; };
  const perMonth = months.map((mo) => ms.filter((m) => inMonth(m, mo)).length);
  const variety = months.map((mo) => {
    const set = new Set();
    ms.filter((m) => inMonth(m, mo)).forEach((m) => { m.cols.forEach((c) => c.forEach((n) => set.add('i' + n[0]))); m.grid.forEach((row, k) => row.some(Boolean) && set.add('d' + k)); });
    return set.size;
  });
  const instUse = INST_ORDER.map((i) => ({ label: t('inst')[i], color: INST[i].hex, value: ms.filter((m) => m.cols.some((c) => c.some((n) => n[0] === i))).length }));
  const labels = months.map(([, mo]) => t('months')[mo]);
  return `<div class="stack-24">
    <h1 class="title">${t('repTitle')}</h1>
    <div class="filters" role="tablist">${db.children.map((c) => `<button class="chip mk" role="tab" aria-selected="${c.id === id}" aria-pressed="${c.id === id}" data-a="rep-child" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
    <section class="stack-8"><h2 class="h2">${t('perMonth')}</h2>${barChart(labels, perMonth)}</section>
    <section class="stack-8"><h2 class="h2">${t('variety')}</h2>${lineChart(labels, variety)}<p class="small">${t('colorsLbl')} + ${t('shapesLbl').toLowerCase()} · max 9</p></section>
    <section class="stack-8"><h2 class="h2">${t('instUse')}</h2>${hBarChart(instUse)}</section>
  </div>`;
}

// ================================================================ PROFILE
function profile() {
  const sub = S.sub;
  if (sub?.type === 'account') return accountForm();
  if (sub?.type === 'child') return childForm(sub.id);
  if (sub?.type === 'group') return groupForm(sub.id);
  const a = db.account;
  const kids = db.children.map((c) => `<button class="list-row mk" data-a="child-edit" data-id="${c.id}">
      <span class="avatar sm mk thin">${esc(c.name[0] || '?')}</span>
      <span class="grow"><span class="t">${esc(c.name)}</span><br><span class="s">${c.age} ${t('years')} · ${melodiesOf(c.id).length} ${t('melodies')}</span></span>${icon('chevron', 'chev')}</button>`).join('');
  const groups = db.groups.map((g) => {
    const names = g.members.map((id) => childById(id)?.name).filter(Boolean).join(', ') || '—';
    const n = db.melodies.filter((m) => m.groupId === g.id).length;
    return `<button class="list-row mk" data-a="group-edit" data-id="${g.id}"><span class="grow"><span class="t">${esc(g.name)}</span><br><span class="s">${esc(names)} · ${n} ${t('shared')}</span></span>${icon('chevron', 'chev')}</button>`;
  }).join('');
  return `<div class="stack-24">
    <h1 class="title">${t('profTitle')}</h1>
    <div class="card mk stack">
      <div class="row"><span class="avatar mk fill-yellow">${esc(a.name.replace(/^(Ms\.|Mr\.|Mrs\.)\s*/i, '')[0] || '?')}</span>
      <div class="grow"><div class="h2" style="font-size:26px">${esc(a.name)}</div><div class="small">${esc(a.email)} · ${t('teacher')}</div></div></div>
      <button class="btn mk" data-a="account-edit">${t('modify')}</button>
    </div>
    <section class="stack-8"><h2 class="h2">${t('childrenTitle')}</h2>${kids}
      <button class="btn mk" data-a="child-new">${icon('plus')}${t('addChild')}</button></section>
    <section class="stack-8"><h2 class="h2">${t('groupsTitle')}</h2><p class="small">${t('groupsSub')}</p>${groups}
      <button class="btn mk" data-a="group-new">${icon('plus')}${t('newGroup')}</button></section>
  </div>`;
}
const topbar = (title) => `<div class="topbar"><button class="icon-btn" data-a="sub-back" aria-label="${t('back')}">${icon('left')}</button><h1 class="h2">${title}</h1></div>`;
const field = (id, label, value, type = 'text', ph = '') => `<div class="field"><label for="${id}">${label}</label><div class="input-wrap mk"><input class="input" id="${id}" type="${type}" value="${esc(value)}" placeholder="${esc(ph)}" ${type === 'number' ? 'inputmode="numeric" min="5" max="14"' : ''}></div></div>`;
function accountForm() {
  return `<div class="stack-24">${topbar(t('modify'))}${field('f-name', t('nameLbl'), db.account.name)}${field('f-email', t('email'), db.account.email, 'email')}
    <button class="btn primary mk" data-a="account-save">${t('save')}</button></div>`;
}
function childForm(id) {
  const c = childById(id) || { name: '', age: 8 };
  return `<div class="stack-24">${topbar(id ? t('childTitle') : t('newChild'))}${field('f-name', t('nameLbl'), c.name)}${field('f-age', t('ageLbl'), c.age, 'number')}
    <button class="btn primary mk" data-a="child-save">${t('save')}</button>
    ${id ? `<button class="btn mk" data-a="child-del">${icon('trash')}${t('delChild')}</button>` : ''}</div>`;
}
function groupForm(id) {
  const g = S.sub.draft;
  return `<div class="stack-24">${topbar(id ? t('groupTitle') : t('newGroup'))}${field('f-name', t('groupName'), g.name)}
    <div class="field"><label>${t('members')} · ${g.members.length}/3</label><p class="small">${t('pickKids')}</p>
    <div class="pick">${db.children.map((c) => `<button class="chip mk" aria-pressed="${g.members.includes(c.id)}" data-a="group-pick" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div></div>
    <button class="btn primary mk" data-a="group-save">${t('save')}</button>
    ${id ? `<button class="btn mk" data-a="group-del">${icon('trash')}${t('delGroup')}</button>` : ''}</div>`;
}

// ================================================================ SETTINGS (stile iPhone)
const sw = (a, on, label) => `<label class="switch"><input type="checkbox" role="switch" data-a="${a}" ${on ? 'checked' : ''} aria-label="${label}"><span class="track mk"></span><span class="knob"></span></label>`;
function settings() {
  const s = db.settings;
  return `<div>
    <h1 class="title">${t('setTitle')}</h1>
    <h2 class="group-title">${t('device')}</h2>
    <div class="group mk thin"><div class="set-row"><span class="t">${t('pairRow')}<span class="s">${s.paired ? t('connected') : t('notPaired')}</span></span>${sw('set-pair', s.paired, t('pairRow'))}</div></div>
    <h2 class="group-title">${t('privacy')}</h2>
    <div class="group mk thin"><div class="set-row"><span class="t">${t('consentRow')}</span>${sw('set-consent', s.consent, t('consentRow'))}</div>
      <div class="set-row note">${t('privacyNote')}</div></div>
    <h2 class="group-title">${t('langSound')}</h2>
    <div class="group mk thin">
      <div class="set-row"><span class="t">${t('language')}</span><div class="seg" style="width:140px">${['en', 'it'].map((l) => `<button class="mk" aria-pressed="${getLang() === l}" data-a="lang" data-k="${l}">${l.toUpperCase()}</button>`).join('')}</div></div>
      <div class="set-row"><span class="t">${t('sound')}</span>${sw('set-sound', s.sound, t('sound'))}</div>
      <div class="set-row"><span class="t" style="flex:none;width:72px">${t('volume')}</span><input class="range" type="range" min="0" max="1" step="0.05" value="${s.volume}" data-a="set-vol" aria-label="${t('volume')}" ${s.sound ? '' : 'disabled'}></div>
    </div>
    <h2 class="group-title">${t('help')}</h2>
    <div class="group mk thin">
      <div class="set-row"><button class="expand" data-a="help-toggle" aria-expanded="${S.helpOpen}">${t('helpRow')}${icon(S.helpOpen ? 'up' : 'down', 'chev')}</button></div>
      ${S.helpOpen ? `<div class="help-body"><ol>${t('helpItems').map((x) => `<li>${x}</li>`).join('')}</ol></div>` : ''}
      <div class="set-row"><span class="t">${t('replayRow')}</span><button class="btn mk small-btn" data-a="replay">${t('replay')}</button></div>
    </div>
    <p class="small" style="text-align:center;margin-top:24px"><img src="assets/dimo-logo.png" alt="DIMO" style="width:72px"><br>v1.0</p>
  </div>`;
}

// ================================================================ pannelli dal basso, dialoghi, avvisi
function openSheet(html, onClick) {
  closeSheet();
  const bd = document.createElement('div');
  bd.className = 'sheet-backdrop'; bd.id = 'sheet';
  bd.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grabber"></div>${html}</div>`;
  bd.addEventListener('click', (e) => {
    if (e.target === bd) return closeSheet();
    const el = e.target.closest('[data-s]');
    if (el) onClick(el.dataset.s, el, bd);
  });
  document.body.appendChild(bd);
  bd.querySelector('button, input')?.focus({ preventScroll: true });
}
function closeSheet() { document.getElementById('sheet')?.remove(); }
function confirmDialog(text, yes) {
  return new Promise((res) => {
    const bd = document.createElement('div');
    bd.className = 'sheet-backdrop'; bd.style.alignItems = 'center'; bd.style.zIndex = 70;
    bd.innerHTML = `<div class="dialog stack" role="alertdialog" aria-modal="true"><p class="lead">${text}</p>
      <div class="big-actions"><button class="btn mk" data-r="0">${t('cancel')}</button><button class="btn primary mk" data-r="1">${yes}</button></div></div>`;
    bd.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b || e.target === bd) { bd.remove(); res(b?.dataset.r === '1'); } });
    document.body.appendChild(bd);
    bd.querySelector('[data-r="0"]').focus();
  });
}
let toastT = 0;
function toast(msg) {
  document.querySelector('.toast')?.remove();
  const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.textContent = msg;
  document.body.appendChild(el); clearTimeout(toastT); toastT = setTimeout(() => el.remove(), 2200);
}

// ---------- Salva
function saveSheet() {
  const draft = { name: '', who: null, mood: 'happy', word: '' };
  const html = () => `<div class="stack"><h2 class="title sm">${t('saveTitle')}</h2>
    ${field('s-name', t('nameLbl'), draft.name, 'text', t('namePh'))}
    <div class="field"><label>${t('whoLbl')}</label><div class="pick">
      ${db.children.map((c) => `<button class="chip mk" data-s="who" data-id="c:${c.id}" aria-pressed="${draft.who === 'c:' + c.id}">${esc(c.name)}</button>`).join('')}
      ${db.groups.map((g) => `<button class="chip mk" data-s="who" data-id="g:${g.id}" aria-pressed="${draft.who === 'g:' + g.id}">${esc(g.name)}</button>`).join('')}</div></div>
    <div class="field"><label>${t('moodLbl')}</label><div class="pick">${MOODS.map((m) => `<button class="chip mk" data-s="mood" data-k="${m}" aria-pressed="${draft.mood === m}">${moodName(m)}</button>`).join('')}</div></div>
    ${field('s-word', t('wordLbl'), draft.word, 'text', t('wordPh'))}
    <button class="btn primary mk" data-s="save">${icon('save')}${t('saveBtn')}</button></div>`;
  const keep = (bd) => { draft.name = bd.querySelector('#s-name').value; draft.word = bd.querySelector('#s-word').value; };
  const redraw = (bd) => { bd.querySelector('.sheet').innerHTML = `<div class="grabber"></div>${html()}`; };
  openSheet(html(), async (a, el, bd) => {
    keep(bd);
    if (a === 'who') { draft.who = el.dataset.id; redraw(bd); }
    if (a === 'mood') { draft.mood = el.dataset.k; redraw(bd); }
    if (a === 'save') {
      if (!draft.name.trim()) return toast(t('needName'));
      if (!draft.who) return toast(t('needWho'));
      const H = S.home, [kind, id] = draft.who.split(':');
      const m = {
        id: uid(), name: draft.name.trim(), word: draft.word.trim(), mood: draft.mood, date: new Date().toISOString(),
        childIds: kind === 'g' ? [...groupById(id).members] : [id], groupId: kind === 'g' ? id : null,
        cols: H.reading.cols, grid: H.grid.map((r) => [...r]), params: { ...H.params }, thumb: H.reading.thumb, hasRec: !!H.rec,
      };
      if (H.rec) await putRec(m.id, H.rec);
      db.melodies.unshift(m); persist();
      H.savedId = m.id; closeSheet(); toast(t('saved')); render();
    }
  });
}

// ---------- Export PDF
function exportSheet() {
  openSheet(`<div class="stack"><h2 class="title sm">${t('exportTitle')}</h2>
    <button class="option mk" data-s="both">${icon('export')}<span>${t('expBoth')}<small>${t('expBothSub')}</small></span></button>
    <button class="option mk" data-s="draw">${icon('library')}<span>${t('expDraw')}<small>${t('expDrawSub')}</small></span></button>
    <button class="option mk" data-s="sound">${icon('play')}<span>${t('expSound')}<small>${t('expSoundSub')}</small></span></button></div>`, (kind) => {
    closeSheet();
    const list = filteredMelodies();
    const gridTxt = (g) => g.map((row, k) => t('drums')[k].padEnd(11) + row.map((v) => (v ? '■' : '·')).join(' ')).join('\n');
    const instTxt = (m) => INST_ORDER.filter((i) => m.cols.some((c) => c.some((n) => n[0] === i))).map((i) => t('inst')[i]).join(', ') || '—';
    const items = list.map((m) => {
      const head = `<h2>${esc(m.name)}</h2><p>${fmtDate(m.date)} · ${esc(whoLabel(m))} · ${moodName(m.mood)}${m.word ? ` · “${esc(m.word)}”` : ''}</p>`;
      const sound = `<p>${t('colorsLbl')}: ${instTxt(m)}<br>${t('speed')}: ${m.params.bpm} BPM · ${t('scale')}: ${t(m.params.scale)} · ${t('transpose')}: ${m.params.transpose || 0}</p><div class="p-grid">${gridTxt(m.grid)}</div>`;
      if (kind === 'draw') return `<div class="p-item only-draw"><div class="p-thumb">${thumbHTML(m)}</div>${head}</div>`;
      if (kind === 'sound') return `<div class="p-item only-sound"><div>${head}${sound}</div></div>`;
      return `<div class="p-item"><div class="p-thumb">${thumbHTML(m)}</div><div>${head}${sound}</div></div>`;
    }).join('');
    const title = { both: t('expBoth'), draw: t('expDraw'), sound: t('expSound') }[kind];
    document.getElementById('print-area').innerHTML = `<h1>DIMO · ${title}</h1><p>${db.account.name} · ${fmtDate(new Date().toISOString())} · ${list.length} ${t('melodies')}</p>${items}`;
    setTimeout(() => window.print(), 100);
  });
}

// ---------- calendario
function calendarSheet() {
  const has = new Set(db.melodies.map((m) => dayKey(new Date(m.date))));
  let cur = S.lib.day ? new Date(S.lib.day + 'T12:00') : new Date();
  let y = cur.getFullYear(), mo = cur.getMonth();
  const html = () => {
    const first = new Date(y, mo, 1), lead = (first.getDay() + 6) % 7, days = new Date(y, mo + 1, 0).getDate(), today = dayKey(new Date());
    const cells = [];
    for (let i = 0; i < lead; i++) cells.push('<span class="day blank"></span>');
    for (let d = 1; d <= days; d++) {
      const k = dayKey(new Date(y, mo, d));
      cells.push(`<button class="day mk no-line ${k === today ? 'today' : ''}" data-s="day" data-k="${k}" aria-pressed="${S.lib.day === k}" aria-label="${d} ${t('monthsLong')[mo]}${has.has(k) ? ' •' : ''}">${d}${has.has(k) ? '<span class="d"></span>' : ''}</button>`);
    }
    return `<div class="stack"><div class="cal-head"><button class="icon-btn mk" data-s="prev" aria-label="Previous month">${icon('left')}</button>
      <h2 class="h2">${t('monthsLong')[mo]} ${y}</h2><button class="icon-btn mk" data-s="next" aria-label="Next month">${icon('right')}</button></div>
      <div class="cal-grid">${t('wd').map((w) => `<span class="wd">${w}</span>`).join('')}${cells.join('')}</div></div>`;
  };
  openSheet(html(), (a, el, bd) => {
    if (a === 'prev' || a === 'next') {
      mo += a === 'prev' ? -1 : 1; if (mo < 0) { mo = 11; y--; } if (mo > 11) { mo = 0; y++; }
      bd.querySelector('.sheet').innerHTML = `<div class="grabber"></div>${html()}`;
    }
    if (a === 'day') { S.lib.date = 'day'; S.lib.day = el.dataset.k; closeSheet(); render(); }
  });
}

// ---------- scheda della melodia
async function detailSheet(id) {
  const m = db.melodies.find((x) => x.id === id);
  if (!m) return;
  const rec = await getRec(m.id);
  let playingHere = false, recAudio = null;
  const html = () => `<div class="stack">
    <div class="detail-thumb">${thumbHTML(m)}</div>
    <div class="row between"><h2 class="title sm" style="color:var(--ink);filter:none">${esc(m.name)}</h2><span class="mood">${moodName(m.mood)}</span></div>
    <p class="small">${fmtDate(m.date)} · ${t('by')} ${esc(whoLabel(m))} · ${m.params.bpm} BPM · ${t(m.params.scale)}</p>
    ${m.word ? `<div><p class="h3">${t('wordBack')}</p><p class="word">“${esc(m.word)}”</p></div>` : ''}
    <div class="actions3">
      <button class="btn primary mk" data-s="play">${icon(playingHere ? 'stop' : 'play')}${playingHere ? t('stopPlay') : t('play')}</button>
      <button class="btn mk" data-s="share">${icon('share')}${t('share')}</button>
      <button class="btn mk" data-s="del">${icon('trash')}${t('del')}</button>
    </div></div>`;
  const stopHere = () => { audio.stop(); recAudio?.pause(); playingHere = false; };
  openSheet(html(), async (a, el, bd) => {
    if (a === 'play') {
      if (playingHere) stopHere();
      else {
        audio.audioCtx();
        if (rec) { recAudio = audio.playBlob(rec); recAudio.onended = () => { playingHere = false; redraw(); }; } else await audio.play(m, 'lib-' + m.id, () => {});
        playingHere = true;
      }
      redraw();
    }
    if (a === 'share') {
      try {
        const file = rec ? new File([rec], `${m.name}.webm`, { type: rec.type }) : await audio.wavFile(m);
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: m.name, text: t('shareText') });
        else { const u = URL.createObjectURL(file); const l = document.createElement('a'); l.href = u; l.download = file.name; l.click(); }
      } catch (e) { if (e.name !== 'AbortError') toast(String(e.message || e)); }
    }
    if (a === 'del' && await confirmDialog(t('delQ'), t('delYes'))) {
      stopHere(); db.melodies = db.melodies.filter((x) => x.id !== m.id); delRec(m.id); persist(); closeSheet(); render();
    }
    function redraw() { if (document.getElementById('sheet') === bd) bd.querySelector('.sheet').innerHTML = `<div class="grabber"></div>${html()}`; }
  });
  const obs = new MutationObserver(() => { if (!document.getElementById('sheet')) { stopHere(); obs.disconnect(); } });
  obs.observe(document.body, { childList: true });
}

// ================================================================ eventi
document.addEventListener('click', async (e) => {
  const el = e.target.closest('[data-a]');
  if (!el || el.closest('#sheet')) return;
  const a = el.dataset.a, k = el.dataset.k, id = el.dataset.id, H = S.home;
  switch (a) {
    // onboarding
    case 'onb-next': S.onb.step = 1; render(); break;
    case 'consent-check': S.onb.checked = !S.onb.checked; render(); break;
    case 'consent-ok':
      if (!S.onb.checked) return;
      db.settings.consent = true; persist();
      if (db.onboarded && !S.replay) { render(); break; }
      S.onb.step = 2; startPairSearch(); render(); break;
    case 'pair-do': S.onb.pair = 'paired'; db.settings.paired = true; persist(); render(); break;
    case 'onb-skip': case 'onb-finish':
      db.onboarded = true; persist(); S.replay = false; S.onb = { step: 0, checked: false, pair: 'search' }; S.tab = 'home'; render(); break;
    // tab
    case 'tab': audio.stop(); S.playPos = -1; S.tab = k; S.sub = null; render(); window.scrollTo(0, 0); break;
    // home
    case 'pair-quick': db.settings.paired = true; persist(); toast(t('paired')); render(); break;
    case 'scan-device': audio.audioCtx(); scan('assets/sample-drawing.jpg'); break;
    case 'scan-phone': audio.audioCtx(); document.getElementById('cam')?.click(); break;
    case 'scan-another': audio.stop(); S.playPos = -1; Object.assign(H, { phase: 'idle', reading: null, rec: null, recording: false, savedId: null }); render(); window.scrollTo(0, 0); break;
    case 'cell': {
      const r = +el.dataset.r, s = +el.dataset.s, row = H.grid[r];
      if (!row[s] && row.filter(Boolean).length >= 3) { toast(t('maxMarks')); break; }
      row[s] = !row[s]; H.savedId = null; render(); refreshPlay(); break;
    }
    case 'preview':
      if (audio.isPlaying('home')) { audio.stop(); S.playPos = -1; render(); }
      else { el.disabled = true; await audio.play(currentMelody(), 'home', onPos); render(); }
      break;
    case 'scale': H.params.scale = k; H.savedId = null; render(); refreshPlay(); break;
    case 'tr': H.params.transpose = Math.max(-6, Math.min(6, H.params.transpose + +k)); H.savedId = null; render(); refreshPlay(); break;
    case 'rec':
      if (!H.recording) {
        if (!audio.isPlaying('home')) await audio.play(currentMelody(), 'home', onPos);
        if (!audio.recStart()) { toast('REC not supported here'); break; }
        H.recording = true; render();
      } else { H.rec = await audio.recStop(); H.recording = false; render(); toast(t('recDone')); }
      break;
    case 'save-open': if (H.recording) { H.rec = await audio.recStop(); H.recording = false; } saveSheet(); break;
    // library
    case 'date': S.lib.date = k; S.lib.day = null; render(); break;
    case 'day-clear': S.lib.date = 'all'; S.lib.day = null; render(); break;
    case 'cal-open': calendarSheet(); break;
    case 'mood': S.lib.mood = S.lib.mood === k ? null : k; render(); break;
    case 'open': detailSheet(id); break;
    case 'export-open': exportSheet(); break;
    // report
    case 'rep-child': S.rep.childId = id; render(); break;
    // profile
    case 'account-edit': S.sub = { type: 'account' }; render(); break;
    case 'child-edit': S.sub = { type: 'child', id }; render(); break;
    case 'child-new': S.sub = { type: 'child', id: null }; render(); break;
    case 'group-edit': { const g = groupById(id); S.sub = { type: 'group', id, draft: { name: g.name, members: [...g.members] } }; render(); break; }
    case 'group-new': S.sub = { type: 'group', id: null, draft: { name: '', members: [] } }; render(); break;
    case 'sub-back': S.sub = null; render(); break;
    case 'account-save': db.account.name = val('f-name') || db.account.name; db.account.email = val('f-email'); persist(); S.sub = null; render(); break;
    case 'child-save': {
      const name = val('f-name').trim(), age = Math.max(5, Math.min(14, parseInt(val('f-age'), 10) || 8));
      if (!name) return toast(t('needName'));
      if (S.sub.id) Object.assign(childById(S.sub.id), { name, age }); else db.children.push({ id: uid(), name, age });
      persist(); S.sub = null; render(); break;
    }
    case 'child-del':
      if (await confirmDialog(t('delChildQ'), t('delYes'))) {
        const cid = S.sub.id; db.children = db.children.filter((c) => c.id !== cid);
        db.groups.forEach((g) => { g.members = g.members.filter((x) => x !== cid); }); persist(); S.sub = null; render();
      }
      break;
    case 'group-pick': {
      const d = S.sub.draft; d.name = val('f-name');
      if (d.members.includes(id)) d.members = d.members.filter((x) => x !== id);
      else if (d.members.length >= 3) { toast(t('max3')); break; } else d.members.push(id);
      render(); break;
    }
    case 'group-save': {
      const d = S.sub.draft; d.name = val('f-name').trim();
      if (!d.name) return toast(t('needName'));
      if (S.sub.id) Object.assign(groupById(S.sub.id), { name: d.name, members: d.members }); else db.groups.push({ id: uid(), ...d });
      persist(); S.sub = null; render(); break;
    }
    case 'group-del':
      if (await confirmDialog(t('delGroupQ'), t('delYes'))) { db.groups = db.groups.filter((g) => g.id !== S.sub.id); persist(); S.sub = null; render(); }
      break;
    // settings
    case 'lang': db.settings.lang = k; setLang(k); persist(); render(); break;
    case 'help-toggle': S.helpOpen = !S.helpOpen; render(); break;
    case 'replay': audio.stop(); S.replay = true; S.onb = { step: 0, checked: true, pair: 'search' }; render(); window.scrollTo(0, 0); break;
  }
});
const val = (id) => document.getElementById(id)?.value ?? '';

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.a === 'bpm') { S.home.params.bpm = +el.value; S.home.savedId = null; const h = el.closest('.ctl').querySelector('.h2'); h.innerHTML = `${el.value} <span class="small">BPM</span>`; }
  if (el.dataset.a === 'set-vol') { db.settings.volume = +el.value; audio.applyVolume(); }
});
document.addEventListener('change', async (e) => {
  const el = e.target, a = el.dataset.a;
  if (el.id === 'cam' && el.files?.[0]) { scan(el.files[0]); el.value = ''; }
  if (a === 'bpm') refreshPlay();
  if (a === 'set-vol') persist();
  if (a === 'set-pair') { db.settings.paired = el.checked; persist(); render(); }
  if (a === 'set-sound') { db.settings.sound = el.checked; audio.applyVolume(); persist(); render(); }
  if (a === 'set-consent') {
    if (el.checked) { db.settings.consent = true; persist(); return; }
    if (await confirmDialog(t('consentOffQ'), t('turnOff'))) { audio.stop(); db.settings.consent = false; S.onb.checked = false; persist(); render(); }
    else el.checked = true;
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });

// avvio
if (!db.onboarded) S.onb.step = 0;
render();
audio.loadBank().catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
