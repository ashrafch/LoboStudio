# Stato corrente

## Versione pubblica pronta in locale (31/12/2026)

Lo studio ha autorizzato progetti, foto e modello 3D, come riferito dal committente dello sviluppo. La build di produzione con `LOBO_PORTFOLIO=1` mostra 57 schede, 42 fotografie, film del cantiere, visita di Rainaldi e film del metodo. Recapiti, profilo del fondatore, persone, logo, loghi clienti, stampa e video d'archivio restano nascosti. Senza la variabile la build resta quella di prima.

`node scripts/prepare-release-media.mjs` raccoglie i media autorizzati in `out/release-media` (144 file, 88 MB). `docker/compose.public.yaml` avvia la prova sulla 3084 con un volume CMS proprio, noindex. Se una scheda viene ritirata dal CMS, anche la sua foto smette di essere pubblica. Nei GLB, nel renderer e nei video non risultano percorsi personali o indirizzi email.

Prove sulla 3084: 4 E2E nuovi della versione pubblica, 8 del sito, 5 dei piani, 3 del film e 5 su galleria, schede e anteprima foto; Axe senza violazioni su sei pagine. Due test dell'anteprima lì falliscono come previsto, perché cercano recapiti e video nascosti. Sulla 3080 passano ancora 44 E2E, sulla build predefinita 8. Passano TypeScript, lint e 11 unit test. Non provati: modifica delle schede dal CMS della versione pubblica, Safari/iOS e Android fisico.

## Approvazione del risultato e copia dei media (31/12/2026)

Il committente dello sviluppo ha approvato la versione del commit `d018942` vista sulla 3080. Manca il riscontro dello studio su contenuti e diritti.

Copia di sicurezza accanto alla repository, in `LoboStudio-backup-2026-12-31`: 2.537 file, 3,9 GB, confrontati con gli originali via SHA-256 senza differenze. Contiene `assets/`, `asset/`, `.local-media/`, il renderer compilato e una copia del database CMS della 3080 fatta con l'API di backup di SQLite (`integrity_check` ok, nessuna violazione di chiavi). È sullo **stesso disco**: una copia fuori dal computer resta da fare. L'avvio da un ripristino non è stato provato.

Pubblicazione non eseguita: mancano dominio, server, dati legali e autorizzazioni, e la build di produzione non include ancora 3D, schede e recapiti. [Cosa manca](NEXT_STEPS.md)

## Rainaldi · Visita realistica e quartiere (31/12/2026)

In `/esplora/rainaldi` la parte di palazzo sopra il piano scelto si solleva e si dissolve, con la pianta arredata già sotto: nessun muro copre la vista e nessun muro cresce. Nelle stanze si scende in verticale. Ad altezza d'occhio ogni ambiente mostra una vista a 360° calcolata in Cycles dal suo punto di sosta: 32 viste, con legni, tessuti, marmi, luci e oggetti di dettaglio. Il passaggio dal modello alla vista è una dissolvenza sulla stessa geometria.

Attorno al lotto ci sono ora case con coppi e persiane, giardini, siepi, strade, auto, 154 alberi e un cielo con foschia, con luce precalcolata. Il quartiere è **concettuale**; quadri, oggetti e verde del lotto sono illustrativi come gli arredi. Le piante della Home, il poster e il video di anteprima sono stati rifatti.

VidoGrid: una prova con 3 crediti, scartata perché spostava arredi e pareti rispetto alla pianta. Le viste sono tutte di Blender. [Dettagli e pipeline](3d-hero/FLOORS.md)

Corretti durante il collaudo: sul telefono il piè di pagina copriva l'elenco degli ambienti (solo con la striscia di anteprima) e, scelta una stanza, il modello restava fuori schermo; premendo «Riprova» subito dopo un errore si perdeva il fuoco da tastiera.

Passano TypeScript, lint, 11 unit test e 44 E2E sulla 3080, compreso quello nuovo da telefono. Axe non segnala violazioni in Home (anche con un piano aperto), indice ed Explorer. Su Radeon 760M a 1440 px il visualizzatore sta tra 47 e 57 fps; il fermo più lungo, alla prima apertura di un piano, scende da circa 1 s a 0,35 s. Il test di focus dell'anteprima fotografica falliva perché cliccava mentre il testo si muoveva con lo scroll: corretto, 30 ripetizioni su 30. Il test del carosello su laptop è fallito una volta, causa non dimostrata, poi è passato in tutte le ripetizioni; ora la rotazione riprova invece di fermarsi se parte al limite dello schermo. Non provati: Safari/iOS e Android fisico.

## Rainaldi · Piani esplorabili (31/12/2026)

In `/esplora/rainaldi` il piano sotto il mouse si illumina e un clic taglia il palazzo a quella quota. La camera sale sopra la pianta arredata, poi scende nell'alloggio e nelle stanze ad altezza d'occhio. «Visita l'alloggio» percorre gli ambienti in sequenza. Ogni passaggio ha un comando HTML equivalente, un indirizzo condivisibile (`?piano=P2&alloggio=B`) e il ritorno con Esc. In Home, a film finito, la facciata resta ferma e i piani si aprono in pianta senza caricare WebGL; gli alloggi portano al punto corrispondente dell'Explorer. L'anteprima dell'Explorer è ora un video muto con pausa.

