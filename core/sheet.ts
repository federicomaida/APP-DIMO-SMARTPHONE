/**
 * Lettura del foglio A4: 64 colonne di tempo x 120 righe di altezza. Altezza = nota, colore = strumento.
 * Porting di LettoreFoglio.leggi() del lettore per Raspberry (stessi numeri della web app v7/v8).
 */
import { RGBAImage, Quad, perspective, warpRGB, percentile } from './image';

export const COLS = 64;
export const ROWS = 120;
const SUB_W = COLS * 3, SUB_H = ROWS * 3; // 3 punti per casella, in orizzontale e in verticale
const READ = { x: 6, y: 6, w: 285, h: 198 }; // parte del foglio 297 x 210 mm che suona (6 mm di margine)
const TWN = 8, THN = 6; // griglia del "bianco vicino": toglie ombre e luce che cala

/** Strumenti in ordine: verde, giallo, blu, rosso, nero */
export const INSTRUMENTS = ['flute', 'violin', 'piano', 'guitar', 'bass'] as const;
export type InstrumentKey = (typeof INSTRUMENTS)[number];
export const FLUTE = 0, VIOLIN = 1, PIANO = 2, GUITAR = 3, BASS = 4;

/** Una nota letta: strumento (0–4) e altezza y (0 = fondo del foglio, 1 = cima) */
export type SheetNote = { inst: number; y: number };
export type SheetColumns = SheetNote[][];

function hsv(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dl = mx - mn;
  let h = 0;
  if (dl > 1e-6) {
    if (mx === r) h = 60 * ((((g - b) / dl) % 6) + 6) % 360;
    else if (mx === g) h = 60 * ((b - r) / dl + 2);
    else h = 60 * ((r - g) / dl + 4);
  }
  if (h < 0) h += 360;
  const s = mx > 0 ? dl / mx : 0;
  return [h, s, mx];
}

/** Colore -> strumento (classifyQ della v7). -1 = carta. */
function classify(h: number, s: number, v: number, satTh: number, bassTh: number): number {
  const col = s > satTh && v > 0.16;
  if (col) {
    if (h < 31 || h >= 300) return GUITAR;
    if (h < 78) return VIOLIN;
    if (h < 192) return FLUTE;
    return PIANO;
  }
  if (v < bassTh) {
    if (s > 0.15 && v > 0.12) {
      if (h >= 200 && h < 268) return PIANO;
      if (h < 18 || h >= 330) return GUITAR;
    }
    return BASS;
  }
  return -1;
}

/** Omografia dalla griglia di lettura (SUB_W x SUB_H) alla foto. */
function sheetH(q: Quad): number[] {
  const gx = (mm: number) => ((mm - READ.x) / READ.w) * SUB_W;
  const gy = (mm: number) => ((mm - READ.y) / READ.h) * SUB_H;
  const grid = [
    { x: gx(0), y: gy(0) }, { x: gx(297), y: gy(0) }, { x: gx(297), y: gy(210) }, { x: gx(0), y: gy(210) },
  ];
  return perspective(grid, q);
}

/** Ridimensiona una griglia piccola (tw x th, 3 canali) a W x H con interpolazione lineare (come cv2.resize). */
function resizeLinear3(src: Float32Array, tw: number, th: number, W: number, H: number): Float32Array {
  const out = new Float32Array(W * H * 3);
  const sx = tw / W, sy = th / H;
  for (let y = 0; y < H; y++) {
    let fy = (y + 0.5) * sy - 0.5;
    fy = Math.max(0, Math.min(th - 1, fy));
    const y0 = Math.floor(fy), y1 = Math.min(th - 1, y0 + 1), wy = fy - y0;
    for (let x = 0; x < W; x++) {
      let fx = (x + 0.5) * sx - 0.5;
      fx = Math.max(0, Math.min(tw - 1, fx));
      const x0 = Math.floor(fx), x1 = Math.min(tw - 1, x0 + 1), wx = fx - x0;
      for (let c = 0; c < 3; c++) {
        const a = src[(y0 * tw + x0) * 3 + c] * (1 - wx) + src[(y0 * tw + x1) * 3 + c] * wx;
        const b = src[(y1 * tw + x0) * 3 + c] * (1 - wx) + src[(y1 * tw + x1) * 3 + c] * wx;
        out[(y * W + x) * 3 + c] = a * (1 - wy) + b * wy;
      }
    }
  }
  return out;
}

