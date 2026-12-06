// Suono: i campioni degli strumenti di DIMO (v8) mescolati dal nucleo, suonati in loop con Web Audio.
import { renderLoop, encodeWav, SR } from './dimo-core.js';
import { db } from './store.js';

const SCALE_INDEX = { pentatonic: 0, major: 2, minor: 3 };
const FILES = ['flute', 'violin', 'piano', 'guitar', 'bass', 'drums'];
let ctx = null, master = null, bankP = null;
let src = null, startAt = 0, bar = 1, rafId = 0, onStepCb = null, playingKey = null;
let recDest = null, recorder = null, recChunks = [];

export function audioCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.connect(ctx.destination);
    applyVolume();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
export function applyVolume() {
  if (master) master.gain.value = db.settings.sound ? db.settings.volume : 0;
}

export function loadBank() {
  if (!bankP) {
    bankP = Promise.all(FILES.map(async (k) => {
      const r = await fetch(`assets/samples/${k}.wav`);
      if (!r.ok) throw new Error('sound ' + k);
      return [k, new Int16Array((await r.arrayBuffer()).slice(44))]; // WAV mono 16 bit: salto l'intestazione di 44 byte
    })).then(Object.fromEntries);
    bankP.catch(() => { bankP = null; });
  }
  return bankP;
}

/** dal formato salvato [[strumento, y*100]] al formato del nucleo */
export const toCore = (cols) => cols.map((c) => c.map((n) => ({ inst: n[0], y: n[1] / 100 })));
export const fromCore = (cols) => cols.map((c) => c.map((n) => [n.inst, Math.round(n.y * 100)]));

function coreParams(p) {
  return { bpm: p.bpm, scale: SCALE_INDEX[p.scale] ?? 0, transpose: p.transpose || 0, volume: 0.95, instVolume: [1, 1, 1, 1, 1], drumVolume: 1 };
}

async function buffer(m) {
  const bank = await loadBank();
  const r = renderLoop(toCore(m.cols), m.grid, coreParams(m.params), bank, 0);
  const b = audioCtx().createBuffer(1, r.samples.length, SR);
  b.copyToChannel(r.samples, 0);
  return { b, bar: r.barSeconds };
}

/** Suona in loop. Se sta già suonando la stessa cosa, la aggiorna senza ripartire da capo. */
export async function play(m, key, onStep) {
  const c = audioCtx();
  const phase = src && playingKey === key ? ((c.currentTime - startAt) % bar) / bar : 0;
  const { b, bar: nb } = await buffer(m);
  stopSource();
  src = c.createBufferSource();
  src.buffer = b; src.loop = true; src.connect(master);
  bar = nb;
  const off = phase * bar;
  startAt = c.currentTime + 0.03 - off;
  src.start(c.currentTime + 0.03, off);
  playingKey = key; onStepCb = onStep;
  cancelAnimationFrame(rafId);
  const tick = () => {
    if (!src) return;
    const pos = (((c.currentTime - startAt) % bar) + bar) % bar / bar; // 0..1 nella battuta
    onStepCb?.(pos);
    rafId = requestAnimationFrame(tick);
  };
  tick();
}
function stopSource() { try { src?.stop(); } catch {} src?.disconnect(); src = null; }
export function stop() { stopSource(); cancelAnimationFrame(rafId); playingKey = null; onStepCb?.(-1); onStepCb = null; }
export const isPlaying = (key) => !!src && (key == null || playingKey === key);

/** Suona una registrazione (Blob) una volta. */
let recAudio = null;
export function playBlob(blob) {
  recAudio?.pause();
  recAudio = new Audio(URL.createObjectURL(blob));
  recAudio.volume = db.settings.sound ? db.settings.volume : 0;
  recAudio.play();
  return recAudio;
}

// ---------------------------------------------------------------- REC
export function recStart() {
  const c = audioCtx();
  if (!window.MediaRecorder) return false;
  recDest = recDest || c.createMediaStreamDestination();
  master.connect(recDest);
  recChunks = [];
  recorder = new MediaRecorder(recDest.stream);
  recorder.ondataavailable = (e) => e.data.size && recChunks.push(e.data);
  recorder.start();
  return true;
}
export function recStop() {
  return new Promise((res) => {
    if (!recorder) return res(null);
    recorder.onstop = () => { try { master.disconnect(recDest); } catch {} res(new Blob(recChunks, { type: recorder.mimeType || 'audio/webm' })); recorder = null; };
    recorder.stop();
  });
}

/** WAV di 4 giri della melodia (per Condividi quando non c'è una registrazione) */
export async function wavFile(m) {
  const bank = await loadBank();
  const r = renderLoop(toCore(m.cols), m.grid, coreParams(m.params), bank, 0);
  const n = r.samples.length, out = new Float32Array(n * 4);
  for (let i = 0; i < 4; i++) out.set(r.samples, i * n);
  return new File([encodeWav(out)], `${(m.name || 'dimo').replace(/[^\w\- ]+/g, '')}.wav`, { type: 'audio/wav' });
}
