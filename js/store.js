// Dati dell'app, salvati solo su questo telefono (localStorage + IndexedDB per le registrazioni).
import { rng } from './draw.js';

const KEY = 'dimo-companion-v1';
export const MOODS = ['happy', 'calm', 'sad', 'excited'];

const defaults = () => ({
  onboarded: false,
  settings: { paired: false, consent: false, lang: 'en', sound: true, volume: 0.8 },
  account: { name: 'Ms. Rossi', email: 'rossi@school.it' },
  children: [],
  groups: [],
  melodies: [],
});

export let db = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults(), ...JSON.parse(raw) };
  } catch {}
  const d = defaults();
  seed(d);
  return d;
}
export function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('save failed', e); }
}
export function uid() { return Math.random().toString(36).slice(2, 10); }

// ---------------------------------------------------------------- dati di esempio (classe con 6 bambini)
function seed(d) {
  const kids = [['Mia', 8], ['Leo', 9], ['Sara', 10], ['Omar', 9], ['Giulia', 8], ['Tommy', 10]];
  d.children = kids.map(([name, age]) => ({ id: uid(), name, age }));
  const c = d.children;
  d.groups = [
    { id: uid(), name: 'Rainbow team', members: [c[0].id, c[1].id, c[2].id] },
    { id: uid(), name: 'Drum stars', members: [c[3].id, c[4].id, c[5].id] },
  ];
  const r = rng(42);
  const names = ['Sunny song', 'Rain dance', 'Big bass', 'Cat walk', 'Space trip', 'Sea waves', 'Birthday', 'Dino march', 'Snow day', 'Fra Martino', 'Lucky ladder', 'Moon nap', 'Fast car', 'Ice cream', 'Tiny frog', 'Windy hill', 'Robot party', 'Flower field', 'Night owl', 'Jump jump', 'Blue river', 'Green jungle'];
  const words = ['sun', 'happy', 'my dog', 'rain', 'stars', 'the sea', 'cake!', 'roar', 'cold', 'bells', 'up up', 'sleep', 'zoom', 'yummy', 'hop', 'wind', 'beep', 'flowers', 'hoo hoo', 'jump', 'water', 'monkeys'];
  const now = new Date(2026, 11, 6, 10, 0);
  const daysAgo = [0, 1, 2, 4, 6, 9, 12, 15, 20, 26, 33, 38, 45, 52, 60, 68, 75, 88, 97, 110, 124, 140];
  d.melodies = daysAgo.map((ago, i) => {
    const date = new Date(now.getTime() - ago * 86400000 - Math.floor(r() * 5) * 3600000);
    const group = i % 5 === 3 ? d.groups[i % 2] : null;
    const child = c[i % c.length];
    return {
      id: uid(), name: names[i], word: words[i], mood: MOODS[Math.floor(r() * 4)], date: date.toISOString(),
      childIds: group ? group.members : [child.id], groupId: group ? group.id : null,
      cols: randomCols(r, 1 + Math.floor(r() * 4) + Math.min(2, Math.floor((140 - ago) / 50))), grid: randomGrid(r),
      params: { bpm: [80, 90, 100, 110, 120][Math.floor(r() * 5)], scale: ['pentatonic', 'major', 'minor'][Math.floor(r() * 3)], transpose: 0 },
      thumb: null,
    };
  });
}
/** melodia finta: linee colorate che salgono e scendono */
function randomCols(r, nInst) {
  const cols = Array.from({ length: 64 }, () => []);
  const insts = [0, 1, 2, 3, 4].sort(() => r() - 0.5).slice(0, Math.min(5, nInst));
  for (const inst of insts) {
    let y = 20 + r() * 60;
    const segs = 2 + Math.floor(r() * 3);
    for (let s = 0; s < segs; s++) {
      const a = Math.floor(r() * 56), len = 4 + Math.floor(r() * 14);
      for (let c = a; c < Math.min(64, a + len); c++) {
        y = Math.max(5, Math.min(95, y + (r() - 0.5) * 12));
        cols[c].push([inst, Math.round(y)]);
      }
    }
  }
  return cols;
}
function randomGrid(r) {
  return [0, 1, 2, 3].map((row) => {
    const g = new Array(8).fill(false);
    const n = Math.floor(r() * 4);
    for (let i = 0; i < n; i++) g[Math.floor(r() * 8)] = true;
    if (row === 0 && r() > 0.3) { g[0] = true; g[4] = true; }
    return g;
  });
}

// ---------------------------------------------------------------- registrazioni (REC) in IndexedDB
function idb() {
  return new Promise((res, rej) => {
    const q = indexedDB.open('dimo-companion', 1);
    q.onupgradeneeded = () => q.result.createObjectStore('rec');
    q.onsuccess = () => res(q.result);
    q.onerror = () => rej(q.error);
  });
}
export async function putRec(id, blob) {
  const d = await idb();
  return new Promise((res, rej) => { const tx = d.transaction('rec', 'readwrite'); tx.objectStore('rec').put(blob, id); tx.oncomplete = res; tx.onerror = () => rej(tx.error); });
}
export async function getRec(id) {
  try {
    const d = await idb();
    return await new Promise((res) => { const q = d.transaction('rec').objectStore('rec').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); });
  } catch { return null; }
}
export async function delRec(id) {
  try { const d = await idb(); d.transaction('rec', 'readwrite').objectStore('rec').delete(id); } catch {}
}

// ---------------------------------------------------------------- utilità
export const childById = (id) => db.children.find((c) => c.id === id);
export const groupById = (id) => db.groups.find((g) => g.id === id);
export const melodiesOf = (childId) => db.melodies.filter((m) => m.childIds.includes(childId));
export const whoLabel = (m) => (m.groupId && groupById(m.groupId) ? groupById(m.groupId).name : m.childIds.map((id) => childById(id)?.name).filter(Boolean).join(', ') || '—');
