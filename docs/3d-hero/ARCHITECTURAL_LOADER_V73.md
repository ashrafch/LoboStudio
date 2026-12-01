# Rainaldi 7.3 · Apertura a schermo intero

[Home Docker](http://127.0.0.1:3080/) · [Explorer Rainaldi](http://127.0.0.1:3080/esplora/rainaldi)

La Home presenta un velo fisso avorio e pietra sopra tutta la finestra, con il marchio LO/BO centrato sui due assi. Nell’Explorer, lo stesso velo entra quando si avvia il modello. Il disegno SVG del marchio e le tappe della pipeline sono quelli della 7.2. La riga sotto il marchio e il riempimento rispondono agli stessi eventi. Il testo cambia tra caricamento, preparazione, rendering ed esperienza pronta.

Il livello fisso è esterno alla tavola sticky della Home. La traslucenza è un gradiente alfa CSS. Il primo frame verificato dal renderer completa il marchio e avvia la dissolvenza Motion da 620 ms. Il renderer resta libero di usare l’ultima posizione e di disegnare durante la dissolvenza. Durante l’errore il poster statico entra con la transizione breve. Su Home con movimento ridotto o JavaScript disattivato si apre direttamente la vista statica. Nell’Explorer con movimento ridotto, l’avvio su richiesta usa le stesse tappe senza animazione.

Mentre il velo è attivo, i controlli sottostanti escono temporaneamente dalla sequenza di tabulazione attraverso `inert`. Il documento conserva lo scroll nativo. Appena la Hero esce dal viewport, il velo si ritira per il resto di quel tentativo e rende accessibile il resto della Home anche se il modello è ancora in attesa. Al ritorno, il renderer riprende dalla posizione corrente. Alla rimozione del velo vengono ripristinati i controlli e, quando ancora presente, l’elemento precedentemente focalizzato. Le dimensioni del marchio usano l’altezza stabile del viewport mobile. Il livello fisso tiene conto degli inset della safe area senza aggiungere spazio al documento.

## Confronto 7.2–7.3

Chrome su Windows, stessi asset privati e stesso bundle del frame WebGL nelle due preview Docker. La 7.2 è stata servita sulla 3097 con dati temporanei e asset montati in sola lettura. I browser usano contesti freschi, salvo il reload a cache calda. Le righe desktop fredde riportano la mediana di tre prove per versione. Gli altri scenari hanno un campione per versione. I valori iniziali includono il lavoro del browser e della preview di sviluppo. [Traccia 7.2](../../assets/3d-building/processed/home/v73/v72/quality.json) · [Traccia 7.3](../../assets/3d-building/processed/home/v73/v73/quality.json)

| Scenario | Primo frame valido 7.2 → 7.3 | Velo scomparso 7.2 → 7.3 |
| --- | ---: | ---: |
| Desktop freddo, scroll immediato | 2,62 → 2,75 s | 2,87 → 3,40 s |
| Reload caldo | 2,01 → 1,47 s | 2,27 → 2,12 s |
| Reload a metà | 1,40 → 1,93 s | 1,65 → 2,57 s |
| GLB trattenuto fino al 40% | 2,73 → 2,33 s | 2,98 → 2,97 s |
| Mobile, 375 × 812 emulato | 3,44 → 2,29 s | 3,69 → 2,93 s |
| CPU 4× e rete a 2 MB/s con latenza di 60 ms | 11,64 → 9,54 s | 11,96 → 10,33 s |

| Metrica desktop a cache fredda | 7.2 | 7.3 |
| --- | ---: | ---: |
| P95 prima della readiness, mediana | 167 ms | 167 ms |
| Massimo prima della readiness, mediana | 1.067 ms | 1.217 ms |
| Picco massimo tra le tre prove | 1.250 ms | 1.533 ms |
| Long task, numero e massimo mediano | 5 / 174 ms | 6 / 168 ms |
| P95 a scena attiva | 16,9 ms | 16,9–17,0 ms |
| CLS della finestra di misura, mediana | 0,0094 | 0,0103 |

Il tempo tra readiness e scomparsa del velo in desktop freddo passa da circa 249 a 645 ms. Il renderer disegna già durante questo intervallo. Il picco isolato a freddo resta osservabile. Con CPU e rete rallentate il massimo tra callback passa da 1.733 a 1.232 ms nel campione eseguito. I valori variano con il carico locale. Il paragone storico della 7.2 registra picchi fino a 2,02 s con CPU e rete emulati.

Una variante sperimentale ha applicato `backdrop-filter: blur(6px)` allo stesso velo. A desktop il P95 e il massimo prima di `ready` erano 184 / 1.133 ms con blur e 200 / 1.533 ms nel primo campione con gradiente. A 375 px erano 217 / 766 ms con blur e 167 / 650 ms con gradiente. Due campioni isolati danno risultati misti e non consentono di attribuire la differenza al filtro. La preview adotta il gradiente alfa CSS. [Tracce blur](../../assets/3d-building/processed/home/v73/blur-6px/quality.json)

Il buffer del primo frame e quello della stessa posa rivisitata coincidono nei campioni. La differenza media dei pixel ricampionati è 0,00. A 1440 × 900 il buffer è 1440 × 820 e a 375 × 812 è 375 × 745 con il profilo DPR 1 esistente. Il bundle del frame ha SHA-256 `76D475BCBC21349DA27863788135B59809EE9556362F42AEAF5B26F78C6AF9DA` prima e dopo la build.

## Evidenze visive

Il video a cache fredda dura 15,44 s. Lo scroll inizia a 0,86 s, con readiness a 3,80 s e posizione a 752 px sui 1.880 della sequenza. La seconda ripresa dura 22,20 s e usa CPU 3×, rete a 1,3 MB/s, latenza di 90 ms e GLB trattenuto fino al 40%. La readiness arriva a 10,00 s. Entrambe mostrano il percorso fino all’edificio completo e il ritorno al lotto. [Primo avvio](../../assets/3d-building/processed/home/v73/primo-caricamento.webm) · [Transizione con GLB ritardato](../../assets/3d-building/processed/home/v73/transizione.webm) · [Traccia delle registrazioni](../../assets/3d-building/processed/home/v73/video.json)

Le schermate responsive e il montaggio fermano le fasi con una fixture per confrontare centratura, proporzioni e riempimento. La schermata del completamento è un fotogramma del secondo video, mentre quella del canvas scoperto viene dalla prima ripresa.

[Desktop](../../assets/3d-building/processed/home/v73/loader-1440-model-downloaded.png) · [Mobile](../../assets/3d-building/processed/home/v73/loader-375-model-downloaded.png) · [Landscape](../../assets/3d-building/processed/home/v73/loader-667-model-downloaded.png) · [Explorer](../../assets/3d-building/processed/home/v73/explorer-fullscreen.png) · [Fasi del marchio](../../assets/3d-building/processed/home/v73/avanzamento-logo.jpg) · [Completamento durante la dissolvenza](../../assets/3d-building/processed/home/v73/completamento.png) · [Primo frame scoperto](../../assets/3d-building/processed/home/v73/frame-nitido.png)

## Verifiche

Passano 35 E2E, inclusi i 5 nuovi in `tests/e2e/rainaldi-fullscreen.spec.ts`, e 8 test unitari. Playwright verifica il primo scroll, il ritorno lungo la sequenza, i dieci gruppi al 40%, i comandi da tastiera, lo swipe, il rilascio del focus e la navigazione fra Home ed Explorer. Il carosello avanza anche attraverso entrambi i video e dopo un tentativo di autoplay rifiutato. Le prove del poster coprono movimento ridotto, WebGL indisponibile, GLB in errore e JavaScript disattivato. La copertura e la centratura del velo sono verificate a 1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812 e 667 × 320, con un controllo axe per formato.

La build standalone è stata avviata su una porta di prova con un volume temporaneo. Home, Progetti, Studio, Servizi e Contatti hanno restituito HTTP 200. La verifica su dispositivi fisici e Safari/iOS resta da eseguire.

## Riproduzione e rollback

Dalla root, con gli asset privati e Docker già disponibili:

```powershell
npm run typecheck
npm run lint
npm run test:unit
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
docker build --target production -t lobostudio-v73-check .
$env:LOBO_E2E_BASE_URL = 'http://127.0.0.1:3080'
$env:LOBO_E2E_PREVIEW = '1'
$env:LOBO_E2E_EXPLORER = '1'
npm run test:e2e
node scripts/rainaldi/loader-review.mjs
node scripts/rainaldi/loader-quality.mjs
$env:RAINALDI_EDITORIAL_QA = '1'
$env:RAINALDI_QA_OUT = 'assets/3d-building/processed/home/v73/regressioni'
node scripts/rainaldi/hero4-check.mjs fallback --editorial
node scripts/rainaldi/hero4-check.mjs handover --editorial
```

Per ripristinare il loader in tavola, passare al branch `feat/lobo-premium-architectural-loader` a `4214b8f`. Dalla root eseguire di nuovo la build del renderer e il comando Compose sopra. Il servizio di preview riaggancia il volume CMS locale.
