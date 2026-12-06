/** Nucleo di DIMO per il browser: lettura della foto e calcolo del suono. Compilato in js/dimo-core.js */
import { detectSheets, defaultQuads } from './detect';
import { readSheet, rectifySheet, COLS, ROWS, SheetColumns } from './sheet';
import { readMatrix } from './matrix';
import { findShapes, FoundShape } from './shapes';
import { renderLoop, barDur, SR, encodeWav } from './render';
import { SCALES, defaultParams } from './params';
import type { RGBAImage, Quad } from './image';
import { rollQuad } from './image';

/** La fotocamera di DIMO guarda il foglio dal lato opposto: giro tutto di 180° (lettura e immagine restano coerenti). */
export const ROTATE_180 = true;

export const STEPS = 8;
const READ = { x: 6, y: 6, w: 285, h: 198 };

/** Legge una foto: foglio (melodia), forme piene e matrice fisica (percussioni a 8 passi). */
// allarga un quadrilatero (lati orizzontali e verticali) per non tagliare la foto della matrix
function growQuad(q: Quad, gx: number, gy: number): Quad {
  const [a, b, c, d] = q;
  const lerp = (p: {x:number;y:number}, r: {x:number;y:number}, k: number) => ({ x: p.x + (p.x - r.x) * k, y: p.y + (p.y - r.y) * k });
  const h = [lerp(a, b, gx), lerp(b, a, gx), lerp(c, d, gx), lerp(d, c, gx)];
  return [lerp(h[0], h[3], gy), lerp(h[1], h[2], gy), lerp(h[2], h[1], gy), lerp(h[3], h[0], gy)] as Quad;
}
export function analyze(img: RGBAImage) {
  const det = detectSheets(img);
  if (ROTATE_180) { if (det.sheet) det.sheet = rollQuad(det.sheet, 2); if (det.matrix) det.matrix = rollQuad(det.matrix, 2); }
  const sheet: Quad = det.sheet ?? [
    { x: 0, y: 0 }, { x: img.width, y: 0 }, { x: img.width, y: img.height }, { x: 0, y: img.height },
  ].map((_, i, a) => a[ROTATE_180 ? (i + 2) % 4 : i]) as Quad;
  let cols: SheetColumns = readSheet(img, sheet);
  const shapes: FoundShape[] = findShapes(img, sheet, STEPS);
  // le forme piene suonano la batteria: le tolgo dalla melodia
  if (shapes.length) {
    cols = cols.map((notes, c) => {
      const x = (READ.x + ((c + 0.5) / COLS) * READ.w) / 297;
      return notes.filter((n) => {
        const y = (READ.y + (1 - n.y) * READ.h) / 210;
        return !shapes.some((s) => x >= s.x0 - 0.01 && x <= s.x1 + 0.01 && y >= s.y0 - 0.01 && y <= s.y1 + 0.01);
      });
    });
  }
  const grid: boolean[][] = [0, 1, 2, 3].map(() => new Array(STEPS).fill(false));
  for (const s of shapes) grid[s.kind][s.step] = true;
  if (det.matrix) {
    const g16 = readMatrix(img, det.matrix);
    for (let r = 0; r < 4; r++) for (let st = 0; st < STEPS; st++) if (g16[r][st * 2] || g16[r][st * 2 + 1]) grid[r][st] = true;
  }
  const colors = [0, 1, 2, 3, 4].map((i) => cols.some((c) => c.some((n) => n.inst === i)));
  const shapeKinds = [0, 1, 2, 3].map((k) => grid[k].some(Boolean));
  return { cols, grid, colors, shapeKinds, shapes, foundSheet: !!det.sheet, foundMatrix: !!det.matrix, rectified: rectifySheet(img, sheet, 594, 420), rectifiedMatrix: det.matrix ? rectifySheet(img, growQuad(rollQuad(det.matrix, 2), 0.06, 0.22), 640, 200) : null };
}

export { renderLoop, encodeWav, barDur, SR, SCALES, defaultParams, COLS, ROWS, defaultQuads };
