/**
 * Lettura della matrice percussioni 4 x 16 (righe dall'alto: cassa, battimani, charleston, rullante).
 * Una forma colorata di nero suona.
 *
 * Come nella v2: la matrice viene raddrizzata, le ombre morbide si tolgono dividendo per il bianco vicino,
 * e ogni macchia nera piena vale UN colpo nella casella dove cade il suo centro. Così regge anche se gli
 * angoli sono un po' imprecisi (la macchia può sbordare) e ignora le linee sottili tratteggiate del modello.
 */
import { RGBAImage, Quad, perspective, warpRGB, maxFilter } from './image';

export const DRUMS = ['kick', 'clap', 'hat', 'snare'] as const;
export type DrumGrid = boolean[][]; // [riga 0–3][passo 0–15]
const CELLA = 24;

export function readMatrix(img: RGBAImage, q: Quad): DrumGrid {
  const W = 16 * CELLA, H = 4 * CELLA;
  const Hm = perspective([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], q);
  const rgb = warpRGB(img, Hm, W, H);
  const gray = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) gray[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  const bianco = maxFilter(gray, W, H, CELLA / 2); // ombre morbide: divido per il bianco vicino
  const nero = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) nero[i] = gray[i] / Math.max(bianco[i], 30) < 0.55 ? 1 : 0;

  const grid = emptyGrid();
  const seen = new Uint8Array(W * H);
  const stack = new Int32Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (!nero[s] || seen[s]) continue;
    let sp = 0, area = 0, sx = 0, sy = 0;
    let x0 = W, x1 = -1, y0 = H, y1 = -1;
    stack[sp++] = s; seen[s] = 1;
    while (sp) {
      const p = stack[--sp];
      const x = p % W, y = (p - x) / W;
      area++; sx += x; sy += y;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && nero[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < W - 1 && nero[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > 0 && nero[p - W] && !seen[p - W]) { seen[p - W] = 1; stack[sp++] = p - W; }
      if (y < H - 1 && nero[p + W] && !seen[p + W]) { seen[p + W] = 1; stack[sp++] = p + W; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const piena = area >= CELLA * CELLA * 0.06;                    // abbastanza grande
    const spessa = Math.min(bw, bh) >= CELLA * 0.22;               // non una linea sottile
    const piccola = bw <= CELLA * 1.4 && bh <= CELLA * 1.4;         // non un bordo, una mano o un'ombra
    const densa = area / (bw * bh) >= 0.3;
    if (!(piena && spessa && piccola && densa)) continue;
    const c = Math.min(15, Math.floor(sx / area / CELLA));
    const r = Math.min(3, Math.floor(sy / area / CELLA));
    grid[r][c] = true;
  }
  return grid;
}

export const emptyGrid = (): DrumGrid => [0, 1, 2, 3].map(() => new Array(16).fill(false));
