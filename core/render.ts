/**
 * Dal disegno letto al suono. Il foglio dura una battuta (64 colonne = 4 battiti, come nella v7/v8):
 * si calcola una sola battuta mescolando i campioni degli strumenti, poi la si ripete e si salva un WAV
 * che il telefono suona in loop. Le code delle note che escono dalla battuta rientrano all'inizio,
 * così il giro è senza stacchi.
 */
import { SAMPLE_MAP, SAMPLE_RATE, InstMap } from './sampleMap';
import { COLS, SheetColumns, INSTRUMENTS } from './sheet';
import { DrumGrid, DRUMS } from './matrix';
import { Params, SCALES } from './params';

/** I campioni caricati: un Int16Array per strumento (formato di assets/samples/*.bin) */
export type SampleBank = Record<(typeof INSTRUMENTS)[number] | 'drums', Int16Array>;

export const SR = SAMPLE_RATE;
const SHORT = 0.35; // note più corte: One Shot; più lunghe: Sustain (con loop)
const RELEASE = 0.09; // secondi di coda quando la nota finisce
const MAX_STARTS = 14; // note che possono partire nella stessa colonna
// volume di ogni strumento (dai "trim" della v8, scalati) e delle percussioni
const INST_GAIN = [0.19, 0.16, 0.13, 0.07, 0.17];
const DRUM_GAIN = [0.55, 0.22, 0.2, 0.3];

export const colDur = (bpm: number) => 60 / bpm / 16;
export const barDur = (bpm: number) => COLS * colDur(bpm);

/** Altezza sul foglio -> nota MIDI: l'estensione dello strumento divisa in fasce uguali sui gradi della scala. */
export function noteFor(inst: number, y: number, p: Params): number {
  const im: InstMap = SAMPLE_MAP[INSTRUMENTS[inst]];
  const steps = SCALES[p.scale]?.steps ?? SCALES[0].steps;
  const pn: number[] = [];
  for (let m = im.lo; m <= im.hi; m++) if (steps.includes(((m % 12) + 12) % 12)) pn.push(m);
  return pn[Math.max(0, Math.min(pn.length - 1, Math.floor(y * pn.length)))] + p.transpose;
}

export type NoteEvent = { inst: number; midi: number; col: number; dur: number };
export type DrumEvent = { drum: number; col: number };

/** Le note della battuta: una nota tenuta su più colonne diventa una nota lunga (come _colonna() del lettore). */
export function buildEvents(cols: SheetColumns, grid: DrumGrid | null, p: Params) {
  const notes: NoteEvent[] = [];
  const drums: DrumEvent[] = [];
  const cd = colDur(p.bpm);
  const midiOf = cols.map((c) => c.map((n) => ({ inst: n.inst, m: noteFor(n.inst, n.y, p) })));
  for (let c = 0; c < COLS; c++) {
    // la matrice può avere 8 o 16 passi in una battuta: ogni passo dura COLS / passi colonne
    const per = grid ? COLS / grid[0].length : 0;
    if (grid && c % per === 0) for (let d = 0; d < 4; d++) if (grid[d][c / per]) drums.push({ drum: d, col: c });
    const prev = c > 0 ? midiOf[c - 1] : [];
    const started = new Set<string>();
    for (const { inst, m } of midiOf[c]) {
      if (started.size >= MAX_STARTS) break;
      const k = inst + ':' + m;
      if (started.has(k) || prev.some((n) => n.inst === inst && n.m === m)) continue; // già partita prima
      let ln = 1;
      while (c + ln < COLS && midiOf[c + ln].some((n) => n.inst === inst && n.m === m)) ln++;
      notes.push({ inst, midi: m, col: c, dur: ln * cd * 0.96 });
      started.add(k);
    }
  }
  return { notes, drums };
}

/** Sceglie il campione più vicino alla nota (i campioni sono ogni 3 semitoni). */
function pickSample(im: InstMap, midi: number, sustain: boolean) {
  let m = midi;
  while (m > im.hi + 2) m -= 12; // fuori estensione: stessa nota un'ottava sotto/sopra
  while (m < im.lo - 2) m += 12;
  const set = sustain ? im.sustain : im.oneshot;
  let best = '', bd = Infinity;
  for (const k of Object.keys(set)) {
    const d = Math.abs(Number(k) - m);
    if (d < bd) { bd = d; best = k; }
  }
  return { seg: set[best], rate: Math.pow(2, (m - Number(best)) / 12) };
}

