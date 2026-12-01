# Rainaldi 7.2 · Caricamento architettonico

## M1 · Causa dello sgranato

Baseline `21af061`, Chrome sulla preview Docker 3080. Con GLB trattenuto al 40%, la superficie visibile era il foglio WebP `desktop-120.webp` al posto del canvas, ancora a opacità zero. Le sue tessere sono da 320 × 182 px e a 1440 × 900 vengono ingrandite a circa 4,5×. Il profilo verticale usa tessere da 176 × 350 px, con un ingrandimento di circa 2,1× in pixel CSS a 375 × 812. La PNG affianca il fotogramma in attesa, il primo frame WebGL e il ritorno alla stessa fase. [Confronto](../../assets/3d-building/processed/home/v72/before/confronto-qualita.jpg) · [Dati e screenshot](../../assets/3d-building/processed/home/v72/before/)

Nei sei campioni, il buffer del primo frame coincide con quello della stessa posa rivisitata. Misurati 1440 × 820 su desktop, 375 × 745 su mobile emulato con DPR del dispositivo 2 e 667 × 253 in landscape. Il profilo usa il budget DPR 1 anche dopo l’avvio. Nel confronto dei pixel ricampionati a 160 × 100, il primo frame e il ritorno hanno differenza media zero in tutti e sei i campioni. Aspettando la scena prima di muoversi si vedeva direttamente WebGL. I dati identificano il ridimensionamento delle tessere provvisorie come causa riprodotta.

## M2 · Marchio e interfaccia

`ArchitecturalLoader` usa il marchio LO/BO già presente nella navbar. La sorgente consegnata è `assets/studio/brand/9008705.jpg`, 62 × 96 px, SHA-256 `2671C0FD2C8DBEC0522014590AC4E8606BF9B672D5AE13503E6CF63400E7198F`. Il tracciato SVG riprende i contorni del raster a soglia, mantenendo proporzioni, orientamento e vuoti delle lettere. L’originale resta nell’archivio. Il componente sovrappone il carbone alla pietra con ritaglio verticale Motion e usa il fondo avorio della tavola. Il percorso SVG è inline e occupa 2.017 caratteri.

Il loader vive nel riquadro di scena, lascia interagire con la pagina e annuncia solo i cambi di fase. Con movimento ridotto l’Explorer, attivato su richiesta, aggiorna il riempimento senza tween. La Home usa l’alternativa statica. Cinque viewport controllati e zero violazioni Axe durante il caricamento emulato. La tavola mostra il componente reale con eventi di fase inviati da una fixture, per rendere osservabili anche le fasi brevi. [Avanzamento del marchio](../../assets/3d-building/processed/home/v72/after/avanzamento-logo.jpg) · [Mobile](../../assets/3d-building/processed/home/v72/after/loader-375-model-downloaded.png) · [Landscape](../../assets/3d-building/processed/home/v72/after/loader-667-model-downloaded.png)

## M3 · Segnali e qualità del primo frame

Home ed Explorer condividono `useRendererLoading`, `ArchitecturalLoader` e gli eventi del frame. Il controller verifica origine, iframe attuale, modalità e revisione. Accetta gli eventi in ordine di fase e ignora quelli già superati. Il modello si carica una sola volta per istanza. La Home usa lo scroll nativo come sorgente e rilegge l’ultima posizione subito prima di disegnare. Il viewer orbitale parte ancora su richiesta.

| Fase osservata                                                       | Riempimento interno | Indicazione                 |
| -------------------------------------------------------------------- | ------------------: | --------------------------- |
| Avvio e handshake `listening`                                        |             0 → 12% | Caricamento del modello     |
| Risposta del GLB conclusa, se osservabile in Resource Timing         |                 47% | Preparazione della scena    |
| Asset e texture consegnati dal loader glTF dopo la decodifica        |                 68% | Preparazione della scena    |
| Oggetti e materiali della scena montati                              |                 79% | Rendering dell’architettura |
| Primo draw inviato a WebGL                                           |                 90% | Rendering dell’architettura |
| Comandi GPU verificati con una fence WebGL2                          |                 96% | Rendering dell’architettura |
| Nuovo draw alla posizione corrente e buffer coerente con il viewport |                100% | Esperienza pronta           |

