# Checklist di rilascio LoboStudio 7.0

## Stato

La 7.0 è una revisione della preview Docker locale. La pubblicazione attende approvazione di contenuti, logo, diritti delle foto e di Rainaldi, recapiti e documenti legali. Servono dominio e hosting confermati, backup verificato, protezione dell’area riservata e procedura di rollback sulla topologia effettiva. [Registro di pubblicazione](../go-live-status.md)

## Percorsi sulla preview

| Percorso | Esito atteso |
| --- | --- |
| Home → Progetti → Dettaglio | Prima scheda illustrata raggiungibile, titolo coerente, galleria e ritorno. |
| Home → Explorer → Rainaldi → Home | Poster iniziale, modello dopo il comando, orbita, zoom e reset. Durante l’uscita il frame precedente viene scollegato. |
| Home → Studio → Contatti | Profilo, recapiti e bozza mailto corretti. Fermare il test prima dell’invio. |
| Servizi → Indice → Competenza → Contatti | Titolo della competenza focalizzato sotto l’header e CTA pertinente. |
| Progetti → Filtro categoria → Dettaglio | Categoria corrente riconoscibile, risultati navigabili. |
| Home → Carosello → Progetto | Foto, due video muti e loop regolare. Pausa e comandi manuali funzionanti, documento verticale fermo. |
| CMS | Login visibile sulla 3080. Login e lettura delle sezioni in fixture isolata. |
| Mobile | Menu, categorie, ricerca, stato vuoto e azzeramento. |

E2E e osservazioni a schermo usano Chromium con desktop e touch emulato. [Percorsi effettivi](../../assets/3d-building/processed/home/v7/journeys.json) · [Inventario route](../../assets/3d-building/processed/home/v7/after/routes.json) · [Report accessibilità](ACCESSIBILITY_REPORT_V7.md)

## Esito del collaudo locale

- Passano TypeScript, ESLint, 8 unit test, 23 E2E e le build Docker preview e standalone. Il controllo npm delle dipendenze di produzione riporta zero vulnerabilità.
- Chrome ha verificato 74 URL attivi con HTTP 200, un 404 atteso, cinque viewport, 19 campioni Axe, link interni e console sui percorsi principali. L’ordine delle 57 schede di archivio coincide prima e dopo.
- Confermati i 18 gruppi Rainaldi, immagine e camera 6.1, avanti/indietro, GLB ritardato, consegna dal poster e fallback. La CTA Progetti in evidenza focalizza la testata. Hero, EnvironmentRoot, camera e GLB hanno gli stessi sorgenti e derivati della baseline.
- Il CMS della preview espone il login. Sullo standalone isolato e temporaneo passano login di fixture, lettura delle sezioni Pagine e Progetti e controlli del noindex. [Verifica CMS isolata](../../assets/3d-building/processed/home/v7/cms-isolated.json)
- La revisione visiva finale rende primario il pulsante Avvia il modello 3D, con stato di hover coerente e contrasto verificabile anche mentre carica. Il comando resta interamente visibile a 1440 × 900, 375 × 812 e 667 × 320. [Prima/dopo desktop](../../assets/3d-building/processed/home/v7/confronto-1440.jpg) · [Prima/dopo mobile](../../assets/3d-building/processed/home/v7/confronto-375.jpg)

## Dispositivi e rete da verificare

Usare una copia autorizzata della 7.0 raggiungibile dal dispositivo. Registrare data, revisione, browser e versione, dispositivo, larghezza e altezza del viewport, rete, passo, esito e schermata o video. Registrare PASS, FAIL o N/D.

| Da eseguire | Procedura | Esito atteso |
| --- | --- | --- |
| Safari su macOS e iOS | Aprire Home con cache fredda, scorrere fino a metà costruzione e tornare all’inizio. Ripetere con movimento ridotto attivo. | Il poster cede il posto a un solo modello. Gli stessi piani ricompaiono tornando indietro. La versione statica espone fasi e CTA. |
| Smartphone fisico iOS e Android | Usare menu e categoria in verticale, poi ruotare in orizzontale. Aprire e chiudere una galleria. Passare all’Explorer e provare orbita, pinch, reset e ritorno. | Menu e frecce raggiungibili, focus ripristinato, viewer fruibile, nessuna barra laterale involontaria. |
| Rete mobile | Aprire Home ed Explorer alla prima visita e misurare il primo frame. Interrompere la rete durante il download e riprovare. | Il poster resta leggibile, la Home è navigabile e l’Explorer mostra stato e riprova. Registrare tempi e condizioni della rete. |
| Trackpad | Scorrere la Hero lentamente e in senso inverso, fare swipe orizzontale sul carosello, riprendere e lasciare passare entrambi i video. | La pagina scorre sul suo asse, la scheda è centrata, pausa e ripresa sono distinguibili. |
| Screen reader e multimedialità | Provare VoiceOver o NVDA con skip link, menu, filtri, galleria, contatti e viewer. Ascoltare gli originali video e valutare alternative per audio e informazioni visive. | Landmarks, titoli e controlli si annunciano in ordine. Eventuale parlato e informazioni essenziali hanno alternative approvate. |

## Riproduzione e rollback locale

Per la build e i test usare Node/npm, il lockfile e Docker. La suite della preview riconosce `LOBO_E2E_BASE_URL=http://127.0.0.1:3080`, `LOBO_E2E_PREVIEW=1` e `LOBO_E2E_EXPLORER=1`. I derivati 3D devono essere disponibili nei percorsi già montati dal Compose editoriale.

Per tornare alla baseline `d06f7c5`, salvare eventuali modifiche locali e seguire questi comandi.

```powershell
git switch fix/home-carousel-video-autoplay
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
```

Per riaprire la 7.0 selezionare `feat/lobo-v7-quality-refinement` e ripetere i comandi di build. Compose riusa `lobostudio_cms-data`. Dopo ogni ricreazione verificare Home, primo frame WebGL, archivio e login sulla 3080.
