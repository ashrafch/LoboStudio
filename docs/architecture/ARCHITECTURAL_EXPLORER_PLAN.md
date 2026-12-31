# Architectural Explorer 1.0

> Aggiornamento 31/12/2026. Il selettore dei piani, la pianta e la visita degli alloggi descritti qui come passi successivi sono realizzati per Rainaldi. Fa fede [Piani esplorabili](../3d-hero/FLOORS.md).

## Esperienza disponibile

La [preview locale](http://127.0.0.1:3080/esplora) mostra i progetti con un esterno utilizzabile nel catalogo dei manifest. Il teaser della Home e il link nell’archivio aprono l’indice. Da lì [Rainaldi](http://127.0.0.1:3080/esplora/rainaldi) apre l’edificio completo nel suo contesto residenziale concettuale. Da ogni pagina Explorer si torna a Home e Progetti.

La route `/esplora/[projectId]` usa la chiave del manifest. La disponibilità è limitata alle copie locali con `LOBO_RAINALDI_LOCAL_FILES=1`. Il catalogo esporta soltanto progetti con almeno un edificio e un esterno disponibile. Il CMS resta la fonte del catalogo editoriale. Il campo opzionale `portfolioSlug` abilita il collegamento da una scheda esistente se lo slug coincide esattamente. Lo slug Rainaldi attende un’associazione confermata.

## Visualizzatore esterno

`BuildingViewer` riceve il titolo e il riferimento all’esterno dal manifest. Il poster presenta la scena mentre la persona decide se avviare il 3D. L’azione avvia un solo iframe. Il frame Rainaldi esistente esegue la modalità orbitale con la stessa scena, gli stessi materiali, la stessa luce e il GLB già montato per la Home. `BuildingOrbit` imposta la camera e aggiorna l’inquadratura tramite OrbitControls, con distanza e angolazione limitate. Il frame si aggiorna su richiesta.

Mouse e touch possono ruotare e zoomare. I comandi HTML equivalenti ruotano, avvicinano, allontanano e riportano alla vista iniziale. Lo stesso pulsante di avvio diventa Ripristina e conserva il focus. Con movimento ridotto il poster e l’avvio esplicito restano operativi. L’orbita risponde ai gesti diretti e i comandi cambiano posizione immediatamente. In caso di errore, contesto WebGL perso o caricamento scaduto, il poster accompagna il comando Riprova. L’iframe e il suo contesto vengono rimossi quando si passa ad altre route.

## Manifest di progetto

Ogni manifest TypeScript registra edificio, metadati, asset di scena, poster, collegamento editoriale e piani. La voce Rainaldi riusa la scena esistente in `/__rainaldi/`. Per aggiungere un progetto, registrare il suo esterno autorizzato, poster e sorgente del frame, mantenendo il protocollo di caricamento e i comandi. Assegnare lo slug editoriale solo dopo aver verificato la scheda. [Contratto TypeScript](../../components/explorer/manifest.ts)

| Entità | Dati e responsabilità |
| --- | --- |
| Progetto | projectId, metadati editoriali, eventuale portfolioSlug e uno o più edifici. |
| Edificio | buildingId, modelAsset, riferimento al frame e al poster, piani verificati. |
| Piano | floorId, etichetta, quota in metri, planAsset e trasformazione dalla pianta al riferimento dell’edificio. |
| Unità | unitId, etichetta, perimetro ordinato nel piano X/Z, modelAsset, trasformazione dell’interno, camera di ingresso e punti di navigazione. |
| Asset | Stato mancante, in revisione o disponibile. Solo un asset disponibile ha indirizzo e descrizione utilizzabili dal visualizzatore. |

Il riferimento condiviso usa metri e asse Y verso l’alto. Ogni trasformazione esplicita traslazione, rotazione in radianti e scala. Prima di importare una tavola registrare origine, orientamento, scala e corrispondenza di almeno tre punti con il modello. Convertire i perimetri nel riferimento della pianta e controllarne la sovrapposizione alla tavola. Conservare i file sorgente e la calibrazione nell’archivio di progetto.

## Esperienza e componenti previsti

1. Il prossimo modulo sarà un selettore HTML di piani verificati da affiancare a BuildingViewer. Raggiungerà la stessa selezione del modello da tastiera.
2. La selezione di un piano carica la sua tavola reale. Un livello SVG sovrappone i perimetri verificati e condivide gli stessi ID con l’elenco HTML delle unità. Ogni selezione ha un nome, un contorno e uno stato di focus.
3. La selezione di una unità disponibile carica il relativo GLB arredato. La camera parte dal punto di ingresso verificato. Stanze, balconi e terrazzi diventano raggiungibili solo dopo il controllo dei punti di navigazione e dei passaggi.
4. I comandi per tornare a pianta, piano ed edificio ripristinano selezione, camera e focus. Il coordinatore gestisce questi stati con gli ID del manifest. Un cambio di piano annulla i caricamenti precedenti e discrimina le risposte tardive.

Il selettore di piani, la vista della pianta e il visualizzatore dell’unità potranno essere riutilizzati passando un altro manifest. Il visualizzatore esterno condivide camera e renderer con la vista interna solo durante una sessione Explorer. L’assemblaggio narrativo della Home ha una timeline propria.

## Materiali da ricevere

Servono piante approvate, quote e origini di piano, identificativi delle unità, perimetri chiusi, associazioni alle tavole, modelli arredati, materiali, geometrie dei terrazzi e punti camera percorribili. Per ogni derivato registrare revisione, autore, autorizzazione, destinazione e limiti di distribuzione. Una geometria di solaio nel GLB esterno documenta una fase costruttiva. L’abilitazione alla visita richiede un piano verificato dallo studio.

## Accessibilità, mobile e prestazioni

Usare comandi da tastiera e touch equivalenti, nomi leggibili, focus ripristinato e una descrizione testuale della selezione. In movimento ridotto sostituire i voli di camera con il passaggio diretto fra viste. Su telefono mostrare un pannello alla volta e consentire il ritorno con un comando sempre visibile. Gli stati di caricamento ed errore mantengono la lista dei piani e offrono un nuovo tentativo. Se WebGL manca, mantenere le tavole e la lettura HTML.

Caricare pianta e interno solo alla selezione. Conservare un unico interno residente, liberare materiali, geometrie e texture al cambio di unità e verificare picco di memoria, tempo di apertura e frame interval su telefono reale. Il teaser usa un’immagine lazy con dimensioni dichiarate. La pagina dell’esterno usa il poster validato e avvia il renderer dopo un’azione esplicita.

## Roadmap

- Concordare con lo studio asset, diritti e identificativi di un piano pilota. Verificare la calibrazione su una tavola quotata.
- Collegare il piano pilota alla scheda con selettore accessibile, tavola e perimetri revisionati. Collaudare gli stati di disponibilità.
- Integrare un alloggio approvato. Verificare scala, ingresso, percorsi interni ed esterni e ritorno alla pianta.
- Validare una seconda commessa con lo stesso contratto prima di introdurre eventuali controlli redazionali nel CMS.

## Collaudo locale e rollback

Verificati indice, pagina Rainaldi, collegamenti Home e Progetti, zoom/rotazione/ripristino, orbita touch, avvio con movimento ridotto e fallback in caso di WebGL indisponibile o di download interrotto. I test della pagina sono eseguiti sulla preview Docker a 1920 × 1080, 1440 × 900, 768 × 1024, 375 × 812 e 667 × 320. Un progetto sconosciuto restituisce 404. Gli asset attuali sono il GLB di costruzione, il poster finale e il quartiere procedurale della 6.1. Le prove sono raccolte nell’archivio locale escluso da Git. [Schermate dei viewport](../../assets/3d-building/processed/home/explorer-1/responsive.jpg) · [Prove del viewer](../../assets/3d-building/processed/home/explorer-1/viewer-qa.json)

Tre prove a DPR 1 in Chrome mostrano il primo frame mediano della Hero a 2,015 → 1,985 s su desktop e 1,978 → 2,008 s su mobile emulato. P95 del documento 16,8–17,0 ms su desktop e 16,9–17,3 ms su mobile con CLS aggiuntivo durante lo scroll pari a zero. Il bundle condiviso trasferisce 353.485 byte contro i 348.674 della 6.1 nella stessa configurazione locale. [Misure](../../assets/3d-building/processed/home/explorer-1/performance.json)

Nella prova Home → indice → poster → orbita → Home i frame Rainaldi attivi sono 1/0/0/1/1 e i due frame precedenti risultano scollegati. La Home usa 18 texture, 56 buffer e 4 framebuffer sia al primo passaggio sia al ritorno. L’heap JavaScript misurato da Chrome dopo la garbage collection è circa 16,8 → 11,3 → 11,8 → 17,8 → 18,5 MB. Include pagina, navigazione e cache. È un campione locale. La memoria GPU in byte resta da misurare. [Campione WebGL](../../assets/3d-building/processed/home/explorer-1/webgl-cycle.json)

Per replicare i test end-to-end con Docker già in ascolto sulla 3080 impostare `LOBO_E2E_BASE_URL=http://127.0.0.1:3080`, `LOBO_E2E_PREVIEW=1` e `LOBO_E2E_EXPLORER=1`, quindi eseguire `npm run test:e2e`. Per rieseguire l’assemblaggio impostare `RAINALDI_EDITORIAL_QA=1` e `RAINALDI_QA_OUT=assets/3d-building/processed/home/explorer-1`, quindi eseguire `node scripts/rainaldi/assembly-regression.mjs --editorial`.

Per tornare alla Home 6.1 approvata, con le modifiche locali salvate, selezionare `feat/rainaldi-environment-explorer-foundation` a `89ae7ac`, ricostruire il renderer e ricreare il solo servizio `preview` con il volume CMS esistente. Per ripristinare Explorer 1.0 selezionare `feat/architectural-explorer-entry-autoplay` e ripetere le build.

```powershell
git switch feat/rainaldi-environment-explorer-foundation
npm --prefix demos/rainaldi run build
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --build --no-deps preview
```
