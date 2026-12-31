# Prossimi passi

## Pubblicazione · Cosa manca

**In attesa.** Il 31 dicembre 2026 il committente dello sviluppo ha deciso di non pubblicare ancora su internet. La versione finale approvata è quella della [3080](http://127.0.0.1:3080/), con il codice su GitHub.

La versione pubblica con progetti, foto e 3D è pronta e ferma. Si riavvia sulla 3084 con `docker compose -f docker/compose.public.yaml up -d --wait`. `LOBO_PORTFOLIO=1` mostra soltanto ciò che lo studio ha autorizzato il 31 dicembre 2026.

1. Dallo studio: denominazione, sede, P.IVA, recapiti e testi definitivi di privacy e note legali. Le due pagine sono ancora bozze e Contatti non mostra recapiti.
2. Dallo studio, conferma separata per ciò che resta nascosto: profilo e ritratto del fondatore, persone, logo, loghi dei clienti, rassegna stampa, resoconto sisma, i due video d’archivio. Ogni voce segue ancora `localPreview`: va attivata quando arriva il consenso.
3. Dominio, accesso al DNS e server. [Guida GitHub e VPS](production-publishing.md)
4. Poi: immagine Docker con `LOBO_PORTFOLIO=1`, media in `/srv/lobostudio/media`, collaudo su staging, dominio. [Stato go-live](go-live-status.md)

## Revisione dello studio · Piani esplorabili

Sulla 3080 far rivedere la fine della hero e `/esplora/rainaldi`, poi confermare o correggere in `components/explorer/floors.ts`:

1. Superfici, scala del modello e uso di ogni ambiente.
2. Lettere o identificativi degli alloggi.
3. Porte che mancano nel modello: secondo bagno dell’alloggio B al primo e secondo piano, zona notte dell’alloggio B al quarto.
4. Arredi e finiture interne illustrative: approvarli come tali o indicare quelli reali. Se cambiano, aggiornare `floors.py` e `rich_rooms.py` e rifare le viste: circa tre minuti per stanza su questo computer.
5. Quartiere e giardino concettuali: confermare che possano restare o fornire il contesto reale.

Provare anche su Safari/iOS e Android fisico: tocco sulla facciata, visita delle stanze, memoria della scheda grafica. [Piani esplorabili](3d-hero/FLOORS.md)

## Revisione dello studio · Pagine e film del metodo

In attesa del riscontro dello studio. Sulla 3080 far rivedere:

1. Home: carosello «Progetti in evidenza» con rotazione ogni 3,5 s e «Progetti in fotografia» guidato dallo scroll.
2. Progetti › Tutti: fascia 3D con un solo modello a tutta riga.
3. Studio: banda del fondatore e film del metodo «Dal rilievo alla realizzazione». Va approvato come immagine illustrativa: schizzo, modello 3D, cantiere, palazzo finito con giardino e passanti. [Film del metodo](3d-hero/METHOD_FILM.md)
4. Servizi: foto fissa accanto all'elenco numerato.

Raccogliere le osservazioni, poi correggere sul branch `feat/rainaldi-construction-film` o su un branch nuovo da questo. Prima della pubblicazione serve un hosting per i video del film e del metodo, oggi montati solo nella preview.

## Rainaldi · Film del cantiere

1. Far rivedere allo studio il film `/?hero=film` sulla 3080: sequenza delle fasi, tecnologia costruttiva rappresentata, quartiere e persone illustrative, finale in strada. Il film è già la hero predefinita della 3080; `?hero=editorial` riapre la regia precedente.
2. Provare lo scrub su Safari/iOS, Android fisico e trackpad. Misurare il tempo al primo fotogramma su rete cellulare, con 4,3 MB per il mobile. Se serve, valutare il caricamento a tratti oppure una versione più corta.
3. Per un altro progetto 3D, seguire la sezione «Aggiungere un progetto 3D» della [guida](3d-hero/CONSTRUCTION_FILM.md). Servono un GLB con i gruppi di livello e la conferma della scheda di portfolio.

## Rainaldi 7.3 · Revisione su dispositivi

Verificare il velo a cache fredda su Safari/iOS, Android fisico, trackpad e rete cellulare. In verticale e landscape, scorrere durante il caricamento e confrontare il primo frame con i video Chrome. Provare l’apertura e il rientro di focus nell’Explorer. Annotare se il picco di avvio è percepibile sul dispositivo reale. [Home Docker](http://127.0.0.1:3080/) · [Evidenze 7.3](3d-hero/ARCHITECTURAL_LOADER_V73.md)

## Rainaldi 7.2 · Revisione su dispositivi

Ripetere su Safari/iOS, Android fisico, trackpad e rete cellulare il primo scroll a cache fredda fino alle logge. Confrontare progressione del marchio, leggibilità della prima posa, inversione e intervalli anomali vicino al primo disegno. Nell’Explorer avviare il modello dopo il poster e verificare il ritorno alla Home. [Home Docker](http://127.0.0.1:3080/) · [Misure ed evidenze](3d-hero/ARCHITECTURAL_LOADER_V72.md)

## Rainaldi 7.1 · Revisione su dispositivi

Aprire la Home su Safari/iOS, un telefono Android fisico e un portatile con trackpad. Ricaricare da cache fredda, iniziare a scorrere appena compare la testata, fermarsi al prospetto, ruotare lo schermo e tornare al lotto. Confrontare con il video Chrome e registrare il massimo intervallo percepito prima del primo frame. Ripetere su rete cellulare. [Home Docker](http://127.0.0.1:3080/) · [Prove 7.1](3d-hero/SCROLL_SYNCHRONIZATION_AUDIT.md)

## LoboStudio 7.0 · Revisione locale

Collaudare la 7.0 da Safari/iOS, telefono fisico, rete mobile e trackpad. Registrare risultato e ambiente per ogni passo e far verificare allo studio contenuti, diritti, recapiti e documenti legali prima di ogni rilascio. Il dominio e l’origine canonica verranno impostati durante la fase di pubblicazione autorizzata. [Checklist e rollback](quality/RELEASE_CHECKLIST.md) · [SEO tecnico](quality/SEO_READINESS_V7.md)

## Explorer · prima visita a un piano

1. Far verificare allo studio modello esterno, contesto concettuale e associazione a una scheda del catalogo. Confermare lo slug della scheda prima di attivare il link da quel progetto.
2. Ottenere le tavole quotate e confrontarle con le piante ricavate dal modello, ora visibili nella preview. [Piano Explorer](architecture/ARCHITECTURAL_EXPLORER_PLAN.md)
3. Provare orbita, zoom a due dita e carosello su Safari/iOS e telefono Android fisico. Verificare il fallback su rete mobile e la memoria nelle navigazioni ripetute.

## Rainaldi · prima della preview cliente

1. Rivedere con lo studio l’apertura, il quartiere concettuale, la leggibilità della costruzione e il teaser della 6.1. Confrontarli con la 6.0 approvata. Per il primo piano esplorabile chiedere una tavola quotata, i perimetri e gli identificativi delle unità. [6.1](http://127.0.0.1:3080/) · [6.0](http://127.0.0.1:3094/) · [Materiali Explorer](architecture/ARCHITECTURAL_EXPLORER_PLAN.md)
2. Collaudare Safari/iOS, un trackpad, un telefono fisico di fascia media e una rete mobile. Confrontare tempi di avvio, fluidità e poster con le misure locali.
3. Verificare l’autorizzazione a distribuire il derivato GLB scaricabile. Dopo approvazione, verificare in un ambiente riservato la separazione dalle copie editoriali, le regole di accesso del modello, la cache, il fallback e il rollback. Per la copia cliente mantenere la hero fotografica fino al collaudo.

## Collaudo e pubblicazione del sito

1. **Collaudo con il destinatario.** Sul link con editor completare l’accesso con il codice email e la password dedicata, aprire **Area riservata** e provare il flusso bozza → anteprima → pubblicazione nella copia isolata. Sul link di sola consultazione, verificare una scheda con foto e il `404` di `/admin` dopo il codice email. Verificare lo stato dei tunnel prima di condividere i link. [Stato](CURRENT_STATE.md) · [Guida](client-preview.md)
2. **Pubblicazione.** Confermare dominio, contenuti, revisione di rilascio e VPS con lo studio. Preparare il job GHCR, il volume persistente e il collaudo isolato seguendo la guida. Al lancio SQLite contiene anche i media. Prima dell’importazione massiva, provare la migrazione dei media a storage oggetti preservando ID e riservatezza delle bozze. [Guida GitHub e VPS](production-publishing.md) · [Stato go-live](go-live-status.md)
3. **Verifica prima del go-live.** Completare i controlli su Firefox, Safari, screen reader e dispositivo touch fisico, quindi aggiornare il registro di pubblicazione.

Al prossimo aggiornamento programmato delle anteprime, usare il Compose che monta `assets/` e verificare di nuovo il logo, le immagini e i due video. Conservare la copia `asset/` finché il mount storico serve a container attivi o al rollback. [Gestione degli asset](asset-workflow.md)

Cloudflare R2 è il candidato per i media e GitHub Container Registry è il candidato per le immagini Docker. Per stimare la capacità, 500 progetti con 20 foto da 300 KB occuperebbero circa 3 GB per un’unica variante WebP, a cui aggiungere video, altre varianti e copie di backup. Per riprodurre un problema scaricare l’immagine identificata dal digest. Quando servono i contenuti correnti, usare una copia coerente e isolata del database e dei media pertinenti.