I pesi rappresentano le tappe della pipeline. Il visitatore vede il marchio e le denominazioni delle fasi, senza una percentuale numerica. Il ritaglio segue i limiti visibili dei contorni, con una parte ancora in pietra al 96%. Durante l’attesa il ritaglio resta alla fase raggiunta e varia lievemente l’opacità della sola pietra. La transizione è impostata a 220 ms a movimento normale e parte quando il canvas può già apparire. La tela usa DPR 1 anche prima dell’handover, con verifica delle dimensioni CSS e del buffer. La sequenza WebP a bassa risoluzione è stata rimossa dal percorso di avvio. Il poster completo è disponibile per gli stati statici e viene smontato insieme alla presentazione del canvas.

Un iframe silenzioso passa al fallback dopo 25 s. Dopo l’handshake si attendono fino a 60 s dal più recente avanzamento. Errore del modello, WebGL indisponibile o perdita del contesto anticipano il fallback. Il pulsante di nuovo tentativo monta un iframe nuovo. Event listener e watchdog vengono rimossi quando si lascia la pagina o si smonta il frame.

## M4 · Misure ed evidenze

Chrome locale su Windows, GPU AMD, preview Docker e un campione per scenario. La 7.1 è stata riprodotta in un container temporaneo con il renderer di `21af061`, media in sola lettura e filesystem temporaneo per i dati. I tempi partono dall’inizio della navigazione. Il tempo «frame verificato» corrisponde al messaggio `ready`. «Scena scoperta» è il campione in cui il caricatore è uscito dalla tavola e il modello appare a piena opacità. [Dati 7.1](../../assets/3d-building/processed/home/v72/before-matched/quality.json) · [Dati 7.2](../../assets/3d-building/processed/home/v72/after/quality.json)

| Scenario                                  | Frame verificato 7.1 → 7.2 | Scena scoperta 7.1 → 7.2 |
| ----------------------------------------- | -------------------------: | -----------------------: |
| Desktop, visita fredda e scroll immediato |              4,13 → 3,71 s |            4,14 → 3,96 s |
| Desktop, attesa prima dello scroll        |              2,29 → 2,40 s |            2,29 → 2,73 s |
| Reload caldo                              |              1,61 → 1,92 s |            1,62 → 2,16 s |
| GLB trattenuto al 40%                     |              2,26 → 2,35 s |            2,27 → 2,60 s |
| Mobile emulato, 375 × 812                 |              2,62 → 2,61 s |            2,63 → 2,85 s |
| Landscape emulato, 667 × 320              |              2,14 → 2,20 s |            2,16 → 2,44 s |
| CPU 4× e rete a 2 MB/s, 60 ms             |            10,91 → 12,24 s |          10,91 → 12,60 s |

Il primo frame 7.2 usa lo stesso buffer e gli stessi pixel ricampionati della posa raggiunta al ritorno in tutti i campioni. Tra frame verificato e uscita rilevata del loader trascorrono 238–330 ms nei campioni ordinari, inclusa la cadenza del browser. Il tracciato del logo è inline. Desktop, mobile verticale e orizzontale trasferiscono rispettivamente circa 439, 329 e 270 kB di immagini in meno durante l’avvio. Il mantenimento del solo poster di errore spiega la risorsa rimasta.

| Metrica                                                         |            7.1 |            7.2 |
| --------------------------------------------------------------- | -------------: | -------------: |
| Desktop freddo, P95 e massimo degli intervalli prima di `ready` | 200 / 1.686 ms | 234 / 1.687 ms |
| Desktop freddo, numero e massimo dei long task prima di `ready` |     6 / 276 ms |     7 / 299 ms |
| P95 a scena attiva, scroll di 5,5 s                             |   17,0–17,1 ms |   16,9–17,0 ms |
| Massimo a scena attiva, campioni ordinari                       |   17,6–18,2 ms |   17,4–33,4 ms |
| Desktop freddo, somma layout shift senza input                  |         0,0093 |         0,0103 |
| Mobile verticale, somma layout shift senza input                |         0,0022 |         0,0029 |

La larghezza dell’etichetta è costante tra le fasi. Durante lo sviluppo i cambi di larghezza della scheda causavano circa 0,0035 di layout shift in prossimità dell’handover nel campione a 375 px. Con larghezza fissa il contributo osservato nella stessa finestra scende a circa 0,0007. L’area della scena conserva le proprie dimensioni.

