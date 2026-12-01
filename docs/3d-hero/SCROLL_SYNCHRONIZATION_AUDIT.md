# Rainaldi 7.1 · Primo scroll e sincronizzazione

Preview Docker locale sulla [Home](http://127.0.0.1:3080/). Baseline 7.0 `4d6f080`. Primo checkpoint `165403a`. Collaudo del 1 dicembre 2026.

## Causa riprodotta

In tre profili Chrome nuovi con cache disabilitata, una rotellina di 680 px portava già dentro la costruzione mentre il GLB era ancora in caricamento. `loadingOpacity` in `components/rainaldi/home-hero.tsx` azzerava la fotografia tra 0,5% e 3,5% di scroll. Lo stile dell’iframe restava a zero fino al messaggio `ready`. Nella prova più lenta il vuoto osservato è durato oltre due secondi. Aspettare il modello prima di scorrere eliminava il vuoto. Le tracce del passaggio a caldo, del reload a metà e della rete rallentata confermano che la finestra dipendeva dal momento in cui arrivava il 3D. [Traccia 7.0](../../assets/3d-building/processed/home/v71/before/trace.json) · [Registrazione 7.0](../../assets/3d-building/processed/home/v71/before/primo-scroll.webm)

Il monitor registrava `scrollY` già aggiornato. Il problema visivo è distinguibile dagli intervalli lunghi del main thread in avvio. Il vecchio `Stage.tsx` segnalava il primo frame da `useFrame`, prima del draw, e aggiungeva un `requestAnimationFrame` per inviare il messaggio. Il codice non verificava il completamento dei comandi GPU. Nei campioni disponibili la posizione inviata via messaggio convergebа alla fase richiesta. La perdita del primo messaggio e una camera iniziale sbagliata non sono emerse come cause del vuoto.

## Inizializzazione e consegna al canvas

- `use-sequence-progress.ts` misura gli estremi sticky in fase di layout, aggiorna su resize e `pageshow`, legge `scrollY` con listener passivo e condivide il progresso tramite Motion. La stessa misura serve capitoli, regia, avanzamento e iframe.
- `home-hero.tsx` mantiene l’immagine di partenza e campiona una sequenza WebP del vero modello durante l’avvio. Il browser campiona dalla posizione nativa quando supporta CSS View Timeline. Motion offre il percorso equivalente dopo hydration. Se il WebP di sequenza manca o tarda, il poster iniziale resta visibile. Su errore accertato, la tavola statica mostra il volume completo con le fasi consultabili. Anche le preferenze di movimento ridotto e JavaScript disattivato usano la tavola statica.
- `frame.tsx` convalida origine, finestra, modalità e revisione. Risponde `listening` dopo avere registrato il listener. Il genitore reinvia lo stato corrente e gli aggiornamenti invalidano il render a domanda. La regia editoriale legge la posizione nativa corrente dal riferimento same-origin quando deve disegnare. Un messaggio in coda può richiedere un frame ma il disegno usa la posizione aggiornata.
- `Stage.tsx` avvia il caricamento prima del montaggio della scena. Dopo decodifica, materiali e scena vengono applicati prima del primo disegno. `addAfterEffect` registra il disegno, una fence WebGL2 attende i comandi GPU senza attesa bloccante, quindi il canvas ridisegna con il progresso corrente. Alla fine di quel disegno il frame può segnalare `ready`. React rende visibile il canvas e smonta entrambi i poster nello stesso commit. Il watchdog di connessione intercetta un frame che non risponde e non dichiara mai pronto il renderer.
- La diagnostica applicativa è disponibile con `?heroDebug=1` nella preview locale. Le misure Chrome WebGL, long task, input e pixel vivono negli script di collaudo. Il percorso normale non serializza la scena a ogni frame.

## Regia 7.1

La pista sticky passa da 180 a 235 unità di altezza del viewport piccolo, con 800 px minimi in orizzontale basso. Su 1440 × 900 sono 1.620 → 2.115 px. A 1280 × 800 sono 1.440 → 1.880 px. La rotellina e il touch mantengono lo scroll nativo. Camera, progressione, colore e testo sono funzioni della posizione e l’inversione ripercorre lo stesso stato.

| Tavola       | Entrata               | Piena leggibilità | Uscita            |
| ------------ | --------------------- | ----------------- | ----------------- |
| LOBO STUDIO  | Presente all’apertura | 0–13,7%           | 13,7–16%          |
| La struttura | 16–18,8%              | 18,8–34,2%        | 34,2–36,5%        |
| Le logge     | 36,5–39,3%            | 39,3–55,5%        | 55,5–58%          |
| Il prospetto | 58–60,8%              | 60,8–79,4%        | 79,4–82%          |
| Rainaldi     | 82–84,8%              | 84,8–100%         | Fine dello sticky |

Le pose sono in metri locali, prima dell’adattamento alla finestra. La camera interpola posizione e target con cubiche di Hermite e conserva una derivata comune ai due lati dei punti di controllo. La lente cambia gradualmente tra 39° e 42°. I 18 gruppi costruttivi usano le soglie originali del GLB e la crescita attorno alla quota inferiore. A 0/10/20/40/60/82/100% sono visibili 2/4/6/10/15/18/18 gruppi. Le quattro mesh istanziate di EnvironmentRoot restano nello stesso riferimento metrico, accanto a AssemblyRoot.

| Scroll | Camera           | Target         | FOV   |
| ------ | ---------------- | -------------- | ----- |
| 0%     | (34, 29, −38)    | (0, 4, −2)     | 41°   |
| 18,8%  | (33, 19, −32)    | (0, 4,6, −2)   | 40°   |
| 39,3%  | (32, 15, −22)    | (0,3, 6,2, −2) | 40,5° |
| 60,8%  | (33, 17, −5)     | (0,55, 8, −2)  | 42°   |
| 82%    | (36, 22, 19)     | (0,2, 8,4, −2) | 41°   |
| 94%    | (35,8, 25,3, 34) | (0, 7,55, −2)  | 39,4° |
| 100%   | (35, 26, 39)     | (0, 7, −2)     | 39°   |

A parità di velocità, a 1280 × 800 e 333 px/s, i cinque intervalli pieni passano da 0,39 / 0,72 / 0,72 / 0,80 / 0,79 s a 0,77 / 0,87 / 0,91 / 1,05 / 0,86 s. Sono durate ricavate dai pixel disponibili, indipendenti dalla cadenza dell’automazione. L’apertura mantiene il lotto in campo più a lungo. Il movimento si abbassa lungo i primi piani, risale con il prospetto e apre sul tetto dopo l’assemblaggio.

## Confronto visivo e prestazioni

Il primo filmato 7.1 mostra il reload con cache disabilitata e la prima discesa su Chrome appena aperto. Il primo input è a 0,83 s e il canvas viene presentato a 3,23 s. Durante l’intervallo si vede il lotto e l’inizio dei piani nell’anteprima. La seconda ripresa segue tutte le tavole dal basamento al tetto e ritorna all’apertura. Entrambi i video sono stati aperti e campionati in Chrome. [Primo scroll, 11,08 s](../../assets/3d-building/processed/home/v71/after/primo-scroll.webm) · [Cinematica e riavvolgimento, 19,48 s](../../assets/3d-building/processed/home/v71/after/cinematica.webm) · [Tavola 7.0/7.1 a sette progressi](../../assets/3d-building/processed/home/v71/confronto-70-71.jpg)

Le tavole della 7.1 confrontano l’anteprima con GLB trattenuto, due visite e lo scroll inverso. La differenza media RGB tra anteprima e scena dal vivo è 0,61–7,94 su 255 nella zona centrale. A parità di offset, visite e scroll inverso restituiscono gli stessi 18 stati, camera e target, con differenza media RGB inferiore a 2 su 255. Il test ritardato verifica anche il passaggio a dieci gruppi al 40% a 1440, 375 e 667 px.

I dati seguenti provengono dalla preview Docker con Chrome 157 su Windows, GPU AMD via ANGLE D3D11. I tempi iniziali con diagnostica includono il server locale di sviluppo e il campionamento. Due ingressi freschi e due reload freddi a 1440 px costituiscono il campione della tabella. Il P95 e il massimo sono intervalli tra richiami `requestAnimationFrame` del documento da input a readiness, misurati vicino al lavoro di avvio. Il tempo input → anteprima è il primo campione di trasformazione dopo l’input. Il fotogramma effettivamente apparso è stato verificato anche nel video. [Dati 7.1](../../assets/3d-building/processed/home/v71/after/trace.json)

| Misura                                      |                             7.0 |            7.1 |
| ------------------------------------------- | ------------------------------: | -------------: |
| Hydration e misura scroll                   |                   Marca assente |   597–1.474 ms |
| Listener renderer                           |                    835–1.251 ms |   852–4.116 ms |
| Scena con asset decodificati                |                   Marca assente | 1.339–4.956 ms |
| Readiness visibile, mediana                 |                          1,82 s |         2,04 s |
| Readiness visibile, estremi                 |                     1,62–2,28 s |    1,56–6,28 s |
| Primo frame valido dopo verifica GPU        |            Verifica GPU assente |    1,56–6,28 s |
| Input → anteprima di costruzione            | Visibile al passaggio al canvas |       0–240 ms |
| Vuoto dopo l’input, campioni desktop        |                     0,79–1,24 s |     0 campioni |
| P95 iniziale, intervallo per passaggio      |                       93–312 ms |      49–146 ms |
| Massimo iniziale, intervallo per passaggio  |                      148–423 ms |   194–1.258 ms |
| Long task massimo, intervallo per passaggio |                      114–162 ms |     113–299 ms |

Nel test al 51% con emulazione DevTools a CPU 4× e 60 ms di latenza, limitata a 2 MB/s in download, la baseline ha circa 4,63 s di vuoto campionato. La 7.1 presenta l’anteprima della fase e il primo frame riprende al 51%. Il canvas arriva a 16,57 s contro 12,31 s nella baseline. Gli intervalli massimi sono 2.299 e 1.605 ms. La continuità visiva durante l’attesa è migliorata. Il tempo di avvio WebGL e i picchi isolati restano variabili e possono crescere sotto carico.

A scena attiva, nella corsa riproducibile di 5,5 s il P95 della 7.1 è 18 ms a 1440, 375 e 667 px. I massimi sono 76 e 784 ms nei due campioni desktop, 23 ms su mobile verticale e 39 ms in orizzontale. Zero long task del documento in quei tratti. La 7.0 registrava P95 di circa 17 ms con il test storico a 80 incrementi. I massimi e la cadenza dei due protocolli vanno letti con il rispettivo metodo. [Test storico della 7.0](../quality/PERFORMANCE_REPORT_V7.md)

Una seconda registrazione a cache fredda conferma l’input prima della readiness, 0,74 s contro 2,89 s. Una prova aggiuntiva con gesto nativo sintetizzato da DevTools, a 300 px/s, arriva a 1.880 px con 231 aggiornamenti. I callback degli eventi di scroll misurano P95 di 35 ms e un intervallo isolato di 1,58 s subito prima della readiness. Questo campione riguarda la consegna dell’evento al documento, con un picco residuo distinto dal vuoto visivo della 7.0. [Ripetizione](../../assets/3d-building/processed/home/v71/confirmation/trace.json) · [Gesto DevTools](../../assets/3d-building/processed/home/v71/native-gesture.json)

Le 17 chiamate `texSubImage2D` del primo stato desktop misurano 22–45 ms lato CPU nella 7.1, contro 28–46 ms nella 7.0. Nel tratto a regime compaiono altre tre richieste texture per circa 12–13 ms e 12 chiamate `compileShader` desktop inferiori a 1 ms complessivo lato CPU. Le durate di chiamata non misurano il lavoro interno del driver. Il tempo dalla scena al primo draw è più variabile delle chiamate shader osservate, quindi il percorso 7.1 anticipa la richiesta del GLB e misura il completamento GPU senza introdurre `compileAsync()` globale. La sequenza WebP aggiunge 274–486 kB a seconda del formato. Il poster iniziale usa la priorità alta già presente. Le prove su Safari/iOS, altro hardware e rete cellulare reale restano aperte.

## Riproduzione delle prove

| Prova | Risultato |
| --- | --- |
| Nuova visita, reload con cache disabilitata e nuovo scroll prima del GLB | Anteprima visibile e primo stato WebGL aggiornato |
| Reload a metà e salto al 51% con rete e CPU emulati | Camera e assemblaggio alla posizione raggiunta |
| GLB trattenuto, rewind in attesa, rilascio al 40% | Dieci gruppi nel primo frame a 1440, 375 e 667 px |
| Resize 1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812, 667 × 320 | Stesso canvas e assenza di overflow orizzontale |
| WebGL bloccato, GLB non disponibile, movimento ridotto e JavaScript disattivato | Poster completo e navigazione raggiungibile |
| Contratto obsoleto e modalità alternative | Fallback per il frame obsoleto. Passano cinematica, immersive, construction e Home fotografica |
| Home → Explorer con modello avviato → Home | Frame attivi 1 → 0 → 1 → 1 e istanze precedenti rimosse. GET del login CMS 200. [Prova Chrome](../../assets/3d-building/processed/home/v71/explorer-round-trip.json) |
| Lint, TypeScript, unit e suite Playwright locale | 8 unit test e 28 E2E superati, inclusi autoplay dei video, Explorer, portfolio, navigazione e accessibilità della Home |
| Build renderer, immagine Docker preview e immagine standalone | Tutte superate. Smoke dello standalone con archivio temporaneo e percorsi privati chiusi |

`scripts/rainaldi/hero4-check.mjs` ha verificato la resa sui cinque formati, quattro fallback, collegamento al portfolio e passaggio dallo statico al frame iniziale. La differenza RGB media del passaggio a 0% è 0,87–1,00 su 255. Il test di viewport non ha rilevato errori console e ha riprodotto lo swipe su mobile emulato. `scripts/rainaldi/assembly-regression.mjs` ha verificato l’intera gerarchia, la camera fissa, i 18 gruppi reversibili, il GLB trattenuto e il contratto con un renderer obsoleto. [Cinque viewport](../../assets/3d-building/processed/home/v71/after/viewport.jpg)

```powershell
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
node scripts/rainaldi/scroll-posters.mjs
node scripts/rainaldi/first-scroll-check.mjs
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
$env:LOBO_E2E_PREVIEW = '1'
$env:LOBO_E2E_EXPLORER = '1'
npm run test:e2e
$env:RAINALDI_EDITORIAL_QA = '1'
$env:RAINALDI_QA_OUT = 'assets/3d-building/processed/home/v71/after'
node scripts/rainaldi/hero4-check.mjs fallback --editorial
node scripts/rainaldi/hero4-check.mjs views --editorial
node scripts/rainaldi/hero4-check.mjs handover --editorial
node scripts/rainaldi/assembly-regression.mjs --editorial
```

Il generatore dei poster serve quando si cambia la regia o manca un derivato. Scrive cinque WebP privati in `assets/3d-building/processed/home/v6/posters/scroll-71` già montato in lettura dal Compose. Il copione di collaudo scrive screenshot, tracce, geometria e video in `assets/3d-building/processed/home/v71`. Le immagini e i video restano su disco locale.

## Ripristino della preview 7.0

Usare un worktree a `4d6f080`, mantenendo il branch 7.1. Collegare l’archivio privato e le tre cartelle media attese dal Compose, poi rigenerare il renderer dal commit di ripristino. Dalla root del worktree eseguire:

```powershell
npm --prefix demos/rainaldi ci
npm --prefix demos/rainaldi run build
docker compose -p lobostudio -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
```

Conservare la configurazione editoriale locale in uso, compreso `.env.cms` se presente. Il comando usa lo stesso progetto Compose e riaggancia il volume CMS locale. Verificare HTTP 200 sulla 3080 e il renderer con revisione `environment-1`. I derivati della 7.1 restano nell’archivio per un eventuale ritorno al branch 7.1. Il GLB conservato in entrambi i passaggi ha SHA-256 `646D920A7208D57852D683FE0F75564F2E850CED43F123D8E380629D0AB6CEAE`.
