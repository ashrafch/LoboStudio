# Rainaldi 7.2 · Caricamento architettonico

## M1 · Causa dello sgranato

Baseline `21af061`, Chrome sulla preview Docker 3080. Con GLB trattenuto al 40%, la superficie visibile era il foglio WebP `desktop-120.webp` al posto del canvas, ancora a opacità zero. Le sue tessere sono da 320 × 182 px e a 1440 × 900 vengono ingrandite a circa 4,5×. Il profilo verticale usa tessere da 176 × 350 px, con un ingrandimento di circa 2,1× in pixel CSS a 375 × 812. La PNG affianca il fotogramma in attesa, il primo frame WebGL e il ritorno alla stessa fase. [Confronto](../../assets/3d-building/processed/home/v72/before/confronto-qualita.jpg) · [Dati e screenshot](../../assets/3d-building/processed/home/v72/before/)

Nei sei campioni, il buffer del primo frame coincide con quello della stessa posa rivisitata. Misurati 1440 × 820 su desktop, 375 × 745 su mobile emulato con DPR del dispositivo 2 e 667 × 253 in landscape. Il profilo usa il budget DPR 1 anche dopo l’avvio. Nel confronto dei pixel ricampionati a 160 × 100, il primo frame e il ritorno hanno differenza media zero in tutti e sei i campioni. Aspettando la scena prima di muoversi si vedeva direttamente WebGL. I dati identificano il ridimensionamento delle tessere provvisorie come causa riprodotta.

## M2 · Marchio e interfaccia

`ArchitecturalLoader` usa il marchio LO/BO già presente nella navbar. La sorgente consegnata è `assets/studio/brand/9008705.jpg`, 62 × 96 px, SHA-256 `2671C0FD2C8DBEC0522014590AC4E8606BF9B672D5AE13503E6CF63400E7198F`. Il tracciato SVG riprende i contorni del raster a soglia, mantenendo proporzioni, orientamento e vuoti delle lettere. L’originale resta nell’archivio. Il componente sovrappone il carbone alla pietra con ritaglio verticale Motion e usa il fondo avorio della tavola. Il percorso SVG è inline e occupa 2.017 caratteri.

Il loader vive nel riquadro di scena, lascia interagire con la pagina e annuncia solo i cambi di fase. Con movimento ridotto l’Explorer, attivato su richiesta, aggiorna il riempimento senza tween. La Home usa l’alternativa statica. Cinque viewport controllati e zero violazioni Axe durante il caricamento emulato. La tavola mostra il componente reale con eventi di fase inviati da una fixture, per rendere osservabili anche le fasi brevi. [Avanzamento del marchio](../../assets/3d-building/processed/home/v72/after/avanzamento-logo.jpg) · [Mobile](../../assets/3d-building/processed/home/v72/after/loader-375-model-downloaded.png) · [Landscape](../../assets/3d-building/processed/home/v72/after/loader-667-model-downloaded.png)

## M3 · Segnali e qualità del primo frame

Home ed Explorer condividono `useRendererLoading`, `ArchitecturalLoader` e gli eventi del frame. Il controller verifica origine, iframe attuale, modalità e revisione. Accetta gli eventi in ordine di fase e ignora quelli già superati. Il modello si carica una sola volta per istanza. La Home usa lo scroll nativo come sorgente e rilegge l’ultima posizione subito prima di disegnare. Il viewer orbitale parte ancora su richiesta.

| Fase osservata                                                       | Riempimento interno | Indicazione                 |
| -------------------------------------------------------------------- | ------------------: | --------------------------- |
| Avvio e handshake `listening`                                        |             0 → 12% | Caricamento del modello     |
| Risposta del GLB conclusa, se osservabile in Resource Timing         |                 47% | Preparazione della scena    |
| Asset e texture consegnati dal loader glTF dopo la decodifica        |                 68% | Preparazione della scena    |
| Oggetti e materiali della scena montati                              |                 79% | Rendering dell’architettura |
| Primo draw inviato a WebGL                                           |                 90% | Rendering dell’architettura |
| Comandi GPU verificati con una fence WebGL2                          |                 96% | Rendering dell’architettura |
| Nuovo draw alla posizione corrente e buffer coerente con il viewport |                100% | Esperienza pronta           |

I pesi rappresentano le tappe della pipeline. Il visitatore vede il marchio e le denominazioni delle fasi, senza una percentuale numerica. Nelle fasi prive di un evento disponibile il riempimento conserva l’ultimo stato. La dissolvenza dura al massimo 220 ms a movimento normale e parte quando il canvas può già apparire. La tela usa DPR 1 anche prima dell’handover, con verifica delle dimensioni CSS e del buffer. La sequenza WebP a bassa risoluzione è stata rimossa dal percorso di avvio. Il poster completo è disponibile per gli stati statici e viene smontato insieme alla presentazione del canvas.

Un iframe silenzioso passa al fallback dopo 25 s. Dopo l’handshake si attendono fino a 60 s dal più recente avanzamento. Errore del modello, WebGL indisponibile o perdita del contesto anticipano il fallback. Il pulsante di nuovo tentativo monta un iframe nuovo. Event listener e watchdog vengono rimossi quando si lascia la pagina o si smonta il frame.