Il picco isolato all’avvio permane. La 7.2 arriva a 1,69 s tra callback del documento nel campione desktop e a 2,02 s con CPU e rete rallentate. Il loader mantiene la tavola visibile durante quell’intervallo. Per confermare cadenza e qualità su altre GPU, Safari/iOS, dispositivi fisici e rete cellulare servono prove dedicate.

Nella registrazione principale di 15,76 s, il primo input arriva a 1,23 s e WebGL è pronto a 4,73 s, con lo scroll fermo a 752 px sui 1.880 della sezione. La seconda ripresa di 25,48 s usa CPU 3×, rete a 1,3 MB/s e 90 ms di latenza. L’input arriva a 4,37 s e WebGL è pronto a 14,17 s, sempre al 40%. Entrambe mostrano il percorso fino all’edificio completo e il ritorno al lotto. I video sono stati riaperti in Chrome e verificati su fotogrammi prima e dopo la dissolvenza. [Traccia dei video](../../assets/3d-building/processed/home/v72/after/video.json)

[Primo caricamento a cache fredda](../../assets/3d-building/processed/home/v72/after/primo-caricamento.webm) · [Transizione con CPU e rete emulate](../../assets/3d-building/processed/home/v72/after/transizione.webm) · [Primo frame al 40%](../../assets/3d-building/processed/home/v72/after/slow-glb-first.png) · [Home Docker](http://127.0.0.1:3080/) · [Explorer Rainaldi](http://127.0.0.1:3080/esplora/rainaldi)

### Collaudo

- 30 test E2E Chromium superati. Ripetuti i sette test mirati dopo la rifinitura del ritaglio del marchio. Verificati GLB trattenuto al 40%, canvas a risoluzione prevista, ritorno alla stessa posa, resize e nuovo tentativo dopo un errore. Passano lint, TypeScript, 8 test unitari, build del renderer, Docker preview e standalone.
- Cinque viewport, zero violazioni Axe nella revisione a fasi controllate. La fase precedente alla readiness conserva una parte in pietra. Nei quattro scenari statici per movimento ridotto, WebGL indisponibile, GLB non disponibile e JavaScript disattivato resta visibile il poster. Il watchdog è stato provato con orologio emulato prima e dopo l’handshake. [Watchdog](../../assets/3d-building/processed/home/v72/after/watchdog.json)
- Home → Explorer con modello avviato → Home completa il ciclo con frame attivi 1 → 0 → 1 → 1 e zero errori di console. GET del login CMS 200. Lo standalone risponde 200 su Home, Progetti, Studio e Contatti e 404 per le route private di anteprima Rainaldi. [Percorso Chrome](../../assets/3d-building/processed/home/v72/after/explorer-round-trip.json)
- L’assemblaggio mantiene 18 gruppi, la stessa regia reversibile e EnvironmentRoot separato. Impronta SHA-256 del derivato GLB verificata con `646D920A7208D57852D683FE0F75564F2E850CED43F123D8E380629D0AB6CEAE`. I test E2E coprono il carosello con i due video e i percorsi del portfolio.

Checkpoint locali nel branch `feat/lobo-premium-architectural-loader`. M1 diagnosi `afaa363`, M2 marchio `7e13d8f`, M3 integrazione `bc7a696`. Il commit del collaudo M4 contiene questo rapporto.

## Riproduzione e rollback

Per ripetere il collaudo dalla root, dopo aver preparato i media locali montati dal Compose:

```powershell
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
node scripts/rainaldi/loader-quality.mjs
node scripts/rainaldi/loader-review.mjs
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
$env:LOBO_E2E_PREVIEW = '1'
$env:LOBO_E2E_EXPLORER = '1'
npm run test:e2e
```

Il generatore di immagini e video scrive in `assets/3d-building/processed/home/v72`, escluso da Git. I derivati della 7.1 restano nell’archivio locale. Il rollback richiede applicazione e renderer alla stessa revisione:

```powershell
git switch fix/rainaldi-cold-start-cinematic-sync
git rev-parse --short HEAD
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
```

Il riferimento atteso del branch di rollback è `21af061`. La Home torna al contratto `scroll-71` e l’Explorer a `orbit-1`. Il Compose riaggancia il volume CMS locale al servizio ricostruito.
