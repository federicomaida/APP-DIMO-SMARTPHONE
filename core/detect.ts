/**
 * Trova il foglio A4 e la matrice delle percussioni (striscia 4:1) nella foto, dai bordi chiari della carta.
 * Porting di trova_fogli() del lettore per Raspberry (che a sua volta è la detectSheet della web app v7).
 */
import {
  RGBAImage, Point, Quad, downsampleLuma, maxFilter, otsu, quadArea, pointInQuad, dist, center, rollQuad,
} from './image';

const DET_W = 560; // larghezza a cui si cerca (più piccola = più veloce)

type Candidate = { q: Quad; aspect: number; areaFrac: number };

function shape(q: Quad) {
  const top = dist(q[0], q[1]), bot = dist(q[3], q[2]);
  const lef = dist(q[0], q[3]), rig = dist(q[1], q[2]);
  const a = (top + bot) / 2, b = (lef + rig) / 2;
  return { aspect: Math.max(a, b) / Math.max(1, Math.min(a, b)), area: quadArea(q) };
}

/** Componenti connesse (4 vicini) della maschera "più chiaro della soglia". Per ognuna: angoli e area piena. */
function components(lum: Float32Array, w: number, h: number, th: number, out: Candidate[]) {
  const n = w * h;
  const seen = new Uint8Array(n);
  const stack = new Int32Array(n);
  const rowMin = new Int32Array(h);
  const rowMax = new Int32Array(h);
  const colMin = new Int32Array(w);
  const colMax = new Int32Array(w);
  for (let start = 0; start < n; start++) {
    if (seen[start] || lum[start] <= th) continue;
    // riempimento a macchia d'olio
    let sp = 0, area = 0, touches = false;
    const y0 = Math.floor(start / w);
    let minY = y0, maxY = y0;
    rowMin[y0] = w; rowMax[y0] = -1;
    const x0 = start % w;
    let minX = x0, maxX = x0;
    colMin[x0] = h; colMax[x0] = -1;
    let sMin = Infinity, sMax = -Infinity, dMin = Infinity, dMax = -Infinity;
    let pSmin = 0, pSmax = 0, pDmin = 0, pDmax = 0;
    stack[sp++] = start; seen[start] = 1;
    while (sp > 0) {
      const p = stack[--sp];
      const x = p % w, y = (p - x) / w;
      area++;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) touches = true;
      if (y < minY) { for (let k = y; k < minY; k++) { rowMin[k] = w; rowMax[k] = -1; } minY = y; }
      if (y > maxY) { for (let k = maxY + 1; k <= y; k++) { rowMin[k] = w; rowMax[k] = -1; } maxY = y; }
      if (x < minX) { for (let k = x; k < minX; k++) { colMin[k] = h; colMax[k] = -1; } minX = x; }
      if (x > maxX) { for (let k = maxX + 1; k <= x; k++) { colMin[k] = h; colMax[k] = -1; } maxX = x; }
      if (x < rowMin[y]) rowMin[y] = x;
      if (x > rowMax[y]) rowMax[y] = x;
      if (y < colMin[x]) colMin[x] = y;
      if (y > colMax[x]) colMax[x] = y;
      const s = x + y, d = x - y;
      if (s < sMin) { sMin = s; pSmin = p; }
      if (s > sMax) { sMax = s; pSmax = p; }
      if (d < dMin) { dMin = d; pDmin = p; }
      if (d > dMax) { dMax = d; pDmax = p; }
      if (x > 0 && !seen[p - 1] && lum[p - 1] > th) { seen[p - 1] = 1; stack[sp++] = p - 1; }
      if (x < w - 1 && !seen[p + 1] && lum[p + 1] > th) { seen[p + 1] = 1; stack[sp++] = p + 1; }
      if (y > 0 && !seen[p - w] && lum[p - w] > th) { seen[p - w] = 1; stack[sp++] = p - w; }
      if (y < h - 1 && !seen[p + w] && lum[p + w] > th) { seen[p + w] = 1; stack[sp++] = p + w; }
    }
    if (touches || area < n * 0.003) continue;
    const pt = (p: number): Point => ({ x: p % w, y: Math.floor(p / w) });
    const q: Quad = [pt(pSmin), pt(pDmax), pt(pSmax), pt(pDmin)];
    // area "piena" (come il contorno esterno: i disegni dentro il foglio non fanno buchi)
    // (minimo tra riempimento per righe e per colonne: una forma storta non sembra piena)
    let fr = 0, fc = 0;
    for (let y = minY; y <= maxY; y++) if (rowMax[y] >= rowMin[y]) fr += rowMax[y] - rowMin[y] + 1;
    for (let x = minX; x <= maxX; x++) if (colMax[x] >= colMin[x]) fc += colMax[x] - colMin[x] + 1;
    const filled = Math.min(fr, fc);
    const { aspect, area: qa } = shape(q);
    if (qa <= 0 || filled / qa < 0.85) continue; // deve essere un quadrilatero pieno // deve essere un quadrilatero pieno
    out.push({ q, aspect, areaFrac: qa / n });
  }
}

