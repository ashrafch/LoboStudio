# Film del metodo (Studio)

## Obiettivo

In Studio, la sezione «Dal rilievo alla realizzazione» mostra un breve film guidato dallo scroll, dall'idea al palazzo abitato. Si vedono lo schizzo a matita, il modello 3D al computer, il cantiere e il palazzo finito con il giardino e le persone. È più compatto della hero: un riquadro 16:9 accanto alle tre fasi, per circa due altezze di schermo di scroll. È una **ricostruzione illustrativa** e la didascalia lo dichiara sempre. Il palazzo è il modello Rainaldi già usato nella hero. Studio, persone e cantiere sono generati.

## Sequenza

| Clip | Da → a              | Contenuto                                                                                           |
| ---- | ------------------- | --------------------------------------------------------------------------------------------------- |
| M1   | schizzo → schermo   | La matita chiude il disegno, la camera sale dal foglio al monitor con il modello 3D                 |
| M2   | schermo → cantiere  | La camera entra nello schermo e il modello diventa il cantiere, alla stessa inquadratura della hero |
| M3   | cantiere → facciata | Time-lapse a camera ferma: tamponamenti, intonaco, serramenti, smontaggio di ponteggi e gru         |
| M4   | facciata → finito   | Sistemazione esterna a camera ferma: prato, alberi, vialetto, auto e passanti                       |

M3 è stata generata due volte. La prima, dal cantiere direttamente al finito, trasformava il palazzo in un parallelepipedo a metà clip ed è stata scartata. Il fotogramma intermedio `M3b` (palazzo finito, cantiere ancora aperto) separa i due cambiamenti: valgono le regole di continuità della [hero](CONSTRUCTION_FILM.md#clip-e-revisione).

Durata montata: 30,5 s, raccordi sfumati di 0,5 s. Lo score di scena massimo è 0,077, durante il movimento di camera di M1. Spesa VidoGrid: 52 crediti (4 immagini da 3 e 5 clip da 8; una clip rifiutata dal filtro del fornitore non è stata addebitata). Registro: `assets/3d-building/processed/method-film/vidogrid/generations.json`.

## Comandi

```powershell
node scripts/studio/assemble-method.mjs
```

Legge `method-film/clips/M1…Mn.mp4` e scrive in `method-film/web/` `metodo.mp4` (1280 px, CRF 35, 3,8 MB), `metodo-mobile.mp4` (854 px, CRF 36, 1,6 MB), il poster e il fotogramma finale. Codifica: 15 fps, un fotogramma chiave ogni 8, nessun B-frame, faststart. `method.json` riporta durata, inizio di ogni clip e impronte dei file. I media restano fuori da Git. La preview 3080 li monta in sola lettura su `/__studio/metodo/` (`docker/rainaldi-home/editorial.yaml`).

## Sito

`components/studio-roadmap.tsx` sceglie il film se il movimento non è ridotto e il video si carica. Il film occupa il 92% dello scroll della scena e l'ultimo tratto tiene il palazzo finito. Le fasi si accendono a 0, 0,13 e 0,36 del film: Analisi con lo schizzo, Progetto con il modello 3D, Realizzazione con il cantiere. Lo scroll segue il video con lo stesso inseguimento esponenziale della hero. Con movimento ridotto, o se il video manca, resta il disegno in prospetto che si costruisce in tre fasi. Senza la preview, cioè senza i media montati, il sito mostra quindi il disegno.

Prima della pubblicazione serve l'approvazione dello studio sul film come immagine illustrativa e un posto di hosting per i media.