/** Aggiunge una nota al mix circolare (lunghezza = una battuta). */
function mixNote(out: Float32Array, buf: Int16Array, ev: NoteEvent, start: number, gain: number) {
  const im = SAMPLE_MAP[INSTRUMENTS[ev.inst]];
  const wantSustain = ev.dur > SHORT;
  const { seg, rate } = pickSample(im, ev.midi, wantSustain);
  const loop = wantSustain && seg.length === 5; // [inizio, lunghezza, loopInizio, loopFine, picco]
  const [s0, len] = seg;
  const peak = seg[seg.length - 1] || 1;
  const g = (gain / peak) * 0.8 / 32768;
  const hold = Math.max(ev.dur, 0.03) * SR;
  const rel = RELEASE * SR;
  let total = Math.ceil(hold + rel);
  if (!loop) total = Math.min(total, Math.floor((len - 1) / rate));
  const ls = loop ? seg[2] : 0, le = loop ? seg[3] : 0, ll = le - ls;
  const guitar = ev.inst === 3 && wantSustain;
  const N = out.length;
  for (let i = 0; i < total; i++) {
    let pos = i * rate;
    if (loop && pos >= le) pos = ls + ((pos - ls) % ll);
    const i0 = pos | 0, fr = pos - i0;
    if (i0 + 1 >= len) break;
    const v = buf[s0 + i0] * (1 - fr) + buf[s0 + i0 + 1] * fr;
    let env = i < 66 ? i / 66 : 1; // 3 ms di attacco
    if (i > hold) env *= Math.max(0, 1 - (i - hold) / rel);
    if (guitar && i > 0.12 * SR) env *= 0.24 + 0.76 * Math.exp(-(i - 0.12 * SR) / (0.9 * SR)); // il pizzico cala piano
    out[(start + i) % N] += v * env * g;
  }
}

/**
 * Calcola il suono. Restituisce i campioni (float -1..1) di `reps` battute uguali, pronti da salvare in WAV,
 * e la durata di una battuta in secondi.
 */
export function renderLoop(cols: SheetColumns, grid: DrumGrid | null, p: Params, bank: SampleBank, minSeconds = 12) {
  const bar = barDur(p.bpm);
  const N = Math.round(bar * SR);
  const out = new Float32Array(N);
  const { notes, drums } = buildEvents(cols, grid, p);
  const cd = colDur(p.bpm);
  for (const ev of notes) {
    const vol = p.instVolume[ev.inst] ?? 1;
    if (vol <= 0) continue;
    mixNote(out, bank[INSTRUMENTS[ev.inst]], ev, Math.round(ev.col * cd * SR), INST_GAIN[ev.inst] * vol);
  }
  if (p.drumVolume > 0) {
    for (const ev of drums) {
      const [s0, len] = SAMPLE_MAP.drums[DRUMS[ev.drum]];
      const g = (DRUM_GAIN[ev.drum] * p.drumVolume) / 32768;
      const start = Math.round(ev.col * cd * SR);
      for (let i = 0; i < len; i++) out[(start + i) % N] += bank.drums[s0 + i] * g;
    }
  }
  // volume generale e limitatore morbido (niente distorsione dura se il foglio è pieno)
  for (let i = 0; i < N; i++) out[i] = Math.tanh(out[i] * p.volume * 1.2) / 1.05;
  const reps = Math.max(1, Math.ceil(minSeconds / bar));
  const full = new Float32Array(N * reps);
  for (let r = 0; r < reps; r++) full.set(out, r * N);
  return { samples: full, barSeconds: N / SR, reps, noteCount: notes.length, drumCount: drums.length };
}

/** WAV mono 16 bit. */
export function encodeWav(samples: Float32Array, sampleRate = SR): Uint8Array {
  const n = samples.length;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o: number, s: string) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), true);
  return new Uint8Array(buf);
}
