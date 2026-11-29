# Identità visiva · Tavole Rainaldi

La testata prende la larghezza di una tavola di progetto. Il modello al centro e le fotografie dell’archivio portano l’informazione visiva. Le didascalie identificano la vista, le righe sottili collegano sezioni e metadati.

| Token | Valore | Uso |
|---|---|---|
| paper | #f6f3ea | Carta avorio e testo inverso |
| stone | #e6e1d6 | Tavole secondarie e passe-partout |
| ink | #252622 | Testi e filetti forti |
| dark | #242723 | Fondo tecnico |
| slate | #334b59 | Prospetti e chiusura |
| accent | #82462d | Rame per indici, link e focus su chiaro |
| muted / line | #535650 / #c8c5ba | Metadati e separatori |

Manrope compone il display, DM Sans i testi e i comandi. Georgia in corsivo identifica dettagli e passaggi di scala. Usare le famiglie locali e dimensioni fluide. Comporre i testi lunghi entro 60–70 caratteri per riga. La fotografia mantiene l’inquadratura consegnata.

La testata si estende al margine della tavola. Su desktop l’immagine può occupare due terzi e il testo la colonna restante. Su telefono la lettura procede da titolo a immagine e didascalia. Alternare campi aperti e tavole incorniciate. Riservare le numerazioni a sequenze con un ordine reale.

Lo scroll nativo governa camera e montaggio. Transizioni di testo brevi con decelerazione, comandi sempre raggiungibili, nessuna attesa prima di poter navigare. Con movimento ridotto utilizzare la tavola statica e rendere il contenuto dei capitoli disponibile alla lettura. Per nuovi progetti riusare token, componenti, slug e metadati del CMS.

## Specifiche per le pagine

- La cornice cresce fino a 1440 px. Il margine laterale segue `clamp(20px, 4.5vw, 76px)`. Il ritmo tra gruppi principali usa `--section-space`, da 3 a 8 rem.
- La testata interna va da 3,1 a 9 rem con interlinea 0,96. Sopra 900 px titolo e introduzione occupano colonne in rapporto 1,6 a 1. I titoli dei progetti usano il serif e le schede tecniche il sans.
- Portfolio e progetti correlati usano moduli allineati in formato 4:3. Tre colonne da 1101 px, due da 681 px e una sui telefoni. Le fotografie mantengono l’inquadratura nel passe-partout. I filtri mostrano categoria e quantità. I titoli si sottolineano al passaggio e al focus.
- Sulla Home il profilo condivide i margini e il fondo avorio con i contenuti. Il richiamo ai contatti ha fondo pietra a tutta larghezza. Il carbone distingue il colophon.
- La navigazione poggia su carta opaca. La pagina attiva è sottolineata e la voce Contatti ha fondo inchiostro. Sotto 801 px il menu si apre sotto il marchio e presenta le destinazioni su righe ampie. Nel footer il nome dello studio precede accessi e crediti.
- Le tavole dei servizi accostano numero, descrizione e fotografia. La roadmap dispone tre righe con numero corsivo, nome della fase e testo. Le didascalie possono andare a capo.
- Per i cambi di titolo e fondo usare `--duration-editorial` di 260 ms con `--ease-editorial`. Lo scroll imposta direttamente la posa. Nei pannelli scuri il focus riprende il testo inverso.
- I componenti condivisi leggono i token in `app/globals.css`. `app/editorial.css` definisce la cornice, i moduli di pagina e le regole di archivio. Le dipendenze specifiche del canvas e della roadmap restano nei rispettivi CSS Modules.
- Nella Hero il canvas occupa tutta la finestra sotto la navbar. I titoli cambiano allineamento con dissolvenze sullo scroll e il fondo passa gradualmente dall’avorio alla pietra. Verificare la distanza fra testi e geometria e misurare il CLS dopo modifiche alla composizione. [Regia](../3d-hero/HERO_6_ART_DIRECTION.md#recupero-cinematografico)
