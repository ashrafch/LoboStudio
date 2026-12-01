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

## Riproduzione delle prove

```powershell
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
node scripts/rainaldi/scroll-posters.mjs
node scripts/rainaldi/first-scroll-check.mjs
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
$env:LOBO_E2E_PREVIEW = '1'
$env:LOBO_E2E_EXPLORER = '1'
npm run test:e2e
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
