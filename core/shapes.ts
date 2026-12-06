/**
 * Forme piene disegnate sul foglio -> percussioni.
 * Regola dell'app companion: le LINEE colorate cantano (melodia), le FORME PIENE suonano la batteria.
 * cerchio = kick, triangolo = clap, rombo = hi-hat, rettangolo = snare. La posizione orizzontale decide il passo.
 */
import { RGBAImage, Quad, perspective, warpRGB, maxFilter } from './image';

export type FoundShape = { kind: number; step: number; x0: number; y0: number; x1: number; y1: number }; // x,y in 0..1 sul foglio
const W = 594, H = 420; // foglio raddrizzato a 2 px/mm

export function findShapes(img: RGBAImage, q: Quad, steps = 8): FoundShape[] {
  const Hm = perspective([{ x: 0, y: 0 }, { x: W, y: 0 }, { x: W, y: H }, { x: 0, y: H }], q);
  const rgb = warpRGB(img, Hm, W, H);
  const lum = new Float32Array(W * H);
  for (let i = 0; i < W * H; i++) lum[i] = 0.299 * rgb[i * 3] + 0.587 * rgb[i * 3 + 1] + 0.114 * rgb[i * 3 + 2];
  const white = maxFilter(lum, W, H, 14);
  const ink = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const dark = lum[i] / Math.max(white[i], 30) < 0.62;
    const colored = mx > 40 && (mx - mn) / mx > 0.35;
    ink[i] = dark || colored ? 1 : 0;
  }
  // 12 mm di margine non si leggono (bordo del foglio, ombre)
  const m = 12;
  const seen = new Uint8Array(W * H), stack = new Int32Array(W * H);
  const out: FoundShape[] = [];
  for (let s0 = 0; s0 < W * H; s0++) {
    if (!ink[s0] || seen[s0]) continue;
    let sp = 0, area = 0, x0 = W, x1 = -1, y0 = H, y1 = -1;
    stack[sp++] = s0; seen[s0] = 1;
    const pts: number[] = [];
    while (sp) {
      const p = stack[--sp], x = p % W, y = (p - x) / W;
      area++; pts.push(p);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && ink[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < W - 1 && ink[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > 0 && ink[p - W] && !seen[p - W]) { seen[p - W] = 1; stack[sp++] = p - W; }
      if (y < H - 1 && ink[p + W] && !seen[p + W]) { seen[p + W] = 1; stack[sp++] = p + W; }
    }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    if (x0 < m || y0 < m || x1 > W - m || y1 > H - m) continue;
    if (Math.min(bw, bh) < 14 || Math.max(bw, bh) > 110) continue; // da 7 a 55 mm, non una linea
    if (bw / bh > 2.2 || bh / bw > 2.2) continue;
    const dens = area / (bw * bh);
    if (dens < 0.42) continue; // deve essere piena, non un contorno o uno scarabocchio
    // larghezza della forma a 22% e 78% dell'altezza
    const rowW = (fy: number) => {
      const y = Math.round(y0 + fy * (bh - 1));
      let a = W, b = -1;
      for (const p of pts) if (((p / W) | 0) === y) { const x = p % W; if (x < a) a = x; if (x > b) b = x; }
      return b >= a ? (b - a + 1) / bw : 0;
    };
    const top = rowW(0.22), bot = rowW(0.78);
    let kind: number;
    if (dens > 0.84) kind = 3; // rettangolo
    else if (dens > 0.66) kind = 0; // cerchio
    else if (Math.abs(top - bot) > 0.28) kind = 1; // triangolo (stretto da una parte, largo dall'altra)
    else kind = 2; // rombo (stretto sopra e sotto)
    const cx = (x0 + x1) / 2 / W;
    out.push({ kind, step: Math.min(steps - 1, Math.floor(cx * steps)), x0: x0 / W, y0: y0 / H, x1: x1 / W, y1: y1 / H });
  }
  return out;
}
