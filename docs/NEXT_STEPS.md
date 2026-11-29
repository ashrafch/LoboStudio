# Prossimi passi

## Rainaldi · prima della preview cliente

1. Rivedere con lo studio la Hero 5.0 sulla homepage editoriale, soprattutto la luce sulle logge e la lettura dei capitoli in verticale. Confrontare la direzione visiva con le catture della 4.0. [Homepage editoriale](http://127.0.0.1:3080/) · [Consegna 5.0](3d-hero/HANDOFF.md#hero-50)
2. Collaudare Safari/iOS, un trackpad, un telefono fisico di fascia media e una rete mobile. Confrontare tempi di avvio, fluidità e poster con le misure locali.
3. Verificare l’autorizzazione a distribuire il derivato GLB scaricabile. Dopo approvazione, verificare in un ambiente riservato la separazione dalle copie editoriali, le regole di accesso del modello, la cache, il fallback e il rollback. Per la copia cliente mantenere la hero fotografica fino al collaudo.

## Collaudo e pubblicazione del sito

1. **Collaudo con il destinatario.** Sul link con editor completare l’accesso con il codice email e la password dedicata, aprire **Area riservata** e provare il flusso bozza → anteprima → pubblicazione nella copia isolata. Sul link di sola consultazione, verificare una scheda con foto e il `404` di `/admin` dopo il codice email. Verificare lo stato dei tunnel prima di condividere i link. [Stato](CURRENT_STATE.md) · [Guida](client-preview.md)
2. **Pubblicazione.** Confermare dominio, contenuti, revisione di rilascio e VPS con lo studio. Preparare il job GHCR, il volume persistente e il collaudo isolato seguendo la guida. Al lancio SQLite contiene anche i media. Prima dell’importazione massiva, provare la migrazione dei media a storage oggetti preservando ID e riservatezza delle bozze. [Guida GitHub e VPS](production-publishing.md) · [Stato go-live](go-live-status.md)
3. **Verifica prima del go-live.** Completare i controlli su Firefox, Safari, screen reader e dispositivo touch fisico, quindi aggiornare il registro di pubblicazione.

Al prossimo aggiornamento programmato delle anteprime, usare il Compose che monta `assets/` e verificare di nuovo il logo, le immagini e i due video. Conservare la copia `asset/` finché il mount storico serve a container attivi o al rollback. [Gestione degli asset](asset-workflow.md)

Cloudflare R2 è il candidato per i media e GitHub Container Registry è il candidato per le immagini Docker. Per stimare la capacità, 500 progetti con 20 foto da 300 KB occuperebbero circa 3 GB per un’unica variante WebP, a cui aggiungere video, altre varianti e copie di backup. Per riprodurre un problema scaricare l’immagine identificata dal digest. Quando servono i contenuti correnti, usare una copia coerente e isolata del database e dei media pertinenti.
M3 · Proseguire con archivio e schede.
M5 · Collaudare metodo e Studio.
M6 · Completare servizi e pagine interne.
M7 · Collaudare le cinque dimensioni e le due Home.
