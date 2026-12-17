# Rainaldi · Film del cantiere e letture di progetto

## Obiettivo

La Home può aprire con un film guidato dallo scroll. Il lotto parte dallo scavo, passa ai ferri e ai getti, alla struttura, all'involucro con ponteggi e arriva al palazzo completato nel quartiere, con persone in strada. Il film è una **ricostruzione illustrativa**: la geometria del palazzo viene dal modello dello studio, mentre cantiere, mezzi, persone e quartiere sono proposte di visualizzazione. La didascalia fissa della hero lo dichiara. Prima di un uso pubblico, lo studio deve approvare il risultato e confermare le fasi rappresentate.

Il flusso replica quello usato per Elba (`ElbaVillas/docs/cinematic/VIDOGRID.md`): fotogrammi chiave Blender dal modello dello studio, passaggio fotografico su VidoGrid, clip primo + ultimo fotogramma, montaggio locale e scrub sullo scroll.

## Pipeline

| Passo                    | Strumento                                                   | Ingressi                                    | Uscite (archivio privato, fuori da Git)                      |
| ------------------------ | ----------------------------------------------------------- | ------------------------------------------- | ------------------------------------------------------------ |
| 1. Fotogrammi chiave     | Blender 5.3, EEVEE, `scripts/rainaldi/construction_film.py` | `rainaldi-materials.blend`                  | `construction-film/keys/K0…K5.png`, `keys.json`              |
| 2. Passaggio fotografico | VidoGrid · Nano Banana 2.1, 16:9, 2K                        | render K, foto K0 come riferimento di stile | `construction-film/photo/K0…K5.png`                          |
| 3. Clip di transizione   | VidoGrid · Veo 3.1 Lite, primo + ultimo fotogramma          | coppie di foto consecutive                  | `construction-film/clips/S1…S5.mp4`                          |
| 4. Montaggio             | FFmpeg, `scripts/rainaldi/assemble-film.mjs`                | clip approvate                              | `construction-film/web/costruzione.mp4`, poster, `film.json` |
| 5. Sito                  | `components/rainaldi/construction-film.tsx`                 | `/__rainaldi/film/` montato in sola lettura | Home `?hero=film`                                            |

### Fasi e camera

Una sola orbita di drone, continua, che gira verso il prospetto delle logge mentre il cantiere avanza. L'ultima posa scende a 6 m sulla strada residenziale lato logge.

| Chiave | Fase                     | Gruppi del modello visibili                     | Elementi di cantiere (illustrativi)                                                                | Azimut · distanza · quota |
| ------ | ------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------- |
| K0     | Scavo e fondazioni       | nessuno                                         | fondo scavo, magrone, rete di ferri, ferri di ripresa, casseri di bordo, gru, recinzione, baracche | 208° · 64 m · 42 m        |
| K1     | Ferro e getti            | PT-slab in calcestruzzo                         | getto fresco, ferri di ripresa sul solaio, autobetoniera                                           | 194° · 60 m · 35 m        |
| K2     | Struttura                | PT, P1 e solaio P2 in calcestruzzo              | ponteggio a due livelli, ferri di ripresa su P2                                                    | 179° · 57 m · 28 m        |
| K3     | Involucro e logge        | tutti i livelli con materiali, serramenti PT–P1 | ponteggio a tutta altezza, gru                                                                     | 163° · 57 m · 23 m        |
| K3b    | Il cantiere si ritira    | (solo passaggio fotografico)                    | foto K3 senza ponteggi, gru e baracche, stessa camera                                              | come K3                   |
| K4     | Il palazzo nel quartiere | modello completo con sistemazioni e auto        | nessuno                                                                                            | 144° · 60 m · 19 m        |
| K5     | Strada con persone       | modello completo                                | nessuno                                                                                            | 150° · 50 m · 6 m         |

