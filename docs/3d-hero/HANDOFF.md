# Rainaldi · Handoff

## Rainaldi 7.3

La 3080 serve il velo fullscreen avorio e pietra. Il marchio originale e la riga di avanzamento seguono il protocollo di readiness della 7.2. La dissolvenza parte dal primo frame verificato e lo scroll continua a guidare il modello. Oltre la Hero il velo libera il resto della Home anche durante l’attesa del modello. In Explorer il caricamento parte su richiesta e restituisce il focus al comando. [Home](http://127.0.0.1:3080/) · [Explorer](http://127.0.0.1:3080/esplora/rainaldi) · [Misure e rollback](ARCHITECTURAL_LOADER_V73.md)

[Schermata fullscreen](../../assets/3d-building/processed/home/v73/loader-1440-model-downloaded.png) · [Primo avvio](../../assets/3d-building/processed/home/v73/primo-caricamento.webm) · [GLB ritardato e transizione al 40%](../../assets/3d-building/processed/home/v73/transizione.webm)

## Rainaldi 7.2

Il caricatore in tavola usa il vettoriale derivato dal marchio della navbar. Le revisioni del frame sono `scroll-72` in Home e `orbit-2` nell’Explorer. Al disegno verificato la tavola si dissolve sul canvas e il poster viene smontato. [Audit e rollback](ARCHITECTURAL_LOADER_V72.md)

[Caricamento a cache fredda](../../assets/3d-building/processed/home/v72/after/primo-caricamento.webm) · [Transizione con rete e CPU emulati](../../assets/3d-building/processed/home/v72/after/transizione.webm) · [Fasi del marchio](../../assets/3d-building/processed/home/v72/after/avanzamento-logo.jpg)

## Rainaldi 7.1

Nella 7.1 la costruzione durante il caricamento usa cinque derivati WebP della regia, ciascuno con 121 posizioni. Il canvas entra dopo il primo draw verificato e lo smontaggio congiunto dei poster. I 18 gruppi e il contesto lavorano in radici separate. I checkpoint sono `165403a` per l’avvio e `30f85a6` per la regia. I derivati della sequenza sono locali e si rigenerano sulla stessa build del renderer. [Audit, istruzioni e rollback](SCROLL_SYNCHRONIZATION_AUDIT.md)

[Primo scroll a cache fredda](../../assets/3d-building/processed/home/v71/after/primo-scroll.webm) · [Cinematica e riavvolgimento](../../assets/3d-building/processed/home/v71/after/cinematica.webm) · [Confronto fotografico](../../assets/3d-building/processed/home/v71/confronto-70-71.jpg)

## Visual Experience 6.1

Nella verifica della 6.1, la 3080 serviva la nuova preview e la 3094 conservava la 6.0 approvata, commit `a2dc470`, con dati di riferimento e un renderer separato. Entrambe hanno prodotto il primo frame in Chrome. [6.0](http://127.0.0.1:3094/)

| Milestone | Checkpoint | Verifica locale |
| --- | --- | --- |
| M1 · Apertura LOBO STUDIO | `5b3c191` | Testata, CTA e transizione verso i quattro capitoli |
| M2 · Quartiere | `8e3e12d` | Camera condivisa, contesto stabile e costruzione avanti e indietro |
| M3 · Architectural Explorer | `c7fec63` | Teaser desktop e mobile, immagine decodificata e destinazione esistente |
| M4 · Integrazione e collaudo | Commit di questo handoff | Preview Docker, regressioni, misure e prove visive |

La tavola confronta la 6.0 e la 6.1 a edificio completo, il passaggio delle logge e l’apertura LOBO STUDIO. Il video verificato in Chrome dura 24,64 s a 1280 × 800. [Confronto](../../assets/3d-building/processed/home/v6/environment/confronto-60-61.jpg) · [Mobile](../../assets/3d-building/processed/home/v6/environment/mobile-review.jpg) · [Video](../../assets/3d-building/processed/home/v6/environment/rainaldi-6-scroll.webm) · [Teaser](../../assets/3d-building/processed/home/v6/environment/teaser.jpg)

### Componenti e asset

- `editorial-composition.tsx` e `editorial.module.css` organizzano apertura e capitoli. `home-hero.tsx` seleziona i poster della scena e usa il protocollo frame `environment-1`.
- `Stage.tsx` monta `EnvironmentRoot` accanto ad `AssemblyRoot`. Quattro mesh instanziate condividono camera, luce e ombre con Rainaldi. L’hash SHA-256 del GLB è `646d920a7208d57852d683fe0f75564f2e850ced43f123d8e380629d0ab6ceae`. [Regia, quote e materiali](HERO_6_ART_DIRECTION.md#apertura-e-quartiere-della-61)
- Geometrie del quartiere e due texture procedurali sono create per questa preview e non richiedono licenze di terzi. I dieci WebP derivano dalla scena e occupano 833.348 byte. Screenshot e video sono riprese del browser. I derivati che raffigurano Rainaldi seguono le autorizzazioni del modello di partenza. Gli asset della revisione restano nell’archivio locale escluso da Git. [Poster](../../assets/3d-building/processed/home/v6/posters/environment)
- Prima del profilo Studio, `ExplorerPreview` riusa il poster completo e apre la scheda Rainaldi se visibile nel catalogo. Nella copia editoriale verificata il link apre `/progetti`. [Piano Explorer](../architecture/ARCHITECTURAL_EXPLORER_PLAN.md)

### Prestazioni

Chrome locale e DPR 1, tre contesti freschi per formato dopo una visita di riscaldamento. Il primo frame misura il tempo dalla navigazione al messaggio di disponibilità del renderer. Il P95 dello scroll misura gli intervalli fra gli aggiornamenti del documento durante 80 incrementi. [Dati 6.0](../../assets/3d-building/processed/home/v6/recovery/performance.json) · [Dati 6.1](../../assets/3d-building/processed/home/v6/environment/performance.json)

| Metrica | Desktop 6.0 → 6.1 | Mobile emulato 6.0 → 6.1 |
| --- | ---: | ---: |
| Primo frame mediano | 2,039 → 2,015 s | 1,821 → 1,978 s |
| P95 dello scroll, intervallo delle tre prove | 16,8–16,9 → 16,9–17,3 ms | 16,8–16,9 → 16,9–17,2 ms |
| CLS iniziale | 0,0021 → 0,0102 | 0,0009 → 0,0022 |
| CLS aggiuntivo durante lo scroll | 0 → 0 | 0 → 0 |
| Long task all’avvio per prova | 5–7 → 7–8 | 5 → 7 |
| Long task durante lo scroll · errori console | 0 · 0 → 0 · 0 | 0 · 0 → 0 · 0 |

Una seconda prova misura gli aggiornamenti del renderer lungo uno scroll di 4,5 s. Il P95 resta a 20 ms su desktop e passa da 18 a 19 ms sul mobile emulato. Le chiamate WebGL rilevate stimano +7 draw call e +18.550 triangoli su desktop, ombre incluse, e +4 draw call e +8.436 triangoli nel profilo compatto. A vista completa le chiamate passano da 190 a 197 su desktop e da 99 a 103 su mobile. [Cadenza](../../assets/3d-building/processed/home/v6/environment/cadence.json) · [Chiamate WebGL](../../assets/3d-building/processed/home/v6/environment/render-cost.json)

Il GLB trasferisce 2.446.590 byte in entrambe le versioni. In una sessione per formato la richiesta del GLB impiega 637 → 936 ms su desktop e 249 → 243 ms su mobile. Il bundle del frame impiega 1.479 → 1.367 ms e 55 → 60 ms rispettivamente. Sono singoli campioni di rete locale. Il poster di apertura 6.1 pesa 121.314 byte su desktop e 23.838 byte in verticale. La memoria CPU/GPU resta da misurare. [Tempi e risorse](../../assets/3d-building/processed/home/v6/environment/render-cost.json)

### Verifiche e riproduzione

Superati build del renderer, build Docker delle preview e dello standalone, TypeScript, lint, 8 unit test e 15 E2E. La verifica locale copre 72 URL con esito 200, inclusa la pagina login CMS, e cinque viewport (1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812 e 667 × 320). Verificati tastiera, touch emulato, portfolio, navigazione, teaser, scroll inverso, resize a canvas montato, reload e ritorno dalla 5.0. I gruppi visibili sono 2/6/10/15/18/18 a camera fissa e cinematografica. Passano anche le prove con GLB ritardato al 40%, renderer obsoleto, movimento ridotto, WebGL indisponibile, GLB interrotto e JavaScript assente. Il poster iniziale si smonta al primo frame e il fallback usa la vista completa. [Gruppi](../../assets/3d-building/processed/home/v6/environment/editorial-assembly/groups.json) · [Resize e cache](../../assets/3d-building/processed/home/v6/environment/resize-cache.json) · [Percorsi HTTP](../../assets/3d-building/processed/home/v6/environment/routes.json)

```powershell
npm --prefix demos/rainaldi run build
npm run typecheck
npm run lint
npm run test:unit
docker build --target production --tag lobostudio-environment-check .
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
$env:LOBO_E2E_PREVIEW = '1'
npm run test:e2e
$env:RAINALDI_EDITORIAL_QA = '1'
node scripts/rainaldi/assembly-regression.mjs --editorial
node scripts/rainaldi/hero4-check.mjs views --editorial
node scripts/rainaldi/hero4-check.mjs handover --editorial
node scripts/rainaldi/hero4-check.mjs fallback --editorial
node scripts/rainaldi/hero4-check.mjs teaser --editorial
node scripts/rainaldi/hero4-check.mjs performance --editorial
node scripts/rainaldi/hero4-check.mjs video --editorial
```

I WebP si rigenerano con `node scripts/rainaldi/hero4-check.mjs posters --editorial` sulla preview 6.1. Restano il collaudo su Safari/iOS, telefono fisico e rete mobile e la revisione del quartiere con lo studio. Per l’Explorer servono tavole, perimetri e modelli autorizzati.

### Rollback dalla 6.1 alla 6.0

Per il confronto usare la 3094. Se il container è fermo, avviarlo con `docker start rainaldi-review-a2dc470`. Per riportare la 3080 alla baseline, salvare le eventuali modifiche locali e ricostruire il renderer e il solo servizio `preview` dalla revisione approvata. Compose riusa il volume `lobostudio_cms-data`.

```powershell
git switch fix/rainaldi-hero-6-cinematic-recovery
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
```

Per riaprire la 6.1, selezionare `feat/rainaldi-environment-explorer-foundation` e ripetere le due build. Attendere il primo frame sulla 3080 e verificare il link del teaser.

## Recupero cinematografico 6.0

La 6.0 recuperata ha costituito la base approvata per la Home locale. Le tre copie storiche usano dati di riferimento e bundle del renderer propri. Docker associa la 3092 all’immagine `lobostudio-rainaldi-history:48e00aa` e la 3093 all’immagine `lobostudio-rainaldi-history:d6fa236`. [Recuperata](http://127.0.0.1:3094/) · [Originale](http://127.0.0.1:3092/) · [Semplificata](http://127.0.0.1:3093/)

I cinque poster di apertura e le cinque viste complete si trovano in `assets/3d-building/processed/home/v6/posters/recovery`. Si rigenerano sulla 3091 con `node scripts/rainaldi/hero4-check.mjs posters --editorial`. Gli script editoriali salvano le prove della revisione in `processed/home/v6/recovery`. [Regia e diagnosi](HERO_6_ART_DIRECTION.md#recupero-cinematografico) · [Confronto](../../assets/3d-building/processed/home/v6/recovery/confronto.jpg) · [Video](../../assets/3d-building/processed/home/v6/recovery/rainaldi-6-scroll.webm)

Il confronto usa gli stessi sei progressi per tutte e tre le versioni e copre 1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812 e 667 × 320. Il video verificato in Chrome dura 23,72 s a 1280 × 800. La prova con GLB ritardato conferma che il primo frame segue il 40% dello scroll. Il poster si smonta quando arriva il frame. Il ramo statico funziona con movimento ridotto, WebGL indisponibile, GLB interrotto e JavaScript assente. Il resize a canvas montato, il reload e il ritorno dalla 5.0 preservano la costruzione. [Resize e cache](../../assets/3d-building/processed/home/v6/recovery/resize-cache.json) · [Gruppi](../../assets/3d-building/processed/home/v6/recovery/editorial-assembly/groups.json) · [Percorsi HTTP](../../assets/3d-building/processed/home/v6/recovery/routes.json)

### Rollback della 6.0

Per il confronto aprire la 3092 o la 3093. Se i container storici sono fermi, avviarli con `docker start rainaldi-review-48e00aa rainaldi-review-d6fa236`. Per riportare la 3080 alla versione `d6fa236`, conservare eventuali modifiche locali e ricostruire il renderer e il solo servizio `preview` dal branch storico. Il Compose rimonta il volume `lobostudio_cms-data`.

```powershell
git switch fix/visual-experience-harmony
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
```

Per tornare alla revisione recuperata, selezionare `fix/rainaldi-hero-6-cinematic-recovery` e ripetere le due build. Verificare la Home e il caricamento 3D dopo il riavvio.

## Visual Experience 6 · cronologia

La homepage della 3080 usa il volume CMS locale. La 3091 usa i contenuti di riferimento. Entrambe accettano `?hero=editorial`, `immersive` (5.0), `construction`, `cinematic` e `original`. I due ambienti servono il renderer con impronta nell’URL e cache disabilitata per HTML e JavaScript del frame. Il modello di costruzione è quello della 5.0.

[Storyboard](HERO_6_ART_DIRECTION.md) · [Home locale](http://127.0.0.1:3080/) · [Versione 5.0](http://127.0.0.1:3080/?hero=immersive) · [Video dello scroll](../../assets/3d-building/processed/home/v6/rainaldi-6-scroll.webm) · [Provini delle pagine](../../assets/3d-building/processed/home/v6/pagine-confronto.jpg)

La revisione a inquadratura continua usa le stesse fasi su fondo e riquadro fissi. Il video e le catture della revisione sono nell’archivio locale. [Video della revisione](../../assets/3d-building/processed/home/v6/continuous/rainaldi-6-scroll.webm) · [Profilo e contatti](../../assets/3d-building/processed/home/v6/continuous/profilo-1440.jpg) · [Portfolio](../../assets/3d-building/processed/home/v6/continuous/progetti-1440.jpg)

### Riprodurre il collaudo

Dalla root, `npm --prefix demos/rainaldi run build` costruisce il renderer. Il Compose di collaudo monta GLB e poster dall’archivio privato. I poster e le catture della revisione a riquadro fisso sono archiviati nelle cartelle `posters/continuous` e `continuous` sotto `processed/home/v6`.

```powershell
docker compose -f docker/rainaldi-home/compose.yaml up -d --build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
$env:LOBO_E2E_PREVIEW = '1'
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
npm run test:e2e
node scripts/rainaldi/editorial-review.mjs
$env:RAINALDI_EDITORIAL_QA = '1'
node scripts/rainaldi/assembly-regression.mjs --editorial
node scripts/rainaldi/hero4-check.mjs fallback --editorial
node scripts/rainaldi/hero4-check.mjs handover --editorial
node scripts/rainaldi/hero4-check.mjs performance --editorial
node scripts/rainaldi/hero4-check.mjs video --editorial
```

Attendere HTTP 200 sulla Home dopo la ricreazione del container. Il gateway sulla 3091 può rispondere 502 mentre Next avvia il server. Impostare `LOBO_E2E_BASE_URL` sulla 3091 per ripetere la suite con i dati di riferimento. I confronti usano gli screenshot nelle cartelle `before` e `after` sotto `processed/home/v6`.

Chrome verifica **2, 6, 10, 15, 18 e 18 gruppi** alle posizioni 0%, 20%, 40%, 60%, 82% e 100%. Il controllo a camera bloccata legge i gruppi effettivi e confronta anche i fotogrammi. La prova con GLB ritardato verifica il primo frame al 40% e la simulazione del renderer obsoleto verifica il passaggio al poster. I cinque viewport obbligatori hanno superato lo scroll nei due sensi. Le prove del poster coprono anche WebGL assente, modello indisponibile, JavaScript assente e movimento ridotto. [Benchmark e causa del layout shift](HERO_6_ART_DIRECTION.md#stabilità-durante-i-cambi-di-tavola)

Le build Docker delle due preview e dello standalone, la build del renderer, TypeScript, ESLint e 8 test Vitest sono passati. Playwright supera 15 prove sulla 3080 e 15 sulla 3091. La verifica HTTP sulla 3080 copre le 57 schede elencate dall’archivio e le quattro categorie. Il controllo SQLite in sola lettura ha prodotto lo stesso SHA-256 logico prima e dopo la ricreazione del container. Per l’anteprima fotografica, le gesture sono pronte quando si apre il dialog, dopo il caricamento del componente.

Restano il collaudo su Safari/iOS e su un telefono fisico con rete mobile, la revisione visiva dello studio e la conferma dei diritti di distribuzione del derivato Rainaldi prima di una preview esterna. [Prossimi passi](../NEXT_STEPS.md)

### Rollback locale

Il link con `?hero=immersive` apre subito la regia 5.0 dentro la nuova cornice. Per renderla predefinita nella preview corrente, eseguire dalla root i comandi seguenti.

```powershell
$env:LOBO_RAINALDI_HERO = 'premium'
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --no-deps preview
```

Per ripristinare la 6.0 impostare `editorial` e ripetere lo stesso comando. Per il rollback di tutto il sito, dal working tree con le modifiche committate selezionare il branch `feat/rainaldi-hero-premium-polish` a `fd531a1`, impostare `premium`, ricostruire il renderer e ricreare le due preview con i rispettivi Compose. Il progetto Docker `lobostudio` riutilizza lo stesso volume `cms-data`. [Workflow operativo](../../AGENTS.md)

## Demo di ispezione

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

## Fase 3 · Hero Rainaldi nella Home

| Modalità | Anteprima locale |
| --- | --- |
| Fotografica | [Hero originale](http://127.0.0.1:3091/?hero=original) |
| Cinematografica | [Edificio completo](http://127.0.0.1:3091/?hero=cinematic) |
| Costruzione progressiva | [Construction Reveal](http://127.0.0.1:3091/?hero=construction) |

### Sequenza, asset e file

- `app/page.tsx` seleziona la variante dietro un flag server riservato alla preview locale di sviluppo. Le varianti 3D usano il titolo, il sottotitolo, l’introduzione e la CTA del CMS. Il film di apertura è disponibile nel carosello e salta l’autoplay nella prima vista 3D. Il collegamento in fondo alla hero porta direttamente a Progetti in evidenza.
- `components/rainaldi/home-hero.tsx` e il modulo CSS gestiscono poster, layout e passaggio del progresso Motion al renderer. Gateway e iframe sono sulla stessa origine. Il frame verifica l’origine e la finestra che invia lo scroll, disegna su richiesta durante la visibilità della hero e si smonta al fallback. DPR massimo 1,5 su desktop e 1 sul layout compatto. Layout con movimento ridotto statico e poster dell’edificio completo.
- `demos/rainaldi/home/` rimappa i 3.809 pezzi della selezione ai livelli della gerarchia Vectorworks nel GLB di riferimento. I 18 gruppi crescono dalla propria base con una curva morbida guidata dallo scroll. I file in `demos/rainaldi/cinematic/` riusano gli otto keyframe. Nel Reveal la camera tiene in campo la crescita, poi percorre i dettagli e torna alla vista d’insieme. Facciate, logge, serramenti e fotovoltaico conservano le superfici e i materiali della selezione.
- `rainaldi-construction.glb` pesa 6.041.548 byte contro 4.869.236 byte di `rainaldi-web.glb`. Contiene 90 mesh, 828.081 triangoli, 23 materiali e 16 immagini. Validazione glTF a zero errori, anche dopo decodifica Meshopt, con 11 avvisi sui tangenti. In entrambi i GLB l’unico materiale con alpha blend è Vetro Grigio Rainaldi con alpha 0,5. I checksum HTTP coincidono con i file locali. I GLB e i poster rimangono nell’archivio asset privato escluso da Git e dalla build del sito.
- `docker/rainaldi-home/` avvia l’istanza di test su 127.0.0.1. I bind degli asset sono in sola lettura e i dati di riferimento del CMS risiedono in una directory temporanea. `scripts/rainaldi/home-check.mjs` ripete le verifiche browser e scrive gli artefatti di QA nell’archivio privato.

### Avvio e rollback della preview locale

Dalla root, con dipendenze installate via `npm ci` alla root e in `demos/rainaldi`, riusa i derivati preparati nella Fase 1 e nella Fase 3. Se manca solo il derivato per la costruzione, esegui `node demos/rainaldi/home/prepare-construction.mjs` con `rainaldi-reference.glb`, `rainaldi-selection.glb` e `rainaldi-poster.webp` già disponibili in `assets/3d-building/processed/`. Per avviare il container servono entrambi i file `home/start.webp` e `home/start-portrait.webp`. Se manca uno dei due ma il GLB è già pronto, usa una copia di `rainaldi-poster.webp` come file temporaneo. Dopo che la Home risponde sulla 3091, il comando di cattura li rigenera dalla scena.

```powershell
npm --prefix demos/rainaldi run build
docker compose -f docker/rainaldi-home/compose.yaml up -d --build
node scripts/rainaldi/home-check.mjs poster
```

Il Compose dedicato preimposta `construction`. Nella stessa shell si può impostare `$env:LOBO_RAINALDI_HERO = 'cinematic'` oppure `'construction'` e riapplicare il Compose. Nelle due modalità 3D i link `?hero=` consentono il confronto. Per ripristinare la Home fotografica su tutta la porta 3091 imposta `$env:LOBO_RAINALDI_HERO = 'original'` ed esegui il comando seguente. Il valore disattiva anche gli override via query.

```powershell
docker compose -f docker/rainaldi-home/compose.yaml up -d --force-recreate studio gateway
```

Per chiudere la preview dedicata usa `docker compose -f docker/rainaldi-home/compose.yaml stop`. Il flag resta disattivato in produzione e nella preview cliente.

### Prove visive e misure

In `assets/3d-building/processed/home/` trovi `assembly-storyboard.png`, gli scatti desktop e mobile `construction-*` ai sei progressi, `hero-comparison.png`, `construction-scroll.webm` e `performance-home.json`. Le misure si riferiscono a Chrome sul PC di sviluppo, con browser emulato a 375 × 812 e rete locale. Il P95 misura la cadenza di 60 requestAnimationFrame durante uno scroll programmato. Il tempo di modello pronto include inizializzazione, trasferimento, decodifica e primo fotogramma. Per la hero originale conta il dato di LCP.


| Viewport | Hero | LCP | Modello pronto | P95 frame | Video richiesti all’avvio |
| --- | --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | Originale | 772 ms | — | 16,8 ms | 1 |
| 1440 × 900 | Cinematografica | 492 ms | 2,81 s | 17,1 ms | 0 |
| 1440 × 900 | Construction Reveal | 404 ms | 2,33 s | 16,9 ms | 0 |
| 375 × 812 | Originale | 360 ms | — | 16,9 ms | 1 |
| 375 × 812 | Cinematografica | 404 ms | 2,46 s | 16,8 ms | 0 |
| 375 × 812 | Construction Reveal | 384 ms | 2,28 s | 16,8 ms | 0 |

CLS massimo del Reveal 0,00013. Le due modalità 3D ritardano il GLB fino alla visibilità della hero. La misura locale del trasferimento GLB è 112–135 ms per la costruzione. I tempi effettivi su rete mobile restano da misurare.

### Accettazione e limiti

- Chrome a 1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812 e 667 × 320 senza overflow orizzontale o errori JavaScript durante il percorso normale. Verificati rotellina, touch emulato e accesso alla sezione successiva da tastiera.
- Desktop e mobile hanno ricevuto lo stesso progresso all’andata e al ritorno nei sei punti. Differenza media massima tra fotogrammi abbinati 0,07 su 255, agli spigoli antialias al punto iniziale. Ritardando il GLB fino al 40%, la prima vista corrisponde al 40% già raggiunto. A scroll zero la differenza media tra poster e primo frame è 1,67 su desktop e 0,95 su mobile, con lo stesso riquadro.
- Fallback dell’edificio completo verificato con movimento ridotto, WebGL indisponibile e GLB interrotto. Con movimento ridotto il browser non richiede il GLB e accorcia la hero.
- Passano build del renderer e delle immagini Docker preview e standalone, TypeScript, lint, 8 test unitari e 15 E2E sulla copia di riferimento. Lo standalone serve la hero originale anche con flag impostato e risponde `404` alla richiesta del GLB.
- Riprodotte separatamente sulla preview editoriale 3080 due aspettative dipendenti dall’ordine. L’ordine corrente mostra Torri Spadini all’inizio e Secchetto dopo un avanzamento, mentre i test si aspettano Residenza con giardino all’inizio e Torri Spadini dopo un avanzamento. Entrambe le specifiche passano sui dati di riferimento. Log in `e2e-editor-order.log`.
- Prima della preview cliente restano la revisione dello studio, il collaudo Safari/iOS e su telefono fisico con rete mobile, la conferma dei diritti di distribuzione del GLB e la verifica dei controlli di accesso. [Prossimi passi](../NEXT_STEPS.md)

Branch `feat/rainaldi-home-hero`. Integrazione locale `4d6f145`, gruppi Vectorworks `fe83810`, regia sincronizzata, poster e script di verifica `9ffb043`.

## Hero 4.0 · Rainaldi a tutto schermo

La [Hero 4.0](http://127.0.0.1:3091/?hero=immersive) è la modalità predefinita del Compose locale dedicato. La [Fase 3](http://127.0.0.1:3091/?hero=construction), la [cinematografica con edificio completo](http://127.0.0.1:3091/?hero=cinematic) e la [hero fotografica](http://127.0.0.1:3091/?hero=original) restano selezionabili. Lo [storyboard 4.0](HERO_4_STORYBOARD.md) elenca le otto pose, i cinque capitoli e la distanza effettiva di scroll.

### Implementazione e ripristino

- `app/page.tsx` aggiunge `immersive` al flag della Home di sviluppo. `components/rainaldi/` dispone il canvas a tutta larghezza, le CTA e i testi in sovrimpressione. La tipografia usa Manrope e il breve testo del CMS. La navbar e il footer sono quelli della Home.
- `demos/rainaldi/home/` definisce la regia e rimappa la sequenza temporale dei 18 gruppi del GLB da 6.041.548 byte già verificato. L’ingombro di quattro solai e della copertura produce la traccia iniziale. Il modello si completa all’82%, poi la vista si apre verso il prospetto con il fotovoltaico. Il canvas usa DPR 1 per limitare il costo della superficie più grande.
- `docker/rainaldi-home/` monta in sola lettura i poster derivati. `scripts/rainaldi/hero4-check.mjs` acquisisce poster, fotogrammi e video e registra le misure. Gli artefatti rimangono in `assets/3d-building/processed/home/v4/`.

Per avviare la variante da un checkout con i derivati della Fase 3, crea `assets/3d-building/processed/home/v4/posters/`. Se mancano, inizializza `start.webp`, `start-portrait.webp`, `start-landscape.webp`, `complete.webp`, `complete-portrait.webp` e `complete-landscape.webp` come copie del poster completo della Fase 3. Il comando `posters` le sostituisce con le viste corrette dopo l’avvio.

```powershell
npm --prefix demos/rainaldi run build
docker compose -f docker/rainaldi-home/compose.yaml up -d --build
node scripts/rainaldi/hero4-check.mjs posters
```

Per il confronto immediato apri il link della Fase 3. Per ripristinarla come predefinita su tutta la 3091, imposta `$env:LOBO_RAINALDI_HERO = 'construction'` e riapplica il Compose dedicato. Il valore `original` spegne anche gli override nella query. Gli ambienti con il flag disattivato servono la Home fotografica.

### Artefatti e verifica

Il [confronto prima/dopo](../../assets/3d-building/processed/home/v4/prima-dopo.png), la [sequenza in fotogrammi](../../assets/3d-building/processed/home/v4/storyboard.png) e i video [Fase 3](../../assets/3d-building/processed/home/v4/before/scroll.webm) e [Hero 4.0](../../assets/3d-building/processed/home/v4/rainaldi-4-scroll.webm) sono nell’archivio locale. La registrazione della 4.0 percorre la sequenza in entrambi i sensi e prosegue fino ai progetti.

| Viewport | Primo fotogramma Fase 3 → 4.0 | Intervallo frame P95 Fase 3 → 4.0 | LCP 4.0 |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 1,63 → 2,32 s | 16,9 → 17,0 ms | 456 ms |
| 375 × 812 emulato | 1,57 → 2,09 s | 17,1 → 17,0 ms | 372 ms |

Tre sessioni per modalità sulla stessa installazione Chrome e rete locale, con server già avviato e ordine alternato. Le colonne riportano le mediane. Il primo fotogramma è il segnale WebGL, seguito dalla dissolvenza di 160 ms. Il P95 misura la cadenza del browser su 80 callback di animazione durante lo scroll. L’apertura è vicina alla baseline del 28 novembre della Fase 3, pari a 2,33 s e 2,28 s, e costa circa 0,69 s e 0,53 s in più rispetto alla prova affiancata. Il CLS massimo della 4.0 è 0,00098.

- Cinque viewport verificati da 375 × 812 a 1920 × 1080, incluso il formato basso da 667 × 320. Verificati scroll inverso, rotellina, tastiera, touch emulato e uscita verso i progetti. Le sette viste ripetute in senso inverso coincidono su desktop e restano entro 0,44 punti RGB medi su 255 sul mobile emulato.
- La prova poster → WebGL registra una differenza media per canale inferiore a un punto su 255 nelle tre composizioni campionate, con riquadro invariato. Il poster del palazzo completo è verificato con movimento ridotto, WebGL assente, trasferimento GLB interrotto e JavaScript spento.
- Nelle 1.001 pose campionate, la distanza minima dal riquadro 3D complessivo è 10,94 m. Il massimo cambio di direzione tra campioni consecutivi è 0,26°. Il digest del GLB servito è quello della Fase 3.
- Build Docker della preview e dello standalone, TypeScript, lint e 8 unit test superati. I 15 E2E della copia di riferimento coprono anche il titolo della nuova modalità e il controllo axe sulla Home. Lo standalone serve la hero originale e la richiesta GLB risponde 404.
- Safari/iOS, trackpad, telefono fisico e rete mobile restano da collaudare prima della preview cliente, con verifica dei diritti sul derivato e delle regole di accesso.

Branch `feat/rainaldi-hero-4`, checkpoint `41225ef` per il layout e `cff5181` per la regia. La Fase 3 è sul branch `feat/rainaldi-home-hero` a `b0ddef4`.

## Hero 4.0 · Correzione del renderer locale

Il sintomo è stato riprodotto in Chrome servendo il bundle del commit `b0ddef4` all’iframe della Home 4.0. Il vecchio `frame.tsx` riconosceva la modalità `construction` e trattava `immersive` come una vista standard. Richiedeva quindi `model.glb` e muoveva la camera attorno al palazzo completo. La 3091 in una sessione nuova serviva già il bundle corretto, mentre gli URL del frame e dello script erano riutilizzabili dalla cache. La riproduzione identifica il comportamento con risorse di versioni miste. [Riproduzione](../../assets/3d-building/processed/home/v4/fix/stale-reproduction.png)

- `components/rainaldi/frame-protocol.ts`, `home-hero.tsx` e `demos/rainaldi/home/frame.tsx` collegano la modalità e la revisione a ogni messaggio. La Home accetta il renderer dopo l’accordo su entrambi. In caso di incompatibilità, attiva il poster statico.
- `demos/rainaldi/build.mjs` aggiunge l’impronta del bundle al suo URL. Il gateway locale serve HTML e JavaScript del frame con `Cache-Control: no-store`. Il GLB assembly mantiene digest e URL. `assembly.ts` verifica i 17 gruppi animati e il contesto fisso prima del primo fotogramma.
- Il renderer immersive usa lo stesso montaggio della modalità construction. La curva 4.0 completa il montaggio all’82%. Il titolo della fase precedente sfuma prima dell’ingresso del successivo.
- La diagnostica locale `?hero=immersive&heroDebug=1` aggiunge al canvas `data-rainaldi-frame` con stato dei gruppi, scala, progresso e posa. `heroDebug=fixed` mantiene la prima posa per verificare la geometria. I controlli restano esclusi dalla modalità normale.

### Prove mirate

`node scripts/rainaldi/assembly-regression.mjs` apre Chrome reale sulla 3091, verifica header e impronta, poi legge la scena del canvas nei sei punti. I gruppi visibili sono **2, 6, 10, 15, 18 e 18**. All’apertura si vedono il lotto e il basamento. Il fotovoltaico compare al termine della costruzione. Il test verifica il ritorno agli stessi stati, la rotellina, la prima posa dopo un caricamento ritardato fino al 40%, il rifiuto dei messaggi di un renderer vecchio e le modalità construction, cinematic e original.

La transizione iniziale mantiene il riquadro allineato su desktop, mobile e landscape. Confermati i fallback con movimento ridotto, JavaScript spento, WebGL assente e download GLB interrotto. Tre prove sulla modalità normale a 1440 × 900 hanno misurato P95 fra 16,8 e 16,9 ms. Passano lint, TypeScript, build del renderer e della preview Docker, 8 test unitari e 15 E2E della fixture locale.

[Screenshot dei sei progressi](../../assets/3d-building/processed/home/v4/fix/immersive-sequence.png) · [Stessi progressi a camera fissa](../../assets/3d-building/processed/home/v4/fix/fixed-camera-sequence.png) · [Video avanti e indietro](../../assets/3d-building/processed/home/v4/fix/rainaldi-reveal-fixed.webm)

Per un ripristino immediato, aprire [la Fase 3 sulla 3091](http://127.0.0.1:3091/?hero=construction). Per renderla predefinita, impostare `$env:LOBO_RAINALDI_HERO = 'construction'` e riapplicare il Compose locale dopo aver costruito il renderer. La [Hero 4.0 corretta](http://127.0.0.1:3091/?hero=immersive) è attiva nella preview di sviluppo.

## Hero 5.0

La homepage del sito editoriale serve la hero premium anche senza parametri. L’accesso alle schede, la descrizione dello studio e la CTA usano i contenuti della Home. La porta 3091 offre lo stesso frontend su una copia di prova. [Apri il sito su 3080](http://127.0.0.1:3080/) · [Apri la copia su 3091](http://127.0.0.1:3091/)

| Modalità | Homepage editoriale |
| --- | --- |
| Premium, anche con il nome `immersive` | [Costruzione 5.0](http://127.0.0.1:3080/?hero=premium) |
| Construction | [Costruzione Fase 3](http://127.0.0.1:3080/?hero=construction) |
| Cinematic | [Palazzo completo](http://127.0.0.1:3080/?hero=cinematic) |
| Original | [Apertura fotografica](http://127.0.0.1:3080/?hero=original) |

### Resa e integrazione

- Il cielo va dal grigio salvia all’avorio, con un orizzonte sabbia. La luce laterale calda accentua balconi e logge. La luce emisferica mantiene leggibile la facciata in ombra. Il piano riceve le ombre sulla vista desktop.
- Il vetro grigio riflette una piccola mappa cielo/terreno generata in memoria. L’attenuazione atmosferica è esponenziale e leggera anche nel campo lungo verticale. I sei poster WebP derivano dalle viste effettive.
- La testata abbina Manrope a un corsivo serif. I cinque capitoli mostrano numero, titolo e descrizione alle soglie del 12%, 30%, 49%, 68% e 82%. Il visitatore può usare il link diretto ai progetti anche da tastiera.
- Il montaggio del GLB, le otto pose e il protocollo del renderer sono quelli della 4.0 corretta. Il GLB servito ha SHA-256 `646d920a7208d57852d683fe0f75564f2e850ced43f123d8e380629d0ab6ceae`. In «Progetti in fotografia» la cornice rispetta le proporzioni originali anche su desktop durante lo scroll.
- Il Compose editoriale monta in sola lettura frame, modelli derivati e poster nella preview. Solo il documento del renderer locale ammette l’incorporamento dalla stessa origine. Home e admin conservano `X-Frame-Options: DENY`. Lo standalone 3081 e la preview cliente 3082 hanno restituito 404 per il GLB.
- Il volume della 3080 è `lobostudio_cms-data`, montato in `/data`. Una copia coerente precedente al cambio è conservata in `%LOCALAPPDATA%\LoboStudio\backups`. La copia supera i controlli SQLite di integrità e chiavi esterne. Il confronto di tutte le tabelle prima e dopo l’aggiornamento, inclusi i BLOB, restituisce lo stesso digest.

### Avvio e ripristino

Dal checkout con i derivati privati già presenti, `npm --prefix demos/rainaldi run build` prepara il frame. Il gateway 3091 usa i poster in `assets/3d-building/processed/home/v5/posters/`. Su una macchina con i GLB disponibili, per ricreare soltanto i sei poster si può avviare la 3091 con copie temporanee dei sei poster 4.0 nella cartella 5.0 e lanciare `node scripts/rainaldi/hero4-check.mjs posters`. I file originali restano nell’archivio privato.

Per avviare o ricostruire la preview editoriale dalla root:

```powershell
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
```

Il file `.env` locale di questo PC, escluso da Git, seleziona entrambi i file Compose anche per `docker compose up -d preview`. La configurazione esplicita sopra funziona anche senza quel file.

Per cambiare il default della 3080, scegliere un valore nella stessa shell e riapplicare il servizio:

```powershell
$env:LOBO_RAINALDI_HERO = 'original'
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --no-deps preview
```

`original` ripristina la fotografia e disabilita le varianti via query. Con `construction` si torna alla costruzione precedente e con `premium` alla 5.0. Per rendere persistente la scelta anche per le future ricreazioni, impostare lo stesso valore nel file `.env` locale. Per il rollback dell’intera integrazione editoriale usare `docker compose -f compose.yaml up -d --no-deps preview` e allineare `COMPOSE_FILE` nel file locale. Il servizio riutilizza il volume corrente. La 4.0 completa, inclusa la resa precedente, resta sul riferimento Git `0fe2ea3`.

### Prove visive

[Confronto apertura, 4.0 a sinistra e 5.0 a destra](../../assets/3d-building/processed/home/v5/hero-4-5.png) · [Sequenza in Chrome](../../assets/3d-building/processed/home/v5/rainaldi-5-scroll.webm) · [Mobile verticale](../../assets/3d-building/processed/home/v5/375-100.png) · [Fotografia nella cornice](../../assets/3d-building/processed/home/v5/photography.png)

In Chrome sono state verificate le due Home, i 18 gruppi, la reversibilità, la prima posa dopo un download ritardato, il rifiuto del renderer obsoleto e le varianti. I sei campioni mostrano 2, 6, 10, 15, 18 e 18 gruppi. Verificati i formati 375 × 812, 667 × 320, 768 × 1024, 1440 × 900 e 1920 × 1080, touch emulato, tastiera e console. I fallback coprono preferenza di movimento ridotto, assenza di WebGL, GLB indisponibile e JavaScript disabilitato. Impostando `$env:RAINALDI_EDITORIAL_QA = '1'`, gli script dedicati collaudano la 3080. I test di accettazione delle immagini confrontano la geometria e tengono conto del dithering del cielo di Chrome, misurato su mobile entro 2 livelli RGB su 255 a parità di posa.

### Prestazioni sulla 3080

Tre sessioni per formato in Chrome locale con contesto nuovo e server già avviato. Il tempo di avvio è quello osservato dal test al segnale `ready`. Il P95 misura gli intervalli `requestAnimationFrame` della pagina mentre scorre per 80 fotogrammi. Il passaggio dal poster al canvas mantiene identico il riquadro nei tre formati verificati.

| Viewport | 3D pronto, mediana | P95 dello scroll nelle tre prove | CLS della pagina |
| --- | ---: | ---: | ---: |
| Desktop 1440 × 900 | 2,05 s | 16,8–17,0 ms | 0,000092 |
| Mobile emulato 375 × 812 | 1,88 s | 17,0–17,4 ms | 0,000143 |

Build Docker di preview e standalone, build del renderer, TypeScript, ESLint e 8 test unitari superati. Playwright ha superato tutte le 15 prove sulla 3080 e tutte le 15 sulla 3091. Le prove del carosello seguono l’ordine editoriale effettivo dei due ambienti. Restano da misurare Safari/iOS e un telefono fisico. [Misure delle singole sessioni](../../assets/3d-building/processed/home/v5/performance.json)
