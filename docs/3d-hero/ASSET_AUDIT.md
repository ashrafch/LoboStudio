# Rainaldi · Audit del derivato 3D

Verifica del 27 novembre 2026. Il modello servito dalla demo ha lo stesso SHA-256 del GLB web verificato su disco: `601086fc87d7f0fa637f7e845fa991884ea3ca83cdc4f53ead6de30c0e843f07`. Gli originali, le prove visive e i report macchina sono nell’archivio privato.

## Geometria e scala

Blender 5.3 ha importato 22.281 oggetti, 16.385 mesh e 2.836.058 vertici. Tutte le mesh hanno UV e normali personalizzate. Il FBX contiene 4.605.202 triangoli, compresi 3.604 con indici di vertice ripetuti e 15 facce duplicate fra le restanti. La differenza corrisponde ai 3.619 triangoli in meno nel riferimento Blender. Due geometrie condividono esattamente coordinate e indici con un’altra. La ripetizione visiva degli elementi di copertura è molto più frequente della duplicazione binaria.

Il FBX dichiara Y verticale e fattore di unità 0,1. La scena Blender è metrica, Z verticale, con ingombro complessivo di circa 36,01 × 32,94 × 17,20 m e centro a (−3,69; 1,70; 7,90) m. Il GLB restituisce Y verticale. Tra selezione e variante compressa gli estremi dell’ingombro differiscono meno di 1 mm. Una quota nota dello studio permetterà di confermare la scala assoluta.

| Derivato | MB decimali | Mesh | Triangoli | Materiali | Immagini | Errori / avvisi glTF |
|---|---:|---:|---:|---:|---:|---:|
| Riferimento completo | 182,61 | 16.385 | 4.601.583 | 63 | 29 | 0 / 254 |
| Selezione architettonica | 43,17 | 3.809 | 828.081 | 25 | 16 | 0 / 247 |
| Web | 4,87 | 23 | 828.081 | 23 | 16 | 0 / 4 |

La selezione conserva fabbricato, facciate, aperture, balconi, pavimentazioni e pannelli fotovoltaici. Omette veicoli, supporti immagine degli alberi e componenti con diagonale inferiore a 24 cm **solo negli assiemi fotovoltaici**. Il riferimento integrale mantiene questi elementi. La variante web raggruppa le primitive per materiale, comprime con Meshopt e usa WebP fino a 1.536 px. La geometria selezionata conserva lo stesso numero di triangoli. Il GLB web passa il validatore Khronos anche dopo la decodifica Meshopt. Restano quattro avvisi sulle tangenti generate dal renderer per le normal map.

## Materiali e riscontro visivo

L’inventario FBX associa tutte le 29 immagini ai rispettivi materiali e canali. Blender ne ha importate direttamente 26. Tre mappe di displacement della vegetazione sono state recuperate dalle immagini incorporate. La lavorazione le ha convertite in normal map, insieme al bump del legno. Le 16 immagini necessarie al derivato web sono incorporate nel GLB.

Il confronto fra i due GLB web conservati conferma il passaggio a opaco di cinque intonaci, legno, calcestruzzo e pietra. Le rispettive texture diffuse hanno alpha 255 su tutta l’immagine. Il vetro grigio è l’unico materiale finale in modalità BLEND, con alpha 0,5 dal fattore di trasparenza FBX. Nelle viste insieme, facciata, laterale e dettaglio, pareti e parapetti coprono gli elementi retrostanti. Il poster proviene dal canvas del modello. Il video ricevuto documenta un esempio di regia su un altro progetto. La corrispondenza di tinte e finiture a un rendering approvato di Rainaldi resta da confermare con lo studio.

## Prestazioni misurate

Chrome su Windows, GPU AMD Radeon via ANGLE/D3D11, viewport 1280 × 800, DPR 1, rete locale. Un campione per variante dalla serie comparativa conservata in `processed/*-browser.json`. Il tempo al modello parte dall’inizializzazione del viewer. La mediana orbitale comprende l’invio dell’input da Playwright, l’attesa del frame e la sincronizzazione GPU. L’heap è memoria JavaScript, la VRAM totale non è stata misurata.

| Variante | Download GLB | Modello visibile | Draw call con ombre | Heap JS | Interazione orbitale mediana |
|---|---:|---:|---:|---:|---:|
| Riferimento | 725 ms | 9,43 s | 33.848 | 683 MiB | 333 ms |
| Selezione | 138 ms | 1,72 s | 7.787 | 132 MiB | 67 ms |
| Web | 105 ms | 1,03 s | 47 | 36 MiB | 33 ms |

Al nuovo collaudo del 27 novembre il viewer corretto ha mostrato il modello in 1,24 s con 47 draw call sulla stessa GPU.

Per la futura regia, 4,87 MB, 47 draw call e 33 ms nella prova orbitale sono i riferimenti desktop da confrontare a parità di condizioni. La scena statica usa rendering su richiesta. Lo scroll continuo e una rete mobile richiedono misure proprie. Il poster WebP pesa 49.292 byte. Il budget mobile resta da fissare su un telefono reale.
