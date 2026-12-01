# Rainaldi 7.2 · Caricamento architettonico

## M1 · Causa dello sgranato

Baseline `21af061`, Chrome sulla preview Docker 3080. Con GLB trattenuto al 40%, la superficie visibile era il foglio WebP `desktop-120.webp` al posto del canvas, ancora a opacità zero. Le sue tessere sono da 320 × 182 px e a 1440 × 900 vengono ingrandite a circa 4,5×. Il profilo verticale usa tessere da 176 × 350 px, con un ingrandimento di circa 2,1× in pixel CSS a 375 × 812. La PNG affianca il fotogramma in attesa, il primo frame WebGL e il ritorno alla stessa fase. [Confronto](../../assets/3d-building/processed/home/v72/before/confronto-qualita.jpg) · [Dati e screenshot](../../assets/3d-building/processed/home/v72/before/)

Nei sei campioni, il buffer del primo frame coincide con quello della stessa posa rivisitata. Misurati 1440 × 820 su desktop, 375 × 745 su mobile emulato con DPR del dispositivo 2 e 667 × 253 in landscape. Il profilo usa il budget DPR 1 anche dopo l’avvio. Nel confronto dei pixel ricampionati a 160 × 100, il primo frame e il ritorno hanno differenza media zero in tutti e sei i campioni. Aspettando la scena prima di muoversi si vedeva direttamente WebGL. I dati identificano il ridimensionamento delle tessere provvisorie come causa riprodotta.

## M2 · Marchio e interfaccia

`ArchitecturalLoader` usa il marchio LO/BO già presente nella navbar. La sorgente consegnata è `assets/studio/brand/9008705.jpg`, 62 × 96 px, SHA-256 `2671C0FD2C8DBEC0522014590AC4E8606BF9B672D5AE13503E6CF63400E7198F`. Il tracciato SVG riprende i contorni del raster a soglia, mantenendo proporzioni, orientamento e vuoti delle lettere. L’originale resta nell’archivio. Il componente sovrappone il carbone alla pietra con ritaglio verticale Motion e usa il fondo avorio della tavola. Il percorso SVG è inline e occupa 2.017 caratteri.

Il loader vive nel riquadro di scena, lascia interagire con la pagina e annuncia solo i cambi di fase. Con movimento ridotto l’Explorer, attivato su richiesta, aggiorna il riempimento senza tween. La Home usa l’alternativa statica. Cinque viewport controllati e zero violazioni Axe durante il caricamento emulato. La tavola mostra il componente reale con eventi di fase inviati da una fixture, per rendere osservabili anche le fasi brevi. [Avanzamento del marchio](../../assets/3d-building/processed/home/v72/after/avanzamento-logo.jpg) · [Mobile](../../assets/3d-building/processed/home/v72/after/loader-375-model-downloaded.png) · [Landscape](../../assets/3d-building/processed/home/v72/after/loader-667-model-downloaded.png)