Le piante sono ricavate dal modello dello studio. Arredi, finiture interne e lettere degli alloggi sono nostri e le pagine lo dichiarano. Superfici, scala e uso degli ambienti restano **da confermare**. [Dettagli e pipeline](3d-hero/FLOORS.md)

Il film della hero passa a 1920 px in AV1 su desktop (14,7 MB, prima 8,3 MB a 1280 px) e 960 px su mobile (4,4 MB), con H.264 per gli altri browser. Titolo e didascalie hanno un'ombra morbida che li tiene leggibili su ogni fotogramma. Nessun credito VidoGrid speso.

Passano TypeScript, lint, 11 unit test e 43 E2E sulla 3080, compresi i 4 nuovi dei piani; il percorso da tastiera è stato ripetuto dieci volte. Il test di focus dell’anteprima fotografica è fallito una volta e poi è passato in 36 ripetizioni: da tenere d’occhio. Axe non segnala violazioni in Home (anche con un piano aperto), indice ed Explorer. Viste controllate in Chrome a 1440, 1366 e 375 px. Non provati: Safari/iOS e Android fisico.

## Rainaldi · Film del cantiere e letture di progetto

La preview Docker 3080 apre ora la Home con il film del cantiere. È una sola ripresa continua di 38 s guidata dallo scroll: scavo, ferri e getti, struttura, involucro, smontaggio del cantiere. Poi la camera gira attorno al palazzo finito e scende in strada, tra un ciclista, una famiglia con passeggino, una persona con il cane e auto di passaggio. Le clip non cambiano più inquadratura. Il finale parte dall'ultimo fotogramma del cantiere senza un arrivo imposto, e i raccordi sono sfumati per 0,5 s. È una ricostruzione illustrativa: chiavi Blender del modello dello studio, passaggio fotografico e clip Veo su VidoGrid. La didascalia fissa lo dichiara. Il web pesa 8,3 MB su desktop e 4,3 MB su mobile. Spesa VidoGrid: 96 crediti (da 336 a 240). [Pipeline e regole di continuità](3d-hero/CONSTRUCTION_FILM.md)

Film del metodo e Servizi (18/12/2026). In Studio, «Dal rilievo alla realizzazione» è ora un breve film guidato dallo scroll, accanto alle tre fasi: schizzo a matita, modello 3D al computer, cantiere, palazzo finito con giardino e passanti. Dura 30,5 s e occupa circa due altezze di schermo, molto meno della hero. È una ricostruzione illustrativa sul modello Rainaldi e la didascalia lo dichiara. Pesa 3,8 MB su desktop e 1,6 MB su mobile; con movimento ridotto o senza i media resta il disegno in prospetto. Spesa VidoGrid: 52 crediti. In Servizi, la foto del servizio resta fissa accanto a un elenco numerato compatto e cambia mentre si scorre; su mobile e con movimento ridotto le foto restano nel testo. La pagina passa da circa 6100 a 3700 px. Passano TypeScript, lint, 8 unit test e 39 E2E sulla 3080. [Film del metodo](3d-hero/METHOD_FILM.md)

Revisione pagine (18/12/2026). Il carosello «Progetti in evidenza» ruota ogni 3,5 secondi e la barra dell'indice attivo si riempie nel tempo di sosta. L'hover non ferma più la rotazione; la fermano Pausa, il focus e le azioni manuali. In Progetti › Tutti, un solo modello 3D occupa la riga con immagine e dettagli affiancati, senza colonne vuote; con più modelli torna la griglia. In Studio, il ritratto del fondatore occupa l'altezza della banda, con nome, apertura in corsivo e testo accanto. «Dal rilievo alla realizzazione» è una scena fissata allo scroll: un disegno in prospetto si costruisce in tre fasi (rilievo, struttura, facciata) mentre le fasi si accendono lungo una barra. Con movimento ridotto restano il disegno completo e l'elenco. Nel footer non c'è più la riga sopra i crediti e la scritta LOBO studio non si sottolinea al passaggio del mouse. Passano lint, 8 unit test e 39 E2E sulla 3080.

Il film si chiude sulla facciata in HD: l'ultimo fotogramma sfuma nella stessa vista rimasterizzata, che resta ferma per circa tre quarti di schermo prima del resto della Home. Il carosello «Progetti in evidenza» parte dalla prima foto e ruota da solo. Prima si apriva sul video Bologna in pausa: lo scroll di assestamento della rotaia veniva letto come una scelta dell'utente. Ora cambiano la scheda solo un gesto orizzontale (rotella o trackpad orizzontale, swipe), il trascinamento, la tastiera, le frecce e i punti. Ogni altro spostamento della rotaia, compreso lo scroll verticale della pagina sopra il carosello, viene riallineato sulla scheda corrente. L'hover sospende la rotazione solo se il mouse si muove davvero: un cursore fermo sotto cui scorre la pagina (trackpad del laptop) non la ferma. La scheda è dimensionata sull'altezza della finestra: a 1366 × 768 il carosello intero (comandi, foto, titolo e indice) sta nello schermo. Le schede video non attive mostrano il loro primo fotogramma. «Progetti in fotografia» segue lo scroll in modo continuo e reversibile. La foto successiva si scopre dal basso e si assesta, la precedente si alza e si scurisce, i testi salgono entrando, e un contatore con una barra segna l'avanzamento. A riposo ogni foto resta intera. Passano lint, 8 unit test e 39 E2E sulla 3080, incluso un test di regressione laptop con scroll da trackpad.

