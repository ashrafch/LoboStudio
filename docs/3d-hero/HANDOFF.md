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
