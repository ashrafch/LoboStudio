# Rainaldi · Piani esplorabili

## Cosa si vede

- **Explorer** (`/esplora/rainaldi`). Il piano sotto il mouse si illumina. Un clic taglia il palazzo a quella quota e porta la camera sopra la pianta. Da lì si sceglie un alloggio, poi un ambiente a cui affacciarsi ad altezza d’occhio. «Visita l’alloggio» percorre le stanze una dopo l’altra.
- **Home**. A film finito la facciata resta ferma e i piani si illuminano una volta, dal basso. Passando sopra si evidenzia il piano, un clic ne apre la pianta. Gli alloggi e «Esplora in 3D» portano all’Explorer già aperto su quel punto. Qui non si carica WebGL.
- **Teaser Home**. Un video muto di 16 s, registrato dall’Explorer, mostra il percorso palazzo, pianta, alloggio, soggiorno. Ha il comando di pausa e resta fermo con movimento ridotto.

## Cosa è reale e cosa è illustrativo

Murature, porte, finestre, scale e superfici sono misurate su sezioni orizzontali del modello dello studio (`rainaldi-materials.blend`, livelli `PT`, `P1`–`P4`). Primo e secondo piano hanno la stessa pianta. **Da confermare con lo studio**: scala assoluta, superfici, uso di ogni ambiente e lettere degli alloggi (A–D sono assegnate da noi). **Illustrativi**: arredi, finiture interne, quadri, tende, luce. Le pagine lo dichiarano accanto alla pianta.

Nel modello alcuni ambienti non hanno una porta (secondo bagno dell’alloggio B al primo e secondo piano, zona notte dell’alloggio B al quarto). La visita vi entra dall’alto oppure li indica senza accesso. Va chiesto allo studio se le porte mancano solo nel modello.

## Pipeline

Sorgenti e risultati restano in `assets/3d-building/processed/floors/`, esclusa da Git. Eseguire da `assets/3d-building/processed`, un livello alla volta (`P1`, `P3`, `P4`, `PT`):

```powershell
blender -b rainaldi-materials.blend --python ../../../scripts/rainaldi/floors.py -- P1 --bake 64 --size 3072
blender -b floors/P1.blend --python ../../../scripts/rainaldi/floor-plans.py -- P1
```

Poi, dalla radice del repository:

```powershell
node demos/rainaldi/home/prepare-floors.mjs
npm --prefix demos/rainaldi run build
node scripts/rainaldi/capture-explorer.mjs
```

1. `floors.py` estrae il piano, aggiunge gli arredi procedurali e calcola in Cycles la luce su una seconda serie di coordinate.
2. `floor-plans.py` rende la pianta per la Home. L’estensione dell’inquadratura è la stessa di `facade-floors.tsx`: se cambia, vanno aggiornate insieme.
3. `prepare-floors.mjs` riduce il rumore della luce, comprime geometria e immagini e scrive in `floors/web`, montata in sola lettura su `/__rainaldi/floors`.
4. `capture-explorer.mjs` registra poster e teaser dalla preview 3080, un fotogramma alla volta.

## Codice

| File                                                         | Ruolo                                                                                       |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| `components/explorer/floors.ts`                              | Piani, alloggi, ambienti, percorsi e superfici. Unica fonte per pagina e modello.           |
| `components/explorer/floor-panel.tsx`, `building-viewer.tsx` | Comandi HTML equivalenti al mouse, stato, indirizzo condivisibile (`?piano=P2&alloggio=B`). |
| `demos/rainaldi/home/cutaway.ts`                             | Taglio, evidenza del piano e dissolvenza del contesto, applicati ai materiali esistenti.    |
| `demos/rainaldi/home/floor-tour.ts`                          | Selezione, voli di camera, visita delle stanze.                                             |
| `demos/rainaldi/home/floor-model.ts`                         | Caricamento su richiesta dei piani con luce precalcolata.                                   |
| `components/rainaldi/facade-floors.tsx`                      | Piani sulla facciata della Home. I contorni sono tracciati a mano su `facade.webp`.         |

Il modello esterno non cambia. Un piano si scarica al primo passaggio del mouse o alla scelta. Se manca, la vista torna al palazzo con un avviso.

## Accessibilità

Ogni scelta del modello esiste come pulsante o link nella pagina. Il focus passa al titolo del nuovo livello, Esc risale di un livello, lo stato è annunciato. Con movimento ridotto i voli diventano passaggi diretti e il teaser parte solo su richiesta.