Nell’Explorer il viewer alterna **Realistico**, **Progetto** (modello bianco con spigoli, contesto nascosto) e **Piani esplosi**, con la camera che inquadra anche la copertura. `/progetti` mostra la fascia «Progetti in 3D» con le due letture e il film. Passano TypeScript, lint, 8 unit test, la build Docker e tutti i 38 E2E sulla 3080 (`LOBO_E2E_PREVIEW=1 LOBO_E2E_EXPLORER=1`), compresi i 3 nuovi del film e dell’Explorer. Le prove della Home WebGL aprono ora `?hero=editorial`. Sotto il film la Home mantiene l’anteprima «Esplorare il progetto» verso l’Explorer. Verificati scrub avanti e indietro, didascalie, movimento ridotto, sorgente mobile a 375 px senza overflow e piani esplosi. Restano l’approvazione dello studio sulle fasi e sul quartiere illustrativo e la prova su dispositivi reali.

## Rainaldi 7.3

La preview Docker 3080 presenta il velo fullscreen in Home e all’avvio del modello nell’Explorer. Se si supera la Hero durante l’attesa, il velo libera il carosello e il resto della pagina. Con il GLB trattenuto al 40%, il primo frame verificato presenta dieci gruppi. Nei tre avvii desktop freddi il frame valido passa da 2,62 a 2,75 s di mediana. Il P95 a scena attiva è circa 17 ms e resta un picco isolato all’avvio. [Audit, video e rollback](3d-hero/ARCHITECTURAL_LOADER_V73.md)