/** Legge il foglio. Restituisce, per ognuna delle 64 colonne, le note trovate. */
export function readSheet(img: RGBAImage, q: Quad): SheetColumns {
  const rgb = warpRGB(img, sheetH(q), SUB_W, SUB_H);
  const L = (i: number) => rgb[i] * 0.3 + rgb[i + 1] * 0.59 + rgb[i + 2] * 0.11;

  // bianco della carta: generale (80° percentile su un campione)...
  const camp: number[][] = [[], [], []];
  for (let y = 9; y < SUB_H; y += 18)
    for (let x = 6; x < SUB_W; x += 12)
      for (let c = 0; c < 3; c++) camp[c].push(rgb[(y * SUB_W + x) * 3 + c]);
  const glob = camp.map((ch) => Math.max(40, percentile(ch, 0.8)));
  const gl = glob[0] * 0.3 + glob[1] * 0.59 + glob[2] * 0.11;

  // ...e vicino (griglia 8 x 6, 90° percentile), così ombre e luce che cala non diventano inchiostro
  const tiles = new Float32Array(THN * TWN * 3);
  const th = Math.floor(SUB_H / THN), tw = Math.floor(SUB_W / TWN);
  for (let ty = 0; ty < THN; ty++) {
    for (let tx = 0; tx < TWN; tx++) {
      const idx: number[] = [];
      for (let y = ty * th; y < (ty + 1) * th; y += 3)
        for (let x = tx * tw; x < (tx + 1) * tw; x += 3) idx.push((y * SUB_W + x) * 3);
      idx.sort((a, b) => L(a) - L(b));
      const k = idx[Math.floor(idx.length * 0.9)];
      const t = (ty * TWN + tx) * 3;
      const usaGlob = L(k) < gl * 0.72;
      for (let c = 0; c < 3; c++) tiles[t + c] = usaGlob ? glob[c] : Math.max(40, rgb[k + c]);
    }
  }
  const wb = resizeLinear3(tiles, TWN, THN, SUB_W, SUB_H);

  // colore normalizzato sul bianco vicino e "quantità di inchiostro"
  const N = SUB_W * SUB_H;
  const nr = new Float32Array(N), ng = new Float32Array(N), nb = new Float32Array(N), ink = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = Math.min(1.15, rgb[i * 3] / wb[i * 3]);
    const g = Math.min(1.15, rgb[i * 3 + 1] / wb[i * 3 + 1]);
    const b = Math.min(1.15, rgb[i * 3 + 2] / wb[i * 3 + 2]);
    nr[i] = r; ng[i] = g; nb[i] = b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    ink[i] = 1 - Math.min(mx, 1) + (mx > 0 ? (mx - mn) / Math.max(mx, 1e-6) : 0) * 0.8;
  }

  // per ogni riga di caselle e ogni posizione orizzontale tengo il punto PIÙ inchiostrato dei 3 in verticale
  const M = ROWS * SUB_W;
  const H = new Float32Array(M), S = new Float32Array(M), V = new Float32Array(M);
  for (let r = 0; r < ROWS; r++) {
    for (let x = 0; x < SUB_W; x++) {
      let best = r * 3 * SUB_W + x;
      for (let k = 1; k < 3; k++) {
        const j = (r * 3 + k) * SUB_W + x;
        if (ink[j] > ink[best]) best = j;
      }
      const [h, s, v] = hsv(nr[best], ng[best], nb[best]);
      const o = r * SUB_W + x;
      H[o] = h; S[o] = s; V[o] = v;
    }
  }

  // soglie adattive (nero e colori chiari) dalla foto
  const bassi: number[] = [];
  for (let i = 0; i < M; i++) if (S[i] < 0.2) bassi.push(Math.min(1, V[i]));
  const dark = bassi.length ? percentile(bassi, 0.004) : 1;
  const satNoise = percentile(S, 0.9);
  const satTh = Math.max(0.13, Math.min(0.24, satNoise * 1.5 + 0.05));
  const bassTh = dark < 0.62 ? Math.max(0.4, Math.min(0.62, (dark + 0.92) / 2 - 0.04)) : 0.4;

  // voto per casella: lo strumento visto più volte sui 3 punti orizzontali
  const cell = new Int8Array(ROWS * COLS).fill(-1);
  const votes = new Uint8Array(ROWS * COLS);
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cnt = [0, 0, 0, 0, 0];
      for (let k = 0; k < 3; k++) {
        const o = r * SUB_W + c * 3 + k;
        const cl = classify(H[o], S[o], V[o], satTh, bassTh);
        if (cl >= 0) cnt[cl]++;
      }
      let best = 0;
      for (let i = 1; i < 5; i++) if (cnt[i] > cnt[best]) best = i;
      votes[r * COLS + c] = cnt[best];
      if (cnt[best] > 0) cell[r * COLS + c] = best;
    }
  }

  // per ogni colonna, ogni strumento: tratti verticali continui -> note
  const rhMM = READ.h / ROWS;
  const out: SheetColumns = [];
  for (let c = 0; c < COLS; c++) {
    const notes: SheetNote[] = [];
    const present = new Set<number>();
    for (let r = 0; r < ROWS; r++) if (cell[r * COLS + c] >= 0) present.add(cell[r * COLS + c]);
    for (const ins of [...present].sort()) {
      const runs: [number, number, number][] = [];
      let start = -1, gap = 0, vv = 0;
      for (let rr = 0; rr <= ROWS; rr++) {
        const hit = rr < ROWS && cell[rr * COLS + c] === ins;
        if (hit) {
          if (start < 0) { start = rr; vv = 0; }
          gap = 0;
          vv += votes[rr * COLS + c];
        } else if (start >= 0) {
          gap++;
          if (gap > 1 || rr === ROWS) {
            const end = rr - gap;
            if (vv >= 2) runs.push([start, end, vv]);
            start = -1; gap = 0;
          }
        }
      }
      runs.sort((a, b) => b[2] - a[2]);
      for (const [a, z] of runs.slice(0, 3)) {
        const yt = 1 - (a + 0.5) / ROWS, yb = 1 - (z + 0.5) / ROWS;
        if ((z - a + 1) * rhMM > 26) notes.push({ inst: ins, y: yt }, { inst: ins, y: (yt + yb) / 2 }, { inst: ins, y: yb });
        else notes.push({ inst: ins, y: (yt + yb) / 2 });
      }
    }
    out.push(notes);
  }
  return out;
}

/** Immagine raddrizzata del foglio (per mostrarla nell'app): RGBA, w x h. */
export function rectifySheet(img: RGBAImage, q: Quad, w = 594, h = 420): RGBAImage {
  const H = perspective(
    [{ x: 0, y: 0 }, { x: w, y: 0 }, { x: w, y: h }, { x: 0, y: h }], q,
  );
  const rgb = warpRGB(img, H, w, h);
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = rgb[i * 3]; data[i * 4 + 1] = rgb[i * 3 + 1]; data[i * 4 + 2] = rgb[i * 3 + 2]; data[i * 4 + 3] = 255;
  }
  return { width: w, height: h, data };
}
