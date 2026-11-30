# Audit UX/UI LoboStudio 7.0

## Baseline

Preview Docker 3080, revisione `d06f7c5`. L’audit parte dalla versione che riproduce entrambi i video del carosello. Il volume editoriale resta `lobostudio_cms-data`. Chromium ha visitato 75 URL, inclusi 57 dettagli, quattro categorie, due route Explorer, login CMS e un 404 intenzionale. Esaminati gli H1 e le immagini iniziali di tutte le pagine. Campioni visivi dei 19 percorsi principali a 1440 e 375 px. [Inventario HTTP e Axe](../../assets/3d-building/processed/home/v7/before/routes.json) · [Tavola iniziale](../../assets/3d-building/processed/home/v7/audit-before.jpg)

| Priorità | Pagina e componente | Evidenza | Correzione | Rischio da provare |
| --- | --- | --- | --- | --- |
| High | Rainaldi, BuildingViewer | A 1440 × 900 il comando di avvio è sotto il poster e fuori dalla prima finestra. Il percorso passa per uno scroll prima che sia visibile l’azione principale. | Esporre avvio e stato sopra il poster, con i controlli nello stesso punto dopo l’avvio. | Focus e layout al passaggio poster → 3D e su orientamento corto. |
| Medium | Home, collegamento Progetti in evidenza | L’ancora sul contenitore del carosello scorre oltre l’H2 che lo identifica. | Puntare alla testata della sezione, tenendo conto dell’header sticky. | Ancoraggio da Hero e navigazione inversa. |
| Medium | Progetti, collegamento Explorer | Il link Esplora in 3D è appoggiato subito sotto la riga della testata e prima dei filtri, senza allineamento con le azioni dell’archivio. | Affiancarlo al conteggio dei risultati, con ritorno a capo su telefono. | Ricerca, categorie e dettaglio. |
| Medium | Contatti, bozza email | Il comando iniziale «Invia un’email» può far pensare a un invio diretto. La UI costruisce un indirizzo mailto. | Spiegare l’apertura del programma di posta e mantenere costante il nome dell’azione. | Link senza testo, bozza codificata e caso senza JS. |
| Medium | Layout globale, skip link | Su desktop e mobile il tasto Enter porta la sommità di main a y=0 dietro l’header di 80/67 px. Il focus attivo resta sul documento. | Rendere main focalizzabile con l’ancora e riservare il margine sticky. | Focus e ordine della tabulazione in Home e in una pagina interna. |
| Medium | Archivio e categorie, ProjectGrid | Axe rileva H1 → H3 su tutte le cinque pagine del catalogo. | Usare H2 per le schede principali e H3 per i progetti correlati. Conservare lo stile della testata di scheda. | Titoli, selettori hover/focus, card e responsive. |
| Low | Layout globale, nota anteprima | Axe rileva la nota locale fuori dai landmark in tutti i 19 campioni. | Usare una regione complementare con nome. | Altezza e posizione del banner per le varianti Hero. |
| Medium | Metadati, pagine istituzionali e progetti | `og:image` manca nelle route con metadati propri. Dove ereditata, l’immagine punta a localhost:3000 anziché alla preview 3080. | Dichiarare l’immagine condivisa quando l’origine è valida. Tenere distinti base social e canonical. | Metadata con e senza dominio, asset PNG, nessuna indicizzazione della preview. |

## Percorsi esaminati

- **Home e navigazione.** La Hero e il carosello restano il riferimento visivo. Il menu mobile scorre anche a 667 × 320. Il link della categoria testato è raggiungibile da tastiera. La fascia Lorenzo/Contatti e il footer mantengono margini e palette della Visual Identity 2.0.
- **Progetti e categorie.** Griglia 4:3, foto intere, ricerca e ordinamento editoriali leggibili. I dettagli con foto conservano didascalie, crediti e inquadratura. Le schede storiche testuali usano il loro template. I titoli correlati sono figli del relativo H2.
- **Studio, Servizi e Piani urbanistici.** Roadmap, contenuti e fotografie rientrano nella griglia editoriale. L’ancora in Servizi focalizza il titolo scelto e si posiziona a circa 112 px dal bordo superiore. La categoria urbanistica conserva filtri e contenuti anche con movimento ridotto.
- **Explorer.** L’indice identifica Rainaldi. Il manifesto locale espone il solo esterno. Il renderer si avvia su richiesta. Verifica mirata del punto di accesso e, nella fase finale, di orbita, zoom, reset e risorse nel passaggio tra route.
- **Contatti, Clienti, Rassegna e Sisma.** CTA, recapiti, testi, liste e collegamenti interni verificati. Le attestazioni di identità, incarichi e diritti seguono lo stato editoriale dei materiali.
- **Privacy, Note legali, CMS e 404.** Bozze legali riconoscibili, ritorno all’archivio dal 404 e login raggiungibile. L’accesso reale e la pubblicazione di contenuti restano fuori dal collaudo sul volume editoriale.

La scala considera High un ostacolo a un risultato principale, Medium un difetto concreto di orientamento o accessibilità, Low una correzione di semantica o coerenza. I risultati di Axe riguardano le regole eseguite e gli stati osservati. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Confronti finali

Il viewer espone avvio e stato nella prima sequenza di lettura. La testata del carosello è l’arrivo della CTA Home. Il collegamento Explorer è nella riga dei risultati e il contatto esplicita il passaggio al programma di posta. La griglia mantiene proporzioni, fotografie, ordine e interazioni. [Desktop prima/dopo](../../assets/3d-building/processed/home/v7/confronto-1440.jpg) · [Mobile prima/dopo](../../assets/3d-building/processed/home/v7/confronto-375.jpg) · [Pagine desktop](../../assets/3d-building/processed/home/v7/pagine-1440.jpg) · [Pagine mobile](../../assets/3d-building/processed/home/v7/pagine-375.jpg)