Passano 35 E2E, 8 test unitari, lint, TypeScript, la build del renderer e le build Docker. Sono verificate la navigazione da tastiera, la rotazione dei due video, il retry e la vista statica. Resta il collaudo su Safari/iOS, Android fisico, trackpad e rete cellulare. [Prossimo collaudo](NEXT_STEPS.md#rainaldi-73--revisione-su-dispositivi)

## Rainaldi 7.2

M4. Il loader è disponibile sulla 3080 in Home e nell’Explorer. Passano 30 E2E, 7 prove mirate ripetute con la versione finale del marchio, 8 unit test, lint, TypeScript e build Docker. Registrati primo scroll a cache fredda e passaggio al canvas al 40%. Gli intervalli a scena attiva e i picchi residui di avvio sono misurati nell’audit. [Video, prestazioni e rollback](3d-hero/ARCHITECTURAL_LOADER_V72.md#m4--misure-ed-evidenze)

M1–M3. Chrome identifica il foglio WebP ingrandito come origine dello sgranato. La Home 3080 e il viewer condividono il loader a tappe e il controllo del primo buffer WebGL. I test mirati verificano GLB ritardato al 40%, riavvolgimento, resize, riuso con movimento ridotto e nuovo tentativo dopo un errore. [Diagnosi e segnali](3d-hero/ARCHITECTURAL_LOADER_V72.md)

## Rainaldi 7.1

M3. Preview Docker 3080 in salute. Superati lint, TypeScript, build renderer, build Docker preview e standalone, otto unit test e 28 E2E. Chrome conferma che il primo scroll a cache fredda resta visibile durante il caricamento e rientra al progresso corrente. Verificati fallback, resize, riavvolgimento, carosello e ciclo Home → Explorer → Home. Il P95 a scena attiva è 18 ms. Restano picchi isolati vicino al primo disegno e la prova su Safari/iOS, altro hardware e rete cellulare reale. [Misure, video e rollback](3d-hero/SCROLL_SYNCHRONIZATION_AUDIT.md)

M2. La Home Docker usa una regia continua con camera, costruzione e cinque tavole agganciate al progresso nativo. Il percorso sticky a 1440 × 900 passa da 1.620 a 2.115 px. I testi pieni occupano dal 13,7% al 18,6% di scroll per capitolo e il titolo finale entra al completamento. Verificati il campionamento delle opacità avanti e indietro, il resize su cinque viewport e il passaggio al canvas con dieci gruppi a GLB ritardato. [Timeline e pose](3d-hero/SCROLL_SYNCHRONIZATION_AUDIT.md#regia-71)

M1. Sulla 3080 la 7.0 perdeva sia il poster sia il canvas al primo scroll. Riprodotto anche con ricaricamento e ripristino a metà sezione. La preview intermedia segue lo scroll con 41 fotogrammi del modello per formato. Il primo disegno WebGL rilegge la posizione dopo il completamento dei comandi GPU. Tre test con GLB trattenuto verificano crescita, confronto dei pixel e riavvolgimento a 1440, 375 e 667 px. [Traccia della baseline](../assets/3d-building/processed/home/v71/before/trace.json)

## LoboStudio 7.0

M5. Preview finale sulla 3080. Passano TypeScript, lint, build Docker preview e standalone, 8 unit test e 23 E2E. Verificati i percorsi A–H, 74 risposte 200 e un 404 atteso, ordine delle 57 schede, cinque viewport e 19 campioni Axe. CMS autenticato e lettura su un database temporaneo di prova. Confermati Hero 6.1, 18 gruppi, GLB invariato, poster, fallback, autoplay con entrambi i video e un solo frame Rainaldi attivo. La 7.0 è pronta per la revisione locale. Il rilascio pubblico attende approvazioni, hosting e prove su dispositivi reali. [Checklist e rollback](quality/RELEASE_CHECKLIST.md)

M4. La Home cinematografica evita 72.116 byte di trasferimento iniziale del carosello. Hero a 16,9–17,5 ms P95 e CLS aggiuntivo zero durante lo scroll. Le schede social usano l’origine configurata e la preview resta noindex. [Misure](quality/PERFORMANCE_REPORT_V7.md) · [SEO](quality/SEO_READINESS_V7.md)

M3. Ripristinati focus e offset dello skip link a 1440, 375 e 667 px. Nota di preview in un landmark e gerarchia H2 nelle cinque griglie di archivio. Axe riporta zero violazioni nei sette stati mirati, inclusi menu e galleria aperti in orizzontale. [Report accessibilità](quality/ACCESSIBILITY_REPORT_V7.md)

M2. Il viewer mostra l’avvio sopra il poster. In Chrome il comando è visibile alla prima apertura a 1440 × 900 e 375 × 812. Il link «Progetti in evidenza» focalizza ora la testata del carosello. L’archivio allinea Esplora in 3D al conteggio e Contatti comunica come viene aperta la bozza. [Schermate della rifinitura](../assets/3d-building/processed/home/v7/ux/)

M1. Audit eseguito dalla preview `d06f7c5` con 75 URL visitati. Individuati problemi di accesso al viewer, ancoraggio della Home, nome della CTA email, landmark, gerarchia dei titoli e immagini social. [Audit 7.0](quality/UX_UI_AUDIT_V7.md)

## Architectural Explorer 1.0 e carosello

Aggiornamento del carosello. Durante la rotazione entrambi i video partono in muto e la sequenza prosegue dopo sei secondi anche se il browser rifiuta l’anteprima. La riproduzione manuale mantiene la scheda selezionata. Su Docker 3080, verificata in Chrome la sequenza foto → Bologna → Sostegnazzo → prima foto a 1080 e 375 px, con il tempo del video in avanzamento. Passano TypeScript, lint, 8 unit test e 21 E2E. [Video del collaudo](../assets/3d-building/processed/home/explorer-1/carosello-con-video.webm)

M4. Superati TypeScript, lint, build del renderer, build Docker di preview e standalone, 8 unit test e 19 E2E. Verificati i cinque viewport, il fallback, la navigazione di ritorno, lo zoom a due dita e i comandi da tastiera. Verificati il login CMS e il catalogo. Il confronto della Hero 6.1 registra gli stessi stati di camera e dei 18 gruppi ai sei progressi, con differenza cromatica media inferiore a 0,001 su 255. Passano GLB ritardato, scroll inverso, passaggio dal poster al primo frame e fallback. Il GLB conserva la sua impronta. Il ciclo Home → Explorer → Home mantiene un solo frame Rainaldi attivo per volta. [Risorse WebGL](../assets/3d-building/processed/home/explorer-1/webgl-cycle.json) · [Hero](../assets/3d-building/processed/home/explorer-1/hero-comparison.json) · [Piano e rollback](architecture/ARCHITECTURAL_EXPLORER_PLAN.md#collaudo-locale-e-rollback)

M3. Momentum Rail avanza ogni sei secondi sulle fotografie e conserva il tempo di sosta dei video. Due copie visive per lato mantengono allineati i bordi al rientro del loop. Il controllo Pausa/Riprendi viene prima dei contenuti nella sequenza di tabulazione. Hover e visibilità sospendono, focus e azioni manuali fermano fino a una richiesta esplicita. Con movimento ridotto restano i comandi manuali. Verificati tre avanzamenti a tempo reale, ultimo → primo, frecce, tastiera, drag e swipe a 375 px. Il cambio di visibilità della scheda è simulato nel test Playwright. Il controllo precede le slide e include il testo visibile nel nome accessibile. [Pattern WAI-ARIA](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/) [Schermata](../assets/3d-building/processed/home/explorer-1/carosello-autoplay.jpg) · [Video](../assets/3d-building/processed/home/explorer-1/carosello-autoplay.webm)

M2. Il teaser Home e il collegamento nell’archivio aprono **Esplora in 3D**. Verificato il percorso Home → Esplora → Progetti → Esplora → Rainaldi → Home. Il catalogo corrente non ha una scheda Rainaldi associata. Il manifest prevede lo slug CMS da usare quando sarà verificato. [Teaser](../assets/3d-building/processed/home/explorer-1/teaser.jpg)

M1. La preview Docker locale espone l’indice `/esplora` e l’esperienza `/esplora/rainaldi`. Il viewer parte su richiesta dal poster, usa il medesimo frame e lo stesso GLB della Home, e apre l’edificio completo nel quartiere. Verificati in Chrome orbita, zoom, ripristino, ritorno a Progetti e console. [Indice](http://127.0.0.1:3080/esplora) · [Viewer](http://127.0.0.1:3080/esplora/rainaldi)

## 30 novembre 2026 · Visual Experience 6.1

M4. La 6.1 è attiva sulla 3080. La 6.0 approvata resta consultabile sulla 3094. Passano TypeScript, lint, build del renderer, preview e standalone Docker, 8 unit test, 15 E2E e 72 verifiche HTTP. Il primo frame mediano arriva in 2,015 s su desktop e 1,978 s a 375 px emulati. Il P95 dello scroll è 16,9–17,3 ms su desktop e 16,9–17,2 ms su mobile, con CLS aggiuntivo pari a zero. Confermati i 18 gruppi, il ritorno alla posa iniziale, la consegna dal poster a WebGL e i fallback. Restano il collaudo Safari/iOS e su telefono fisico e la disponibilità degli asset per l’Explorer. [6.1](http://127.0.0.1:3080/) · [6.0](http://127.0.0.1:3094/) · [Misure e rollback](3d-hero/HANDOFF.md#visual-experience-61)

M3. Prima del profilo Studio, il teaser mostra il poster finale e apre l’archivio progetti della copia editoriale. Verificati immagine decodificata, link HTTP 200 e assenza di un secondo canvas nella sezione a 1440 e 375 px. L’immagine desktop pesa 125.060 byte e viene richiesta in lazy loading. Il manifest versionato registra il modello esterno disponibile. [Teaser](../assets/3d-building/processed/home/v6/environment/teaser.jpg) · [Piano Explorer](architecture/ARCHITECTURAL_EXPLORER_PLAN.md)

M2. Il contesto concettuale aggiunge strada, marciapiedi, percorsi, cinque case, alberature e lampioni. Quattro mesh instanziate condividono camera e luce con l’assemblaggio. Le due texture procedurali da 128 px si generano localmente. Sul telefono le chiome passano da undici a sei gruppi di foglie per ramo. [Vista finale](../assets/3d-building/processed/home/v6/environment/m2-1.jpg)

M1. La testata LOBO STUDIO apre la timeline con la descrizione editoriale della Home. Lo studio precede i quattro capitoli Rainaldi. Verificati in Chrome la testata, le CTA e la scena nella stessa finestra. [Apertura isolata](../assets/3d-building/processed/home/v6/environment/m1-0.jpg)

## 29 novembre 2026 · Rainaldi 6.0 recuperata

La Home Docker sulla 3080 apre la 6.0 con canvas a piena larghezza, titoli che cambiano composizione e fondo che sfuma dall’avorio alla pietra. Rimossi dal Construction Reveal il poster persistente e la guida dei piani futuri. I 18 gruppi sono verificati ai sei progressi, anche a camera fissa. Il profilo Lorenzo e i contatti condividono la griglia della Home. Il footer resta in carbone e il portfolio usa moduli 4:3, immagini intere e focus visibile. [Homepage](http://127.0.0.1:3080/) · [Progetti](http://127.0.0.1:3080/progetti) · [Handoff](3d-hero/HANDOFF.md#recupero-cinematografico-60)

Passano le build Docker delle preview e dello standalone, la build del renderer, TypeScript, lint, 8 test unitari e 15 E2E. La verifica HTTP sulla 3080 copre 72 URL, incluso il login CMS. Il benchmark Chrome misura un P95 di 16,8–16,9 ms e CLS aggiuntivo pari a zero durante lo scroll su desktop e mobile emulato. Restano la revisione dello studio e il collaudo su Safari/iOS e telefono fisico. [Condizioni della prova](3d-hero/HERO_6_ART_DIRECTION.md#collaudo-della-60-recuperata)

## 29 novembre 2026 · Rainaldi a inquadratura continua

Rainaldi 6.0 scorre in un riquadro fisso, con fondo avorio e didascalie in dissolvenza. Il campo delle pose centrali è più ampio. Il profilo Lorenzo Bolelli si allinea ai contenuti della Home su avorio. La fascia Contatti usa il fondo pietra e il footer quello carbone. Il portfolio usa riquadri 4:3 allineati con fotografie intere e ordine editoriale preservato. [Regia](3d-hero/HERO_6_ART_DIRECTION.md#inquadratura-continua) · [Homepage](http://127.0.0.1:3080/) · [Progetti](http://127.0.0.1:3080/progetti)

Superati TypeScript, lint, 8 unit test e 15 E2E sulla 3080. Verificata la stabilità di posizione e dimensioni del canvas durante lo scroll sui cinque viewport, la corrispondenza dei poster con il primo frame nei tre formati e i fallback. L’impronta logica SQLite rimane la stessa dopo l’aggiornamento della preview.

## 29 novembre 2026 · Visual Experience 6

La [homepage editoriale](http://127.0.0.1:3080/) apre Rainaldi 6.0. La 5.0 si apre con `?hero=immersive`. Le pagine pubbliche condividono le nuove tavole e i contenuti del volume locale. [Audit](design/LOBO_VISUAL_AUDIT.md) · [Identità](design/LOBO_VISUAL_IDENTITY_2.md) · [Handoff](3d-hero/HANDOFF.md#visual-experience-6)

M1. Token definiti in globals.css, con famiglie locali, spaziatura fluida e curva condivisa.

M1. Verificati il riferimento, le route e la baseline editoriale sulla 3080. Audit e identità in docs/design.

M2. La variante editorial carica il canvas sulla 3080. Verificati build renderer, TypeScript e apertura in Chrome.

M3. Vista verificata nel browser con carosello, intestazione e chiusura della sequenza.

M4. Footer, recapiti e navigazione nella nuova cornice verificati in Chrome.

M5. Galleria e filtri verificati su progetti reali. La foto principale precede il racconto anche in formato compatto.

M6. Roadmap verificata sulle tre fasi reali, mantenendo il segnale di progresso.

M7. Indice e fotografia dei servizi verificati nel browser. La bozza dei contatti apre il programma email del visitatore.

M8. Corretto lo spostamento della figura WebGL nei cambi di capitolo. Verificati cinque viewport, costruzione nei due sensi e a camera bloccata, avvio con modello ritardato, renderer obsoleto e fallback. Docker preview e standalone, lint, TypeScript, 8 test unitari e 15 E2E su ciascuna porta superati. L’impronta logica SQLite calcolata in sola lettura coincide prima e dopo la ricreazione della preview 3080. Il branch `feat/lobo-visual-experience-6` integra le otto milestone, con la correzione di stabilità in `d2e617a`. [Misure e artefatti](3d-hero/HANDOFF.md#visual-experience-6)

## 29 novembre 2026 · Rainaldi 5.0 nella homepage editoriale

La [Home principale locale](http://127.0.0.1:3080/) apre direttamente la costruzione del palazzo Rainaldi. La 3080 legge i progetti pubblicati nel volume editoriale esistente. La [copia di collaudo](http://127.0.0.1:3091/) usa i dati di riferimento. Sulla 3080 sono stati verificati l’accesso al CMS, l’ordine e le fotografie delle tre schede della sezione «Progetti in fotografia» e l’uguaglianza dell’impronta dei dati SQLite prima e dopo l’aggiornamento.

Cinque capitoli accompagnano i 18 gruppi fino alla copertura. La luce radente, il riflesso del cielo sulle vetrate e i poster per i tre formati condividono la stessa palette. La fotografia dei progetti si vede per intero anche nella cornice desktop. [Collegamenti, misure e rollback](3d-hero/HANDOFF.md#hero-50)

## 28 novembre 2026 · Correzione Rainaldi 4.0

Il renderer della Fase 3, abbinato alla Home 4.0, interpretava `immersive` come vista dell’edificio intero. Riprodotto in Chrome e corretto con revisione condivisa, bundle con impronta e cache disattivata per il frame sulla 3091. La prova a camera fissa verifica la crescita da 2 a 18 gruppi. Lo scroll inverso e il primo fotogramma dopo caricamento ritardato restituiscono gli stessi stati. [Hero 4.0](http://127.0.0.1:3091/?hero=immersive) · [Prove e rollback](3d-hero/HANDOFF.md#hero-40--correzione-del-renderer-locale)

## 28 novembre 2026 · Hero Rainaldi 4.0

La variante locale `?hero=immersive` occupa l’intera larghezza e 820 px sotto la navbar nel viewport di 1440 × 900. Logo della navbar, CTA esistenti e titoli editoriali verificati in Chrome. Il ramo `feat/rainaldi-home-hero` conserva il punto di partenza. Apertura e registrazione precedenti sono in `assets/3d-building/processed/home/v4/before/`.

La regia usa otto pose, dagli ingombri dei solai in apertura alla vista del fotovoltaico. La costruzione occupa l’82% della sequenza e i titoli seguono lo stesso progresso. Il GLB servito conserva il digest della Fase 3 e tutti i 18 gruppi. Nel controllo a 1440 × 900, i sei fotogrammi corrispondono pixel per pixel nei due sensi. [Storyboard 4.0](3d-hero/HERO_4_STORYBOARD.md)

La preview 3091 apre in modalità `immersive`. In Chrome il primo fotogramma arriva in 2,32 s su desktop e 2,09 s su mobile emulato, con P95 intorno a 17 ms. Verificati cinque viewport, contrasto, poster, fallback e navigazione. La fotografia rimane il default dello standalone. [Consegna 4.0 e rollback](3d-hero/HANDOFF.md#hero-40--rainaldi-a-tutto-schermo)

## 28 novembre 2026 · Rainaldi, Fase 3

La Home locale sulla 3091 offre [Construction Reveal](http://127.0.0.1:3091/?hero=construction), [edificio completo](http://127.0.0.1:3091/?hero=cinematic) e [hero fotografica](http://127.0.0.1:3091/?hero=original). Il Reveal anima i 18 gruppi Vectorworks dalla base al fotovoltaico e conclude sulla vista d’insieme. I poster desktop e mobile derivano dal primo fotogramma. La prova con GLB ritardato conferma che il renderer parte dalla posizione di scroll già raggiunta.

Il collaudo copre cinque viewport, scorrimento nei due sensi, tastiera, rotellina, touch emulato, movimento ridotto e fallback. Build Docker, TypeScript, lint, 8 unit e 15 E2E della copia di riferimento superati. Le due aspettative sull’ordine editoriale sulla 3080 restano legate ai dati di riferimento. Il flag 3D resta disattivato fuori dalla preview di sviluppo. [Misure, confronti e rollback](3d-hero/HANDOFF.md#fase-3--hero-rainaldi-nella-home)

## 27 novembre 2026 · Rainaldi, Fase 2

La [demo cinematografica locale](http://127.0.0.1:3090/cinematic/) usa cinque capitoli e una camera reversibile controllata dallo scroll. La [demo tecnica](http://127.0.0.1:3090/) conserva rotazione e zoom. Collaudati cinque viewport, fallback, tastiera e touch emulato. Screenshot, video e misure sono nell’archivio privato. Commit della regia `e3bdf91`. [Storyboard](3d-hero/CINEMATIC_STORYBOARD.md) · [Risultati e rollback](3d-hero/HANDOFF.md)

## 27 novembre 2026 · Rainaldi, Fase 1

Demo di ispezione su [127.0.0.1:3090](http://127.0.0.1:3090/). Il GLB servito corrisponde alla copia validata. Pesa 4,87 MB e contiene 23 mesh e 828.081 triangoli. Confermata la correzione degli otto materiali opachi e del vetro. Disponibili quattro viste e un poster. Il collaudo del sito con i contenuti di riferimento registra 15/15 test E2E superati. [Audit](3d-hero/ASSET_AUDIT.md) · [Handoff e limiti del collaudo](3d-hero/HANDOFF.md)

## 25 novembre 2026 · Struttura del repository

- I Compose delle anteprime riservate sono in `docker/` accanto ai gateway, mentre l’avvio standard e la CI usano il Compose alla root. Il brief iniziale è consultabile in `docs/history/`. Contesti di build, mount, porte e identificativi dei progetti Compose verificati.
- Skill, configurazioni MCP e media originali restano sul computer. Le istruzioni condivise sono in `AGENTS.md` e `docs/`. La copia storica `asset/` continua a servire alle anteprime convenzionali già attive. [Guida alle skill](skills-installation.md) · [Archivio media](asset-workflow.md)

## 25 novembre 2026 · Archivio media unificato

- `assets/` è l’archivio operativo. Copiati 73 file da `asset/` con SHA-256 identico. I due download parziali `.crdownload` del vecchio inventario erano già assenti. Il manifest aggiorna percorsi, duplicati e materiali presenti. Il video di riferimento della hero è in `assets/3d-building/reference/`.
- Le nuove configurazioni Compose e gli script di preparazione leggono `assets/`. Confermati typecheck, 8 test unitari, build standalone e validazione dei tre Compose. In una preview isolata i 56 WebP e i campioni dei due video HTTP 206 sono identici a quelli della preview corrente. Lo standalone isolato serve lo snapshot e risponde 404 al percorso diretto dell’archivio. Le istanze locali 3080–3083 rispondono ancora 200.
- La cartella `asset/` rimane disponibile per i container avviati con la configurazione storica e per il rollback. [Struttura e procedura](asset-workflow.md)

## 25 novembre 2026 · Hero 3D Fase 0

- Verificati frontend, hero fotografica e animazioni scroll esistenti. Sei skill disponibili. Il server Motion ha restituito documentazione sullo scroll. Verificata da PowerShell la CLI Blender 5.3.0 con gli operatori FBX e glTF. FFmpeg, FFprobe e la CLI glTF non sono stati individuati in locale.
- La simulazione npm con Three 0.187.0 e Fiber 9.8.2 riesce con React 19.3.1 e Motion 14.14.0. Anche Drei 10.7.9 risolve i peer, con una seconda copia di Three 0.170.0 come dipendenza di `stats-gl`. La prima demo partirà da Fiber e dal loader Three. Il test a runtime resta da fare sul modello reale.
- Predisposto il workspace `assets/3d-building/`, con marker versionati e asset esclusi da Git e dal contesto Docker del sito. Rilevate le porte Docker 3080–3083 in uso. Demo futura su progetto separato e loopback. In attesa dello ZIP Vectorworks e della validazione del primo derivato. [Piano di produzione](3d-hero/PRODUCTION_PLAN.md)
- Verificati con `git check-ignore` i percorsi di ZIP, FBX, texture, video, Blender e GLB. Le tre configurazioni Compose correnti passano `config --quiet`. Otto test unitari superati.

## 24 novembre 2026 · recupero contesto

- Branch di partenza `feat/client-cms-preview` a `704ef69`. Lavoro ripreso su `fix/visual-experience-3-preview`. Alla ripresa erano già staged 102 aggiunte di configurazione MCP e skill locali. Il codice applicativo corrispondeva a `HEAD`.
- Visual Experience 3.0 è presente nel codice, con Showcase (`98be189`), roadmap (`f9cd3a5`), anteprima fotografica (`b8f1464`) e test (`3c0b70c`). Il report documenta il riassestamento iniziale dei font su Studio. [Report](visual-experience-3.md)
- Docker Desktop in modalità Linux. `preview` su 3080, `web` su 3081 e la copia editor su 3083 operativi. I container del viewer su 3082 risultavano fermi. Entrambi i tunnel Cloudflare risultavano fermi. `cloudflared` 2026.11.1 supporta `--allowed-mail`.
- Chromium ha riprodotto il difetto di Studio sulla copia editor con un ritardo di un secondo sui WOFF2. In una prima rilevazione, CLS da 0,0011 a 0,0636 su sei larghezze tra 360 e 1920 px. I risultati storici per l’intera suite sono nei report precedenti.
- Il titolare della richiesta ha confermato il riuso dell’indirizzo già autorizzato per l’editor anche per la preview di consultazione. Conservare indirizzo e URL temporaneo nello stato operativo locale.

## 24 novembre 2026 · Visual Experience 3.0

- Metriche dei font di riserva adeguate a Manrope e DM Sans. Il riquadro fotografico mantiene il posizionamento richiesto da Next Image anche quando è nascosto. [Report](visual-experience-3.md)
- La prova a 768 px ha riprodotto due volte CLS 0,0395 sulla build precedente. Sul gateway della nuova preview, con un secondo di ritardo sui WOFF2, il valore è 0,0170. A 360, 375, 390, 768, 1024, 1440 e 1920 px entrambe le famiglie hanno caricato e il documento rientra nel viewport.
- Playwright Chromium ha superato 15/15 prove sul gateway Docker e 7/7 prove applicabili con la build locale di produzione. Otto prove dipendono dai contenuti o dai componenti disponibili in anteprima.
- Build, typecheck, 8 test unitari e audit npm delle dipendenze di produzione passati. ESLint ha riportato un avviso preesistente nella skill Unslop.

## 24 novembre 2026 · Cloudflare Client Preview

- Gateway `127.0.0.1:3082` e servizio `studio` del progetto `lobostudio-client` avviati con il codice applicativo `09084f3`. L’app è su rete interna, con due mount dei soli media in lettura e senza configurazione o volume CMS.
- Sul gateway hanno risposto 57 schede, 4 categorie, 56 WebP e 2 video con Range HTTP `206`. Admin, CMS, API e sviluppo hanno risposto `404` alle richieste di lettura provate. Il gateway ha rifiutato le POST con `405` e applicato `noindex` e `no-store`.
- Quick Tunnel Viewer attivo al termine del collaudo. Il sito e i percorsi di prova su HTTPS rispondono con redirect `302` all’autenticazione. Chromium in sessione nuova mostra il modulo email Cloudflare. Il collaudo dopo il codice monouso è in attesa della casella autorizzata.
- Lo script rifiuta di restituire l’URL di un tunnel attivo se gli viene passato un altro indirizzo. URL e identità autorizzata sono nel registro locale `%LOCALAPPDATA%\LoboStudio\client-preview\tunnel.json`. Consulta [la guida operativa](client-preview.md) per stato e revoca.

## 24 novembre 2026 · copia con editor

- Quick Tunnel Editor attivato per lo stesso indirizzo autorizzato del Viewer. I due tunnel risultano operativi. Il gateway editor sulla 3083 riusa il volume esistente `lobostudio-editor_cms-data`, distinto da quello del CMS locale.
- Dall’esterno, Home, `/admin`, archivio e media richiedono l’autenticazione Cloudflare via HTTPS. Il modulo email è visibile in Chromium da una nuova sessione. Sul gateway locale sono verificati il collegamento **Area riservata**, il login con la password dedicata, il cookie `Secure`, `HttpOnly` e `SameSite=Strict`, le sezioni Progetti e Libreria media e il logout.
- Resta la prima prova del destinatario con codice email, password CMS e una modifica di esempio. URL temporaneo e credenziale dedicata sono nello stato operativo locale `%LOCALAPPDATA%\LoboStudio\editor-preview`. [Procedura](client-preview.md#copia-di-prova-con-editor)

## 24 novembre 2026 · preparazione della pubblicazione

- Guida GitHub Actions, GHCR, VPS e Cloudflare con procedura di rilascio per digest e archivio persistente. La configurazione proposta usa SQLite anche per i media iniziali. L’integrazione dei media su R2 precede l’importazione massiva.
- Esempi verificati localmente per sintassi e per configurazione Compose dei due ambienti. Provati snapshot SQLite in WAL, ripristino di dati sintetici e rifiuto di un’importazione invalida o su un database esistente. Il job GHCR e l’installazione sul VPS restano da predisporre. [Guida GitHub e VPS](production-publishing.md)

## 24 novembre 2026 · credito del sito

- Il footer include «Realizzazione web · Ashraf Chouikh». Verificati la resa e il contrasto a sei larghezze tra 360 e 1920 px nella preview locale sulla 3080. Build e typecheck superati. Otto unit test e sette prove Playwright di produzione superati.

## 28 novembre 2026 · Rainaldi, integrazione locale

Milestone A verificata sul branch `feat/rainaldi-home-hero`. La Home cinematografica sulla porta 3091 riusa il modello e la camera della Fase 2. Il flag server agisce nella sola preview di sviluppo dedicata. Il primo collaudo Chrome ha caricato il canvas nella Home con titolo CMS e CTA. Build del renderer e della preview Docker, TypeScript e test unitari eseguiti. Le viste iniziali della Home originale sono in `assets/3d-building/processed/home/`.

Milestone B. Tutti i 3.809 pezzi della selezione sono stati associati alla gerarchia Vectorworks usando il GLB di riferimento. La variante privata raggruppa i pezzi in 18 gruppi, con 90 mesh, 828.081 triangoli, 23 materiali e 16 immagini. Il validatore ha registrato zero errori sia prima sia dopo la decodifica Meshopt. Sei viste della Home confermano il passaggio dal lotto al palazzo completo. Il modello cinematografico originale resta il riferimento.
