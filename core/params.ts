/** Parametri che si regolano dopo la scansione, e le scale (le stesse della web app v4–v8). */

export type Scale = { name: string; hint: string; color: string; steps: number[] };

export const SCALES: Scale[] = [
  { name: 'Sole', hint: 'pentatonica maggiore', color: '#F2A900', steps: [0, 2, 4, 7, 9] },
  { name: 'Luna', hint: 'pentatonica minore', color: '#5B5BD6', steps: [0, 3, 5, 7, 10] },
  { name: 'Arcobaleno', hint: 'maggiore', color: '#E0322A', steps: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Pioggia', hint: 'minore naturale', color: '#2A8FBF', steps: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Libero', hint: 'cromatica, tutti i tasti', color: '#777777', steps: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { name: 'Blues', hint: 'minore con la blue note', color: '#1D4ED8', steps: [0, 3, 5, 6, 7, 10] },
  { name: 'Dorica', hint: 'minore jazz, funk, house', color: '#16975A', steps: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Misolidia', hint: 'maggiore rock e soul', color: '#E8B90C', steps: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Frigia', hint: 'latina, reggaeton, trap', color: '#B4382E', steps: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'Minore armonica', hint: 'drammatica, rap', color: '#6B3FA0', steps: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'Lidia', hint: 'sognante, colonne sonore', color: '#4FB3D9', steps: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'Esatonale', hint: 'fiaba, sospesa', color: '#A0A0A0', steps: [0, 2, 4, 6, 8, 10] },
  { name: 'Hirajoshi', hint: 'giapponese', color: '#D96C9C', steps: [0, 2, 3, 7, 8] },
];

/** Strumenti del foglio (stesso ordine della lettura): nome e colore del pennarello */
export const INSTRUMENT_INFO = [
  { key: 'flute', name: 'Flauto', color: '#2E9E4F', ink: 'verde' },
  { key: 'violin', name: 'Violino', color: '#E8B90C', ink: 'giallo' },
  { key: 'piano', name: 'Piano', color: '#2F5FD0', ink: 'blu' },
  { key: 'guitar', name: 'Chitarra', color: '#E0322A', ink: 'rosso' },
  { key: 'bass', name: 'Basso', color: '#141414', ink: 'nero' },
] as const;

export const DRUM_INFO = [
  { key: 'kick', name: 'Cassa', shape: 'cerchio' },
  { key: 'clap', name: 'Battimani', shape: 'triangolo' },
  { key: 'hat', name: 'Charleston', shape: 'rombo' },
  { key: 'snare', name: 'Rullante', shape: 'rettangolo' },
] as const;

export type Params = {
  bpm: number; // 60–240
  scale: number; // indice in SCALES
  transpose: number; // semitoni, da -12 a +12
  volume: number; // generale 0–1
  instVolume: number[]; // 5 strumenti, 0–1 (0 = muto)
  drumVolume: number; // 0–1
};

export const BPM_MIN = 60, BPM_MAX = 240;
export const TRANSPOSE_RANGE = 12;

export const defaultParams = (): Params => ({
  bpm: 90, scale: 0, transpose: 0, volume: 0.9, instVolume: [1, 1, 1, 1, 1], drumVolume: 1,
});
