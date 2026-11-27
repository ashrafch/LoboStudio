# Prossimi passi

## Rainaldi · prima dell’integrazione nella hero

1. Far rivedere allo studio le cinque scene e la resa dei materiali. Concordare la vista di apertura, il dettaglio e il testo finale. [Demo](http://127.0.0.1:3090/cinematic/) · [Storyboard](3d-hero/CINEMATIC_STORYBOARD.md)
2. Collaudare Safari/iOS, un telefono reale e una rete mobile. Usare le misure desktop e il poster come riferimento. Verificare i diritti per un GLB scaricabile dal browser.
3. Solo dopo approvazione, provare la Fase 3 dietro un’opzione disattivata di default. Verificare entrambe le modalità della hero con contenuti CMS, navigazione, movimento ridotto e budget della Home. [Handoff](3d-hero/HANDOFF.md)

## Collaudo e pubblicazione del sito

1. **Collaudo con il destinatario.** Sul link con editor completare l’accesso con il codice email e la password dedicata, aprire **Area riservata** e provare il flusso bozza → anteprima → pubblicazione nella copia isolata. Sul link di sola consultazione, verificare una scheda con foto e il `404` di `/admin` dopo il codice email. Verificare lo stato dei tunnel prima di condividere i link. [Stato](CURRENT_STATE.md) · [Guida](client-preview.md)
2. **Pubblicazione.** Confermare dominio, contenuti, revisione di rilascio e VPS con lo studio. Preparare il job GHCR, il volume persistente e il collaudo isolato seguendo la guida. Al lancio SQLite contiene anche i media. Prima dell’importazione massiva, provare la migrazione dei media a storage oggetti preservando ID e riservatezza delle bozze. [Guida GitHub e VPS](production-publishing.md) · [Stato go-live](go-live-status.md)
3. **Verifica prima del go-live.** Completare i controlli su Firefox, Safari, screen reader e dispositivo touch fisico, quindi aggiornare il registro di pubblicazione.

Al prossimo aggiornamento programmato delle anteprime, usare il Compose che monta `assets/` e verificare di nuovo il logo, le immagini e i due video. Conservare la copia `asset/` finché il mount storico serve a container attivi o al rollback. [Gestione degli asset](asset-workflow.md)

Cloudflare R2 è il candidato per i media e GitHub Container Registry è il candidato per le immagini Docker. Per stimare la capacità, 500 progetti con 20 foto da 300 KB occuperebbero circa 3 GB per un’unica variante WebP, a cui aggiungere video, altre varianti e copie di backup. Per riprodurre un problema scaricare l’immagine identificata dal digest. Quando servono i contenuti correnti, usare una copia coerente e isolata del database e dei media pertinenti.
