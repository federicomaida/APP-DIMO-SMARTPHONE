/**
 * Strumenti di base sulle immagini, in TypeScript puro (niente OpenCV, così gira dentro l'app).
 * Un'immagine è un array RGBA (4 byte per pixel), come quello che restituisce jpeg-js.
 */

export type RGBAImage = { width: number; height: number; data: Uint8Array };
export type Point = { x: number; y: number };
/** 4 angoli in ordine: alto-sinistra, alto-destra, basso-destra, basso-sinistra */
export type Quad = [Point, Point, Point, Point];

/** Rimpicciolisce l'immagine facendo la media dei pixel (come cv2.INTER_AREA). Restituisce la luminosità 0–255. */
export function downsampleLuma(img: RGBAImage, scale: number): { w: number; h: number; lum: Float32Array } {
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const lum = new Float32Array(w * h);
  const cnt = new Float32Array(w * h);
  const { data, width, height } = img;
  for (let y = 0; y < height; y++) {
    const sy = Math.min(h - 1, Math.floor((y * h) / height));
    for (let x = 0; x < width; x++) {
      const sx = Math.min(w - 1, Math.floor((x * w) / width));
      const i = (y * width + x) * 4;
      const k = sy * w + sx;
      lum[k] += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      cnt[k] += 1;
    }
  }
  for (let k = 0; k < lum.length; k++) lum[k] /= Math.max(1, cnt[k]);
  return { w, h, lum };
}

/** Filtro "massimo" su una finestra quadrata di lato 2r+1 (dilatazione), fatto in due passate. */
export function maxFilter(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let m = -Infinity;
      const a = Math.max(0, x - r), b = Math.min(w - 1, x + r);
      for (let k = a; k <= b; k++) { const v = src[y * w + k]; if (v > m) m = v; }
      tmp[y * w + x] = m;
    }
  }
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let m = -Infinity;
      const a = Math.max(0, y - r), b = Math.min(h - 1, y + r);
      for (let k = a; k <= b; k++) { const v = tmp[k * w + x]; if (v > m) m = v; }
      out[y * w + x] = m;
    }
  }
  return out;
}

/** Soglia di Otsu: il valore che separa meglio chiaro e scuro. */
export function otsu(lum: Float32Array): number {
  const hist = new Float64Array(256);
  for (let i = 0; i < lum.length; i++) hist[Math.max(0, Math.min(255, Math.round(lum[i])))]++;
  const total = lum.length;
  let sum = 0;
  for (let t = 0; t < 256; t++) sum += t * hist[t];
  let sumB = 0, wB = 0, best = 0, bestT = 127;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB, mF = (sum - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) { best = between; bestT = t; }
  }
  return bestT;
}

/** Risolve un sistema lineare (eliminazione di Gauss). */
function solve(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / d;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => row[n] / (row[i] || 1e-12));
}

/** Omografia (prospettiva) che porta i 4 punti src sui 4 punti dst. Restituisce 9 numeri (matrice 3x3). */
export function perspective(src: Point[], dst: Point[]): number[] {
  const A: number[][] = [];
  const b: number[] = [];
  for (let i = 0; i < 4; i++) {
    const { x, y } = src[i];
    const { x: u, y: v } = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  const h = solve(A, b);
  return [...h, 1];
}

export function applyH(H: number[], x: number, y: number): Point {
  const d = H[6] * x + H[7] * y + H[8];
  return { x: (H[0] * x + H[1] * y + H[2]) / d, y: (H[3] * x + H[4] * y + H[5]) / d };
}

/**
 * Raddrizza una parte della foto: per ogni pixel della nuova immagine (outW x outH) H dice dove guardare
 * nella foto (lettura bilineare). Restituisce RGB float 0–255, 3 valori per pixel.
 */
export function warpRGB(img: RGBAImage, H: number[], outW: number, outH: number): Float32Array {
  const out = new Float32Array(outW * outH * 3);
  const { data, width, height } = img;
  for (let y = 0; y < outH; y++) {
    for (let x = 0; x < outW; x++) {
      const d = H[6] * x + H[7] * y + H[8];
      let sx = (H[0] * x + H[1] * y + H[2]) / d;
      let sy = (H[3] * x + H[4] * y + H[5]) / d;
      sx = Math.max(0, Math.min(width - 1.001, sx));
      sy = Math.max(0, Math.min(height - 1.001, sy));
      const x0 = Math.floor(sx), y0 = Math.floor(sy);
      const fx = sx - x0, fy = sy - y0;
      const i00 = (y0 * width + x0) * 4, i10 = i00 + 4, i01 = i00 + width * 4, i11 = i01 + 4;
      const o = (y * outW + x) * 3;
      for (let c = 0; c < 3; c++) {
        const top = data[i00 + c] * (1 - fx) + data[i10 + c] * fx;
        const bot = data[i01 + c] * (1 - fx) + data[i11 + c] * fx;
        out[o + c] = top * (1 - fy) + bot * fy;
      }
    }
  }
  return out;
}

/** Percentile con interpolazione lineare (come numpy.percentile). values viene ordinato. */
export function percentile(values: Float32Array | number[], p: number): number {
  const a = Float32Array.from(values).sort();
  if (a.length === 0) return 0;
  const pos = (a.length - 1) * p;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return a[lo] + (a[hi] - a[lo]) * (pos - lo);
}

export function quadArea(q: Point[]): number {
  let s = 0;
  for (let i = 0; i < q.length; i++) {
    const a = q[i], b = q[(i + 1) % q.length];
    s += a.x * b.y - b.x * a.y;
  }
  return Math.abs(s) / 2;
}

export function pointInQuad(p: Point, q: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
    const a = q[i], b = q[j];
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}

export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const center = (q: Point[]): Point => ({ x: q.reduce((s, p) => s + p.x, 0) / q.length, y: q.reduce((s, p) => s + p.y, 0) / q.length });
/** Ruota l'ordine degli angoli di k posizioni (k=2: il foglio girato di 180°). */
export const rollQuad = (q: Quad, k: number): Quad => [0, 1, 2, 3].map((i) => q[(i + k) % 4]) as Quad;
