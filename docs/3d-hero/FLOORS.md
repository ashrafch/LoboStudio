# Rainaldi · Piani esplorabili

## Cosa si vede

- **Explorer** (`/esplora/rainaldi`). Il piano sotto il mouse si illumina. Un clic solleva e dissolve tutto ciò che sta sopra quel piano, che è già arredato sotto: nessun muro copre la pianta mentre si apre. Da lì si sceglie un alloggio, poi un ambiente. La camera vi scende in verticale, senza attraversare muri, e ad altezza d’occhio la stanza prende la vista a 360° calcolata in Blender. «Visita l’alloggio» percorre le stanze una dopo l’altra.
- **Home**. A film finito la facciata resta ferma e i piani si illuminano una volta, dal basso. Passando sopra si evidenzia il piano, un clic ne apre la pianta. Gli alloggi e «Esplora in 3D» portano all’Explorer già aperto su quel punto. Qui non si carica WebGL.
- **Teaser Home**. Un video muto di 16 s, registrato dall’Explorer, mostra il percorso palazzo, pianta, alloggio, soggiorno. Ha il comando di pausa e resta fermo con movimento ridotto.

## Cosa è reale e cosa è illustrativo

Murature, porte, finestre, scale e superfici sono misurate su sezioni orizzontali del modello dello studio (`rainaldi-materials.blend`, livelli `PT`, `P1`–`P4`). Primo e secondo piano hanno la stessa pianta. **Da confermare con lo studio**: scala assoluta, superfici, uso di ogni ambiente e lettere degli alloggi (A–D sono assegnate da noi). **Illustrativi**: arredi, finiture interne, quadri, tende, luce, giardino e l’intero quartiere attorno al lotto. Le pagine lo dichiarano accanto alla pianta.

Nel modello alcuni ambienti non hanno una porta (secondo bagno dell’alloggio B al primo e secondo piano, zona notte dell’alloggio B al quarto). La visita vi entra dall’alto oppure li indica senza accesso. Va chiesto allo studio se le porte mancano solo nel modello.

## Pipeline

Sorgenti e risultati restano in `assets/3d-building/processed/floors/`, esclusa da Git. Eseguire da `assets/3d-building/processed`, un livello alla volta (`P1`, `P3`, `P4`; `PT` solo al primo passo):

```powershell
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/floors.py -- P1 --bake 64 --size 3072
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/neighbourhood.py -- --bake 32
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/neighbourhood.py -- --scene
node ../../../demos/rainaldi/home/list-rooms.mjs
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/floors.py -- P1 --rich
blender -b floors/P1-rich.blend --python ../../../scripts/rainaldi/room-panos.py -- P1
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/floors.py -- P1 --rich --every-unit
blender -b floors/P1-plan.blend --python ../../../scripts/rainaldi/floor-plans.py -- P1
```

Poi, dalla radice del repository:

```powershell
node demos/rainaldi/home/prepare-floors.mjs
node demos/rainaldi/home/prepare-rooms.mjs
npm --prefix demos/rainaldi run build
node scripts/rainaldi/capture-explorer.mjs
```

1. `floors.py` estrae il piano, aggiunge gli arredi procedurali e calcola in Cycles la luce su una seconda serie di coordinate. Con `--rich` usa gli arredi e i materiali di dettaglio di `rich_rooms.py`, destinati solo ai render.
2. `neighbourhood.py` costruisce case, giardini, strade, auto e alberi concettuali attorno al lotto e ne calcola la luce. `--preview` ne rende una vista di controllo.
3. `room-panos.py` rende ogni stanza a 360° dal punto in cui si ferma la visita. Gli alloggi C e D del piano tipo usano le viste di B e A, specchiate.
4. `floor-plans.py` rende la pianta per la Home. L’estensione dell’inquadratura è la stessa di `facade-floors.tsx`: se cambia, vanno aggiornate insieme.
5. `prepare-floors.mjs` e `prepare-rooms.mjs` riducono il rumore, comprimono e scrivono in `floors/web`, montata in sola lettura su `/__rainaldi/floors`.
6. `capture-explorer.mjs` registra poster e teaser dalla preview 3080, un fotogramma alla volta.

## Codice

| File                                                         | Ruolo                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `components/explorer/floors.ts`                              | Piani, alloggi, ambienti, percorsi e superfici. Unica fonte per pagina e modello.           |
| `components/explorer/floor-panel.tsx`, `building-viewer.tsx` | Comandi HTML equivalenti al mouse, stato, indirizzo condivisibile (`?piano=P2&alloggio=B`). |
| `demos/rainaldi/home/cutaway.ts`                             | Taglio, evidenza del piano e dissolvenza del contesto, applicati ai materiali esistenti.    |
| `demos/rainaldi/home/floor-tour.ts`                          | Selezione, voli di camera, visita delle stanze.                                             |
| `demos/rainaldi/home/storey-stack.ts`                        | Apertura e chiusura di un piano: la parte sopra si solleva e si dissolve.                   |
| `demos/rainaldi/home/warm-up.ts`                             | Prepara materiali e texture prima che la camera si muova.                                   |
| `demos/rainaldi/home/room-views.ts`                          | Viste a 360° delle stanze, proiettate sul modello.                                          |
| `demos/rainaldi/home/baked.ts`, `floor-model.ts`             | Caricamento su richiesta dei modelli con luce precalcolata.                                 |
| `demos/rainaldi/home/Neighbourhood.tsx`                      | Quartiere, chiome degli alberi e cielo della vista a orbita.                                |
| `components/rainaldi/facade-floors.tsx`                      | Piani sulla facciata della Home. I contorni sono tracciati a mano su `facade.webp`.         |

Il modello esterno non cambia. Un piano si scarica al primo passaggio del mouse o alla scelta. Se manca, la vista torna al palazzo con un avviso. Se manca la vista a 360° di una stanza, resta la luce precalcolata del modello.

## Accessibilità

Ogni scelta del modello esiste come pulsante o link nella pagina. Il focus passa al titolo del nuovo livello, Esc risale di un livello, lo stato è annunciato. Con movimento ridotto i voli diventano passaggi diretti e il teaser parte solo su richiesta.