/** Mette gli angoli in modo che il lato lungo sia in alto e che "in alto" sia verso target (o verso l'alto della foto). */
function orient(q: Quad, towards: Point | null, awayFrom: Point | null): Quad {
  let best = q, bestScore = -Infinity;
  for (let k = 0; k < 4; k++) {
    const r = rollQuad(q, k);
    const top = dist(r[0], r[1]) + dist(r[3], r[2]);
    const side = dist(r[0], r[3]) + dist(r[1], r[2]);
    if (top < side) continue; // il lato lungo deve stare sopra e sotto
    const mt = { x: (r[0].x + r[1].x) / 2, y: (r[0].y + r[1].y) / 2 };
    const mb = { x: (r[3].x + r[2].x) / 2, y: (r[3].y + r[2].y) / 2 };
    let score: number;
    if (towards) score = dist(mb, towards) - dist(mt, towards);
    else if (awayFrom) score = dist(mt, awayFrom) - dist(mb, awayFrom);
    else score = mb.y - mt.y;
    if (score > bestScore) { bestScore = score; best = r; }
  }
  return best;
}

export type Detection = { sheet: Quad | null; matrix: Quad | null };

/** Cerca foglio e matrice. Gli angoli sono in pixel della foto originale. */
export function detectSheets(img: RGBAImage): Detection {
  const sc = Math.min(1, DET_W / img.width);
  const small = downsampleLuma(img, sc);
  const lum = maxFilter(small.lum, small.w, small.h, 1); // tolgo le righe sottili a matita
  const t1 = otsu(lum);
  const thresholds = [t1];
  for (let t = t1 + 10; t < 248; t += 10) thresholds.push(t); // la carta è la zona più chiara: provo più soglie
  const cands: Candidate[] = [];
  for (const th of thresholds) components(lum, small.w, small.h, th, cands);
  const toPhoto = (q: Quad): Quad => q.map((p) => ({ x: p.x / sc, y: p.y / sc })) as Quad;

  const sheets = cands.filter((c) => c.aspect >= 1.2 && c.aspect < 3.1 && c.areaFrac > 0.02);
  const mats = cands.filter((c) => c.aspect >= 3.1 && c.aspect < 8);
  let F: Quad | null = sheets.length ? sheets.reduce((a, b) => (b.areaFrac > a.areaFrac ? b : a)).q : null;
  let M: Quad | null = null;
  if (F) {
    // la matrice non è dentro il foglio, è larga più o meno come il foglio e gli sta vicino: scelgo la più vicina
    const f = F, fc = center(f);
    const fw = Math.max(dist(f[0], f[1]), dist(f[1], f[2]));
    const near = mats.filter((c) => {
      const mw = Math.max(dist(c.q[0], c.q[1]), dist(c.q[1], c.q[2]));
      return !pointInQuad(center(c.q), f) && mw / fw > 0.45 && mw / fw < 1.7 && dist(center(c.q), fc) < fw * 1.6;
    });
    if (near.length) M = near.reduce((a, b) => (dist(center(b.q), fc) < dist(center(a.q), fc) ? b : a)).q;
  } else if (mats.length) {
    M = mats.reduce((a, b) => (b.areaFrac > a.areaFrac ? b : a)).q;
  }

  // la matrice sta "sopra" il foglio: orientiamo il foglio verso la matrice e la matrice lontano dal foglio
  if (F) F = orient(F, M ? center(M) : null, null);
  if (M) M = orient(M, null, F ? center(F) : null);
  return { sheet: F ? toPhoto(F) : null, matrix: M ? toPhoto(M) : null };
}

/** Angoli di partenza se la ricerca non trova niente (l'utente li sposta a mano). */
export function defaultQuads(w: number, h: number): { sheet: Quad; matrix: Quad } {
  const sw = w * 0.8, sh = sw * (210 / 297);
  const sx = (w - sw) / 2, sy = h * 0.32;
  const mh = sw / 4;
  const my = Math.max(4, sy - mh - h * 0.04);
  const rect = (x: number, y: number, ww: number, hh: number): Quad => [
    { x, y }, { x: x + ww, y }, { x: x + ww, y: y + hh }, { x, y: y + hh },
  ];
  return { sheet: rect(sx, Math.min(sy, h - sh - 4), sw, sh), matrix: rect(sx, my, sw, mh) };
}