Il sole illumina il prospetto delle logge da est-sud-est con luce radente. Il quartiere (case a due–tre piani con coppi, viali alberati, due strade) è condiviso da tutte le chiavi. Le case e gli alberi che coprirebbero la linea di vista di una camera vengono esclusi automaticamente. Il calcestruzzo del film rappresenta le fasi in modo generico: la tecnologia costruttiva effettiva va confermata dallo studio.

### Comandi

```powershell
$blender = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.exe'
& $blender --background --factory-startup assets/3d-building/processed/rainaldi-materials.blend --python-exit-code 1 --python scripts/rainaldi/construction_film.py -- --out "$PWD/assets/3d-building/processed/construction-film/keys"
node scripts/rainaldi/assemble-film.mjs
docker compose -f compose.yaml -f docker/rainaldi-home/editorial.yaml up -d --wait --build --no-deps preview
```

Il primo comando richiede circa 15 minuti per sei chiavi su questo PC. `--only K0,K4` rigenera solo alcune chiavi e conserva le altre in `keys.json`. Usa un percorso `--out` assoluto.

### Clip e revisione

Sei clip Veo da 8 s, montate in ordine: S1 K0→K1 (scavo, ferri, getto), S2 K1→K2 (struttura), S3 K2→K3 (involucro, reti, fotovoltaico), S4 K3→K3b (smontaggio del cantiere a camera quasi ferma), S5 K3b→K4 (orbita sul palazzo finito), S6 K4→K5 (discesa in strada con persone).

Il passaggio diretto K3→K4 è stato scartato due volte. Il cambio di punto di vista è troppo ampio: Veo sostituisce il palazzo con un edificio bianco diverso e poi dissolve. Le due prove sono conservate in `construction-film/tmp/S4-rejected-*.mp4`. La chiave intermedia K3b separa i due movimenti: prima cambia il cantiere, poi la camera. Ogni clip va controllata con un foglio di provini (`ffmpeg … fps=1,tile=4x2`) prima del montaggio. Va scartata se l'architettura cambia, anche per pochi fotogrammi.

Il foglio crediti VidoGrid è in `construction-film/vidogrid/`; gli UUID delle generazioni sono nel registro della sessione e nelle note di stato.

## Sito

- **Home.** `http://127.0.0.1:3080/?hero=film` apre il film. `LOBO_RAINALDI_HERO=film` lo rende predefinito sulla preview. La sezione sticky dura circa sei altezze di schermo. Lo scroll seleziona il fotogramma con una leggera inerzia, sia in avanti che all'indietro. Le sei didascalie seguono la stessa coordinata. Con movimento ridotto, o se il video non si carica, la hero mostra il fotogramma finale e l'elenco delle fasi. La didascalia «ricostruzione illustrativa» resta sempre visibile.
- **Explorer.** Il viewer offre **Realistico** e **Progetto** (modello bianco con gli spigoli dei volumi, contesto nascosto) e **Piani esplosi** (i cinque livelli e la copertura si separano di 3,4 m e la camera arretra). `/esplora/rainaldi?vista=progetto` apre direttamente la vista di progetto. Revisione del protocollo `orbit-3`.
- **Archivio.** `/progetti` mostra la fascia «Progetti in 3D» con le due letture e il film. Il filtro per categoria e la ricerca la nascondono.

## Aggiungere un progetto 3D

1. Esporta dal modello dello studio un GLB web con i gruppi di livello chiamati come Rainaldi (`PT-slab`, `P1-envelope`, …, `roof`). Senza questi nomi il progetto offre solo la vista realistica.
2. Crea poster e frame, aggiungi una voce in `components/explorer/manifest.ts` con `readings` e, se esiste, il film.
3. Collega `portfolioSlug` solo dopo la conferma della scheda.
4. Per un film, ripeti la pipeline con le chiavi del nuovo modello.

## Collaudo e stato

Vedi [Stato corrente](../CURRENT_STATE.md).
