# Rainaldi · Consegna della demo di ispezione

**Fase 1 · demo locale.** Aprire [Rainaldi su questo computer](http://127.0.0.1:3090/). I quattro pulsanti richiamano le viste architettoniche. Trascinare per ruotare e usare rotella o gesto a due dita per lo zoom. Se il 3D è indisponibile, la demo presenta il poster. [Misure, selezione e materiali](ASSET_AUDIT.md)

## File da riutilizzare

| Percorso | Contenuto |
|---|---|
| `assets/3d-building/original/261119_Rainaldi_3D.fbx` | Sorgente Vectorworks |
| `assets/3d-building/textures/` | Immagini estratte, identificate dal digest |
| `assets/3d-building/processed/rainaldi-source.blend` | Scena importata e impacchettata |
| `assets/3d-building/processed/rainaldi-materials.blend` | Scena di lavoro con correzioni ai materiali |
| `assets/3d-building/processed/rainaldi-{reference,selection,web}.glb` | Riferimento integrale, selezione e modello servito |
| `assets/3d-building/processed/before-opaque-fix/` | Copie per il confronto del difetto di trasparenza |
| `assets/3d-building/processed/` | Quattro screenshot numerati, tavola `views.png`, `rainaldi-poster.webp`, manifest texture, audit Blender/glTF, benchmark e log |
| `scripts/rainaldi/` | Import, analisi FBX, mappe, esportazione e prova browser |
| `demos/rainaldi/` | Viewer React Three Fiber, build, Compose isolato e validatori |

La demo usa Three 0.187.0, Fiber 9.8.2 e React 19.3.1 con lockfile proprio. Il sito principale conserva le proprie dipendenze. Il progetto Compose della demo espone solo la porta di loopback 3090 e monta in sola lettura il GLB web e il poster. I sorgenti proprietari e gli screenshot restano esclusi da Git.

## Ripresa locale

Con il servizio attivo basta aprire il link. Per ripetere in futuro i controlli sul derivato esistente dalla radice:

```powershell
node demos/rainaldi/validate.mjs assets/3d-building/processed/rainaldi-web.glb
node demos/rainaldi/validate-decoded.mjs assets/3d-building/processed/rainaldi-web.glb
node scripts/rainaldi/browser-check.mjs web
```

L’ultimo comando aggiorna le misure e gli screenshot privati. Per ricostruire **solo il viewer** su un’altra postazione servono i due derivati privati nei percorsi del Compose, Docker e Node/npm. Dalla cartella `demos/rainaldi/` eseguire `npm ci`, `npm run build` e `docker compose up -d --build`. La validazione e la visione di una copia esistente non richiedono Blender.

## Verifiche e limiti

- Build TypeScript e Docker della demo riuscite. Le prove browser archiviate coprono le quattro viste, rotazione e zoom, senza errori segnalati. Il controllo del fallback ha mostrato il poster con richiesta GLB interrotta. Layout verificato anche a 390 px.
- Al collaudo finale il poster passato anche al canvas disabilitava i pulsanti dopo il caricamento del modello. Il viewer ora attiva il poster tramite il gestore degli errori. Dopo la build della sola demo, Chrome ha prodotto quattro immagini distinte e ha risposto a rotazione e zoom. Entrambe le prove di errore (GLB irraggiungibile e WebGL disabilitato) hanno mostrato il poster. Il controllo è registrato in `processed/resume-acceptance.json`.
- Per il sito sono passati lint, typecheck, 8 test unitari e la build Docker standalone. Playwright ha superato 15/15 test con i contenuti di riferimento in una preview isolata. Sulla preview editoriale già in uso, 13/15 sono passati: due test cercavano per nome progetti in evidenza assenti dalla selezione attesa. Il confronto con la fixture pulita isola la differenza nei contenuti. Homepage, backend, database e configurazione delle preview del sito sono fuori dal diff della Fase 1.
- Prima della Fase 2, scegliere con lo studio la facciata e il dettaglio guida, confrontare vetri e intonaci con una tavola approvata e provare il modello su un telefono reale. Usare il poster se il dispositivo non sostiene il rendering. Concordare i diritti del derivato prima di renderlo accessibile all’esterno.

## Fase 2 · demo cinematografica

Aprire la [sequenza a scorrimento](http://127.0.0.1:3090/cinematic/) o la [vista libera](http://127.0.0.1:3090/). Le cinque scene usano otto pose, definite nello [storyboard](CINEMATIC_STORYBOARD.md). Scorrere in entrambi i sensi oppure scegliere un capitolo con la tastiera. Il collegamento alla scheda salta il percorso. La fine della sezione rilascia il contenuto nel normale flusso della pagina.

La regia è nel commit locale `e3bdf91`, branch `feat/rainaldi-cinematic-scroll`, figlio di `531da3d`. Il GLB servito conserva il digest della Fase 1. Il viewer carica Three/Fiber su richiesta. Motion 14.14 collega il progresso della sezione alla camera; React aggiorna i titoli solo al cambio di capitolo. Il layout stretto adatta la distanza, usa DPR 1 e spegne le ombre dinamiche. Con movimento ridotto presenta il poster e il percorso testuale, senza richiedere il GLB. Un errore di caricamento, WebGL indisponibile o la perdita del contesto attivano la composizione statica.

### File e prove visive

- `demos/rainaldi/cinematic/` contiene pagina HTML, componente editoriale, foglio di stile, definizione dei capitoli, interpolazione e scena. Lockfile, TypeScript, build e contesto Docker della demo comprendono la seconda pagina e i font locali. La configurazione ESLint distingue il viewer statico dalle pagine Next.
- Le prove restano nell’archivio privato `assets/3d-building/processed/cinematic/`. La [tavola delle cinque scene](../../assets/3d-building/processed/cinematic/storyboard.png) raccoglie gli screenshot a 0, 25, 50, 75 e 100%. I PNG a piena risoluzione si chiamano `1440-0.png`, `1440-25.png`, `1440-50.png`, `1440-75.png` e `1440-100.png`. Il [video del percorso avanti e indietro](../../assets/3d-building/processed/cinematic/rainaldi-scroll.webm) è stato registrato in Chrome a 1280 × 800.
- Per ripetere il collaudo con la demo attiva, dalla radice eseguire `node scripts/rainaldi/cinematic-check.mjs`, `node scripts/rainaldi/cinematic-fallback.mjs --record` e `node scripts/rainaldi/cinematic-gpu.mjs`. Servono Chrome, le dipendenze di test della radice e la cartella privata dei derivati. Come per la Fase 1, la build della demo si esegue dentro `demos/rainaldi/` con `npm ci`, `npm run build` e `docker compose up -d --build inspection`.

### Misure del 27 novembre 2026

Chrome su Windows, AMD Radeon via D3D11, rete loopback. Una sessione nuova per viewport. Il tempo al modello comprende l’attesa automatizzata del segnale di disponibilità e dei font. Il frame è l’intervallo tra callback di animazione durante 50 passi di scroll. Il tempo CPU somma i task del thread principale nella stessa finestra. I formati mobili sono emulati sul desktop.

| Viewport | Modello e font | Frame mediano / P95 | CPU su 50 passi | CLS |
|---|---:|---:|---:|---:|
| 1920 × 1080 | 1,33 s | 16,7 / 17,3 ms | 212 ms | 0,00004 |
| 1440 × 900 | 2,00 s | 16,6 / 17,3 ms | 178 ms | 0,00008 |
| 768 × 1024 | 1,42 s | 16,7 / 16,9 ms | 213 ms | 0,00018 |
| 375 × 812 | 1,40 s | 16,7 / 17,0 ms | 208 ms | 0,00058 |
| 667 × 320 | 1,17 s | 16,6 / 17,2 ms | 160 ms | 0,00050 |

A 1440 × 900 una prova separata con timer GPU WebGL ha rilevato 6,59 ms mediani e 7,51 ms al P95 su 79 campioni, dal primo disegno indicizzato alla fine del relativo batch. Le misure grezze sono in `performance.json` e `gpu.json`. I piccoli spostamenti di layout misurati restano inferiori a 0,001. I cinque viewport non hanno mostrato overflow orizzontale né errori di console durante il percorso normale.

### Verifiche di accettazione

- Quattro modalità statiche provate: preferenza di movimento ridotto, WebGL assente, richiesta del modello interrotta e perdita del contesto durante la visualizzazione. In tutti i casi poster, testo e collegamento alla scheda funzionano.
- Tastiera, gesto touch emulato, ritorno ai capitoli precedenti e vista libera verificati. A scroll stabilizzato la vista al 50% ha restituito gli stessi pixel all’andata e al ritorno.
- Il campionamento di 1.001 posizioni per tre proporzioni del canvas ha rilevato almeno 1,86 m fra la camera e il bounding box complessivo. Passo angolare massimo 0,31° per incremento di 0,001 del progresso. La verifica numerica integra il controllo visivo delle cinque scene.
- Verificati lint, TypeScript, build Docker della demo e dello standalone MVP, 8 test unitari. Sullo standalone, 7 E2E superati e 8 riservati alla preview. Nella fixture editoriale temporanea con dati di riferimento, 15/15 superati.
- Sulla preview esistente a 3080, 13/15 superati. Un test si aspetta Torri Spadini dopo un avanzamento; oggi Torri Spadini è la prima scheda e la successiva è Secchetto. L’altro si aspetta Residenza con giardino premendo Home. Sono aspettative legate ai dati della fixture. Le stesse specifiche passano sulla fixture; i contenuti CMS sono stati consultati in sola lettura.

### Rollback e passaggio alla Fase 3

Con working tree pulito, per ripristinare la sola ispezione passare al branch `feat/rainaldi-inspection` al commit `531da3d`. Da `demos/rainaldi/`, eseguire `npm ci`, `npm run build` e `docker compose up -d --build inspection`. Per riattivare entrambe le pagine ripetere sul branch cinematico. Il rollback riguarda il servizio di demo sulla 3090.

Prima di integrare la sequenza nella hero, far approvare allo studio prospetti, testi e finiture. Provare Safari/iOS e un telefono fisico di fascia media su rete mobile, quindi decidere le soglie per preferire il poster. Verificare i diritti di distribuzione del derivato. Per il primo collaudo nell’MVP usare un’opzione disattivata di default e conservare hero fotografica, CTA e contenuti CMS come percorso di ripristino.
