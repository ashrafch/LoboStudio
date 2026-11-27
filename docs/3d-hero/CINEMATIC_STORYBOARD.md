# Rainaldi · Storyboard cinematografico

Demo locale separata, proposta di regia del 27 novembre 2026. Il video privato di 19 secondi passa dal profilo di un altro edificio al dettaglio abitato, alterna titoli sovrapposti e tavole su fondo chiaro, quindi ritorna alla vista ampia. Nove fotogrammi sono conservati in `processed/cinematic/reference-study.png`. Per Rainaldi il movimento prosegue all’esterno lungo le logge. La luce radente e il cambio di scala riprendono il ritmo del riferimento. Gli interni arredati e il panorama urbano del video richiederebbero altri asset.

| Scroll | Inquadratura e movimento | Testo e composizione |
|---|---|---|
| 0–15% | Vista d’insieme in tre quarti, dal punto alto verso il livello della copertura. | Titolo Rainaldi a sinistra, sagoma intera a destra. |
| 15–35% | Arco esterno verso il prospetto longitudinale, progressiva discesa verso le logge. | Il titolo passa a “Due prospetti”. |
| 35–60% | Avvicinamento diagonale lungo la facciata. Il target sale dal fronte agli infissi e al bordo del balcone. | “Le logge”, campo più stretto per leggere pieni e vuoti. |
| 60–85% | Passaggio esterno attorno all’angolo e progressiva apertura del prospetto laterale. | “Lo spigolo”, in primo piano il raccordo fra parapetti. |
| 85–100% | La camera arretra e risale sul lato corto. Il normale scorrimento conduce alla scheda del modello. | “La copertura”, con il fotovoltaico e il profilo dell’ultimo piano. |

## Percorso camera

Coordinate nelle unità metriche del GLB, Y verticale. Il terreno della selezione si estende fra X −21,70 e 13,79 e Z −18,17 e 14,77. L’ultimo piano raggiunge Y 16,50. Le pose si sviluppano nel semispazio esterno verso X o Z positivi, con margine anche rispetto al recinto. Target e posizione seguono spline a tangenti condivise e parametri di scroll espliciti. L’orientamento deriva dalla mira interpolata con verticale fissa. La versione stretta allontana la camera lungo la stessa linea di vista. La sezione sticky usa lo scroll nativo. Il poster e il testo in ordine di lettura sostituiscono il percorso per movimento ridotto o WebGL indisponibile.

| Progresso | Camera XYZ | Mira XYZ | FOV verticale |
|---:|---|---|---:|
| 0 | 37, 23, 37 | −1, 7, 0 | 32° |
| 0,15 | 33, 19, 31 | 0, 7, 0 | 33° |
| 0,35 | 33, 10, 8 | 1, 7, 0 | 35° |
| 0,50 | 21, 10, 8 | 3, 8, 3 | 33° |
| 0,60 | 17, 12, 13 | 3, 10, 6 | 33° |
| 0,75 | 12, 13, 22 | 2, 10, 6 | 34° |
| 0,85 | 6, 15, 32 | 0, 9, 2 | 34° |
| 1 | 12, 29, 42 | −1, 8, 0 | 34° |
