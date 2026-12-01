# Rainaldi 7.2 · Caricamento architettonico

## M1 · Causa dello sgranato

Baseline `21af061`, Chrome sulla preview Docker 3080. Con GLB trattenuto al 40%, la superficie visibile era il foglio WebP `desktop-120.webp` al posto del canvas, ancora a opacità zero. Le sue tessere sono da 320 × 182 px e a 1440 × 900 vengono ingrandite a circa 4,5×. Il profilo verticale usa tessere da 176 × 350 px, con un ingrandimento di circa 2,1× in pixel CSS a 375 × 812. La PNG affianca il fotogramma in attesa, il primo frame WebGL e il ritorno alla stessa fase. [Confronto](../../assets/3d-building/processed/home/v72/before/confronto-qualita.jpg) · [Dati e screenshot](../../assets/3d-building/processed/home/v72/before/)

Nei sei campioni, il buffer del primo frame coincide con quello della stessa posa rivisitata. Misurati 1440 × 820 su desktop, 375 × 745 su mobile emulato con DPR del dispositivo 2 e 667 × 253 in landscape. Il profilo usa il budget DPR 1 anche dopo l’avvio. Nel confronto dei pixel ricampionati a 160 × 100, il primo frame e il ritorno hanno differenza media zero in tutti e sei i campioni. Aspettando la scena prima di muoversi si vedeva direttamente WebGL. I dati identificano il ridimensionamento delle tessere provvisorie come causa riprodotta.

