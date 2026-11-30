# ArchitecturalExplorer

## Cosa si può vedere oggi

La Home locale presenta una vista del modello esterno Rainaldi con il suo contesto concettuale e un testo che introduce l’esplorazione futura. Il teaser riusa il poster ottimizzato della scena e il catalogo dei progetti. Se il catalogo visibile contiene una scheda Rainaldi, il link apre quella scheda. Negli altri casi apre l’archivio. La Home carica un solo canvas. Sulla preview editoriale della 6.1 il collegamento apre l’archivio. Verificati in Chrome la decodifica del poster, il collegamento e l’assenza di un canvas nella sezione a 1440 e 375 px. [Desktop](../../assets/3d-building/processed/home/v6/environment/teaser.jpg) · [Mobile](../../assets/3d-building/processed/home/v6/environment/teaser-mobile.jpg)

## Manifest di progetto

La fonte proposta è un manifest TypeScript versionato per progetto. Il teaser legge titolo e descrizione dal manifest. Il CMS continua a governare le schede e il loro ordine. Il collegamento editoriale futuro userà un identificatore stabile concordato con lo studio. La prima integrazione Rainaldi registra un edificio e il derivato esterno locale. L’elenco dei piani esplorabili è vuoto in attesa delle tavole. [Contratto TypeScript](../../components/explorer/manifest.ts)

| Entità | Dati e responsabilità |
| --- | --- |
| Progetto | projectId e metadati editoriali. Contiene uno o più edifici. |
| Edificio | buildingId, asset del modello e piani verificati. |
| Piano | floorId, etichetta, quota in metri, planAsset e trasformazione dalla pianta al riferimento dell’edificio. |
| Unità | unitId, etichetta, perimetro ordinato nel piano X/Z, modelAsset, trasformazione dell’interno, camera di ingresso e punti di navigazione. |
| Asset | Stato mancante, in revisione o disponibile. Solo un asset disponibile ha indirizzo e descrizione utilizzabili dal visualizzatore. |

Il riferimento condiviso usa metri e asse Y verso l’alto. Ogni trasformazione esplicita traslazione, rotazione in radianti e scala. Prima di importare una tavola registrare origine, orientamento, scala e corrispondenza di almeno tre punti con il modello. Convertire i perimetri nel riferimento della pianta e controllarne la sovrapposizione alla tavola. Conservare i file sorgente e la calibrazione nell’archivio di progetto.

## Esperienza e componenti previsti

1. Una scheda con asset autorizzati apre il visualizzatore dell’edificio su richiesta. Una lista HTML consente di scegliere il piano anche senza interagire con la geometria.
2. La selezione di un piano carica la sua tavola reale. Un livello SVG sovrappone i perimetri verificati e condivide gli stessi ID con l’elenco HTML delle unità. Ogni selezione ha un nome, un contorno e uno stato di focus.
3. La selezione di una unità disponibile carica il relativo GLB arredato. La camera parte dal punto di ingresso verificato. Stanze, balconi e terrazzi diventano raggiungibili solo dopo il controllo dei punti di navigazione e dei passaggi.
4. I comandi per tornare a pianta, piano ed edificio ripristinano selezione, camera e focus. Il coordinatore gestisce questi stati con gli ID del manifest. Un cambio di piano annulla i caricamenti precedenti e discrimina le risposte tardive.

Il selettore di piani, la vista della pianta e il visualizzatore dell’unità potranno essere riutilizzati passando un altro manifest. Il visualizzatore esterno condivide camera e renderer con la vista interna solo durante una sessione Explorer. L’assemblaggio narrativo della Home ha una timeline propria.

## Materiali da ricevere

Servono piante approvate, quote e origini di piano, identificativi delle unità, perimetri chiusi, associazioni alle tavole, modelli arredati, materiali, geometrie dei terrazzi e punti camera percorribili. Per ogni derivato registrare revisione, autore, autorizzazione, destinazione e limiti di distribuzione. Una geometria di solaio nel GLB esterno documenta una fase costruttiva. L’abilitazione alla visita richiede un piano verificato dallo studio.

## Accessibilità, mobile e prestazioni

Usare comandi da tastiera e touch equivalenti, nomi leggibili, focus ripristinato e una descrizione testuale della selezione. In movimento ridotto sostituire i voli di camera con il passaggio diretto fra viste. Su telefono mostrare un pannello alla volta e consentire il ritorno con un comando sempre visibile. Gli stati di caricamento ed errore mantengono la lista dei piani e offrono un nuovo tentativo. Se WebGL manca, mantenere le tavole e la lettura HTML.

Caricare pianta e interno solo alla selezione. Conservare un unico interno residente, liberare materiali, geometrie e texture al cambio di unità e verificare picco di memoria, tempo di apertura e frame interval su telefono reale. Il teaser attuale usa un’immagine lazy con dimensioni dichiarate.

## Roadmap

- Concordare con lo studio asset, diritti e identificativi di un piano pilota. Verificare la calibrazione su una tavola quotata.
- Collegare il piano pilota alla scheda con selettore accessibile, tavola e perimetri revisionati. Collaudare gli stati di disponibilità.
- Integrare un alloggio approvato. Verificare scala, ingresso, percorsi interni ed esterni e ritorno alla pianta.
- Validare una seconda commessa con lo stesso contratto prima di introdurre eventuali controlli redazionali nel CMS.
