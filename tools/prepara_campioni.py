#!/usr/bin/env python3
"""Prepara i suoni per l'app DIMO partendo dalla libreria campioni/ del repo lettore-disegni.

Uso:  python3 tools/prepara_campioni.py <cartella campioni del repo lettore-disegni>

Per tenere l'app leggera prende una nota ogni 3 semitoni (l'app sposta le altre di massimo 1 semitono e mezzo),
in mono a 22050 Hz, 16 bit. Scrive assets/samples/<strumento>.bin (per la web app vanno poi avvolti in un WAV da 44 byte di intestazione) e src/audio/sampleMap.ts."""
import json, os, subprocess, sys
import numpy as np

SR_IN, SR = 44100, 22050
K = SR / SR_IN
ONESHOT_MAX = int(1.6 * SR)
SUSTAIN_MAX = int(2.2 * SR)
STEP = 3
HERE = os.path.dirname(os.path.abspath(__file__))
OUT_BIN = os.path.join(HERE, '..', 'assets', 'samples')
OUT_TS = os.path.join(HERE, '..', 'src', 'audio', 'sampleMap.ts')


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'],
                         check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def fade(x, n_in=20, n_out=600):
    x = x.copy()
    n_out = min(n_out, len(x))
    x[:n_in] *= np.linspace(0, 1, n_in)
    x[-n_out:] *= np.linspace(1, 0, n_out)
    return x


def main(src):
    man = json.load(open(os.path.join(src, 'manifest.json')))
    os.makedirs(OUT_BIN, exist_ok=True)
    mappa = {}
    totale = 0
    for inst, d in man['inst'].items():
        lo, hi = d['lo'], d['hi']
        notes = list(range(lo, hi + 1, STEP))
        if notes[-1] != hi:
            notes.append(hi)
        pezzi, pos, voci = [], 0, {'oneshot': {}, 'sustain': {}}
        for kind in ('oneshot', 'sustain'):
            audio = decode(os.path.join(src, d[kind]['f']))
            for m in notes:
                seg = d[kind]['n'][str(m)]
                a = int(round(seg[0] * K)); n = int(round(seg[1] * K))
                if kind == 'sustain' and len(seg) > 2:
                    ls, le = int(round(seg[2] * K)) - a, int(round(seg[3] * K)) - a
                    x = audio[a:a + le].copy()
                    x[:20] *= np.linspace(0, 1, 20)
                    info = [pos, len(x), ls, le]
                else:
                    x = fade(audio[a:a + min(n, ONESHOT_MAX if kind == 'oneshot' else SUSTAIN_MAX)])
                    info = [pos, len(x)]
                pk = float(np.abs(x).max()) or 1.0
                pezzi.append(x)
                voci[kind][m] = info + [round(pk, 4)]
                pos += len(x)
        pcm = np.clip(np.concatenate(pezzi), -1, 1)
        (pcm * 32767).astype('<i2').tofile(os.path.join(OUT_BIN, inst + '.bin'))
        totale += pcm.size * 2
        mappa[inst] = {'lo': lo, 'hi': hi, **voci}
    # percussioni
    dr = man['drums']
    audio = decode(os.path.join(src, dr['f']))
    pezzi, pos, dm = [], 0, {}
    for k in ('kick', 'clap', 'hat', 'snare'):
        a, n = (int(round(v * K)) for v in dr['n'][k])
        x = fade(audio[a:a + n], 5, 200)
        dm[k] = [pos, len(x)]
        pezzi.append(x); pos += len(x)
    pcm = np.clip(np.concatenate(pezzi), -1, 1)
    (pcm * 32767).astype('<i2').tofile(os.path.join(OUT_BIN, 'drums.bin'))
    totale += pcm.size * 2
    mappa['drums'] = dm
    with open(OUT_TS, 'w') as f:
        f.write('// File generato da tools/prepara_campioni.py: non modificare a mano.\n')
        f.write('// Posizioni in campioni (mono, %d Hz, 16 bit) dentro assets/samples/<strumento>.bin\n' % SR)
        f.write('// oneshot: [inizio, lunghezza, picco]  sustain: [inizio, lunghezza, loopInizio, loopFine, picco] (loop relativo all\'inizio)\n')
        f.write('export const SAMPLE_RATE = %d;\n' % SR)
        f.write('export type InstMap = { lo: number; hi: number; oneshot: Record<string, number[]>; sustain: Record<string, number[]> };\n')
        f.write('export type SampleMapT = { flute: InstMap; violin: InstMap; piano: InstMap; guitar: InstMap; bass: InstMap; drums: Record<string, number[]> };\n')
        f.write('export const SAMPLE_MAP: SampleMapT = ' + json.dumps(mappa) + ';\n')
    print('fatto: %.1f MB di suoni' % (totale / 1e6))


if __name__ == '__main__':
    main(sys.argv[1])
