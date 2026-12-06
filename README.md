# APP DIMO SMARTPHONE

**Draw it. Hear it.** App companion di DIMO, lo strumento musicale educativo che trasforma i disegni dei bambini (8–10 anni) in musica. È una **web app per smartphone**: si apre dal browser del telefono e si può aggiungere alla schermata Home come un'app.

- **Prova online**: https://federicomaida.github.io/APP-DIMO-SMARTPHONE/ (dopo aver attivato GitHub Pages, vedi sotto)
- **Prova sul computer**: `python3 -m http.server 8080` in questa cartella, poi apri http://localhost:8080

## Cosa c'è

| Schermata | Contenuto |
|---|---|
| Onboarding (3 passi) | Benvenuto, consenso dei genitori e "How it works" con i 4 punti uno alla volta, tutti con volti naïf. Help and tutorial porta all'ultima pagina |
| Home | Riquadro di attesa, *Scan the drawing* e *Use phone camera instead*, linea che scorre durante la scansione. Dopo: melodia letta, colori (5 strumenti) e forme (4 percussioni) accesi o spenti, drum matrix a 8 passi, Preview and play, Speed, Scale (Pentatonic, Major, Minor), Transpose, REC, Save it, Scan another |
| Library | Pulsante All e due menu a tendina (dropdown) When e Mood, filtri attivi come tag rimovibili, calendario mensile con puntini, Export PDF su ogni foglio, scheda con Play, Share, Export PDF, Delete |
| Report | Doppia tab Children / Groups, nomi che vanno a capo, con aggiungi e modifica, tre grafici a pastello |
| Profile (icona in alto a destra) | Account e impostazioni: lingua EN/IT, consenso dei genitori, aiuto, rivedi l'introduzione |

## Regole del disegno

- **Linee colorate = melodia**: rosso chitarra, giallo violino, verde flauto, blu piano, nero basso. Sinistra → destra è il tempo, in alto acuto, in basso grave.
- **Forme piene = batteria**: cerchio kick, triangolo clap, rombo hi-hat, rettangolo snare. La posizione orizzontale decide il passo (1–8). Si legge anche la striscia della matrice fisica, se è nella foto.
- Nella drum matrix si aggiungono o tolgono segni toccando le celle, al massimo **3 per riga**.

## Com'è fatta

Niente framework né passaggi di compilazione: HTML, CSS e JavaScript.

```
index.html            filtri SVG del pastello a cera e del pennarello
css/app.css           stile (bianco, pastelli pieni, Gochi Hand + Inter, griglia di 8)
js/app.js             schermate e interazioni
js/draw.js            icone a mano, volti naïf, forme, miniature, grafici
js/audio.js           suono in loop (Web Audio) e REC
js/store.js           dati salvati solo sul telefono (localStorage + IndexedDB)
js/i18n.js            testi inglese/italiano
js/dimo-core.js       lettura della foto e calcolo del suono (compilato da core/)
core/*.ts             sorgente TypeScript: lettura di foglio, forme, matrice; mix dei campioni
assets/samples/*.wav  suoni degli strumenti della v8 di lettore-disegni (mono, 22 050 Hz)
assets/fonts/         Gochi Hand e Inter (licenza SIL Open Font)
```

Per ricompilare il nucleo dopo una modifica in `core/`: `npm install` e poi `npm run build`.

Note: il collegamento al dispositivo DIMO è simulato (non esiste ancora un'interfaccia del dispositivo): *Scan the drawing* legge una foto d'esempio. *Use phone camera instead* legge davvero la foto scattata con il telefono. I dati d'esempio (6 bambini, 2 gruppi, 22 melodie) si possono modificare o cancellare dall'app.

## Pubblicarla con GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → Branch `main`, cartella `/ (root)` → Save. Dopo un minuto l'app è all'indirizzo qui sopra.

## Crediti

Lettura del disegno e campioni audio dal repository [tobiaseu/lettore-disegni](https://github.com/tobiaseu/lettore-disegni). Font Gochi Hand (Huerta Tipográfica) e Inter (Rasmus Andersson), licenza SIL OFL. Riferimenti visivi: poster IKEA a pastello a cera e locandina NoART.

## Regole di interfaccia

Linee nere dritte; il segno a mano solo nei titoli di pagina e dei grafici. Tab bar scura arrotondata in basso con 3 voci (Home, Library, Report): la pagina attiva è una pillola bianca con icona e nome. Ogni pulsante ha uno stato al passaggio del mouse e uno alla pressione. CTA primaria piena, secondaria con bordo, terziaria come link. Colore mai come unico segnale (ogni lettura ha anche il testo "found / not found"). Bersagli di almeno 48 punti, contrasto del testo almeno 4.5:1, errori accanto al campo, conferma prima di eliminare. Il volume si regola con i tasti del telefono.
