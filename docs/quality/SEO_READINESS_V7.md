# SEO tecnico LoboStudio 7.0

## Preview e metadati

L’inventario locale mostra un H1 per pagina e risposte 200 sulle route attive. Le schede e le categorie hanno titoli e descrizioni propri. Il 404 di prova presenta un H1 esplicito e il ritorno al portfolio. La preview e il pannello CMS espongono `noindex`. `robots.txt` disabilita la scansione e `sitemap.xml` è vuota. [Inventario](../../assets/3d-building/processed/home/v7/after/routes.json) · [Risposte](../../assets/3d-building/processed/home/v7/after/resources.json)

Prima della 7.0 diversi metadati di pagina non includevano l’immagine Open Graph. Le route che la ereditavano la riferivano a `localhost:3000`. Home, route editoriali con metadati propri, schede ed Explorer ora condividono titolo e descrizione per HTML, Open Graph e scheda social. Il PNG 1200 × 630 con testo alternativo mantiene l’URL precedente come asset statico. Il riferimento compare quando esiste un’origine valida. Nella preview 3080 l’origine viene dalla configurazione loopback. Il test Playwright recupera il PNG e verifica Home, Progetti, Studio e Rainaldi, `summary_large_image`, noindex e assenza di canonical. [Immagine social locale](http://127.0.0.1:3080/opengraph-image)

## Passaggio futuro al dominio

- La build pubblica richiede un `SITE_URL` HTTPS alla root del dominio confermato. Su una build senza origine, i metadati social omettono il riferimento all’immagine e il canonical rimane assente.
- L’abilitazione documentata `LOBO_INDEXING=1` funziona solo in produzione e fuori dagli ambienti marcati preview. Quando sarà autorizzata, controllare canonical assolute, URL social e sitemap sull’host effettivo. La sitemap usa i progetti effettivamente pubblici. Privacy e note legali restano bozze noindex.
- Verificare il comportamento dei crawler sull’ambiente definitivo. La sovrapposizione di robots e noindex su una preview è una difesa di configurazione. L’accesso alla preview resta un controllo dell’hosting. Google deve poter ricevere noindex per applicarlo a un URL raggiungibile. [Google Search Central](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
- Completare il mapping Weebly prima di introdurre redirect. I dati strutturati richiedono denominazione, recapiti e altri attributi verificati dallo studio. [Registro redirect](../redirects.csv) · [Configurazione metadata Next.js](https://nextjs.org/docs/app/api-reference/functions/generate-metadata#metadatabase)
