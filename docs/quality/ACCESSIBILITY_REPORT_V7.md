# Accessibilità LoboStudio 7.0

## Riscontri e correzioni

Il controllo automatico usa Axe 4.14 con tag WCAG 2.0/2.1 A e AA, WCAG 2.2 AA e best practice. All’inizio la nota di anteprima è fuori dai landmark in 19 campioni e l’archivio salta da H1 a H3 in cinque pagine. Il layout ora espone la nota in un landmark complementare. Le griglie usano H2 in archivio e H3 sotto «Progetti correlati». Il menu segnala la sezione e la categoria corrente.

Con Tab → Enter sullo skip link il focus arriva a `main#contenuto`. A 1440, 375 e 667 px il contenuto atterra rispettivamente a 80, 67 e 67 px, appena sotto l’header. Prima del fix il focus rimaneva sul documento e il contenuto finiva a y=0.

## Verifiche manuali e automatiche

- In Chrome da tastiera sono passati hover/toggle delle categorie, Escape e ripristino del focus, ricerca mobile, link di salto e navigazione interna di Servizi. L’ancora di Servizi focalizza il titolo richiesto. La galleria aperta con tastiera o click restituisce il focus al controllo di apertura.
- A 667 × 320 Axe riporta zero violazioni per Home, Progetti, Piani urbanistici, Contatti, viewer con poster, menu aperto e galleria aperta. Restano segnalazioni da esaminare manualmente per il contrasto di testi sovrapposti a immagini, canvas o sfondi compositi. [Risultati Axe](../../assets/3d-building/processed/home/v7/axe-widgets.json)
- Il controllo Pausa/Riprendi precede le slide. Movimento ridotto lascia i comandi manuali e la Hero statica. I contenuti dell’animazione Rainaldi sono disponibili anche nella scheda testuale. Il viewer offre un poster con descrizione, stato di caricamento, riprova e comandi HTML equivalenti a orbita, zoom e reset.
- Contatti ha un’etichetta associata alla bozza e un’azione che dichiara l’apertura del programma di posta. La verifica controlla il link senza aprire il client.
- Firefox, Safari/iOS, lettura con screen reader, zoom del testo, contrasto su tutte le fasi della Hero e verifica editoriale di alternative ai video richiedono ancora un collaudo dedicato. [Procedura dispositivi reali](RELEASE_CHECKLIST.md)

La verifica finale a 1440 × 900 sui 19 campioni non ha riportato violazioni. Il controllo di overflow è passato anche a 1920 × 1080, 768 × 1024, 375 × 812 e 667 × 320. Entrambi gli MP4 hanno una traccia audio. La valutazione del contenuto di quella traccia e delle alternative testuali è aperta. [Axe finale](../../assets/3d-building/processed/home/v7/after/routes.json) · [Tracce audio](../../assets/3d-building/processed/home/v7/video-tracks.json)

I risultati riguardano il browser, gli stati e le regole eseguite. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
