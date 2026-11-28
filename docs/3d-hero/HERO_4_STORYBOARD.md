# Rainaldi · Storyboard della Hero 4.0

La [Home immersiva](http://127.0.0.1:3091/?hero=immersive) riprende dal video di riferimento il campo a tutto schermo, la tipografia sovrapposta e l’alternanza di scala. L’avorio, la tipografia Manrope e l’accento dei numeri provengono dalla direzione LoboStudio. La [Fase 3](http://127.0.0.1:3091/?hero=construction) resta disponibile per il confronto.

| Scroll | Inquadratura | Costruzione e testo |
| --- | --- | --- |
| 0–12% | Tre quarti alto. Sotto il titolo LOBO STUDIO la tavola lascia spazio al volume sulla destra. | Il lotto è visibile da subito. Cinque contorni derivati da solai e copertura anticipano l’ingombro in alzato. |
| 12–30% | La camera scende e si avvicina al piano terra. | **01 · Il basamento** accompagna il piano terra. I contorni iniziali sfumano entro il 27%. |
| 30–49% | Il dolly prosegue verso il prospetto e il target risale con i piani. | **02 · I primi livelli** introduce solai e serramenti. |
| 49–68% | L’arco segue la facciata e sale lungo balconi, logge e vetrate. | **03 · Facciate e logge** tiene il titolo in basso durante l’avvicinamento. |
| 68–82% | Il punto di vista si alza e gira verso la falda dei pannelli. | **04 · La copertura** accompagna il tetto e il completamento del fotovoltaico. |
| 82–100% | La camera arretra e mostra il Rainaldi completo da un secondo tre quarti. | **05 · Rainaldi** lascia spazio al volume completo. Il normale scorrimento prosegue verso i progetti. |

## Pose della camera

Coordinate in metri nel sistema locale del GLB. Il nucleo del palazzo corre vicino a x = 0 e z = −2. La quota della copertura raggiunge circa 16,5 m. L’interpolazione cubica mantiene continua la traiettoria tra i punti. Il viewport stretto allarga l’inquadratura e porta il target più in alto, lasciando liberi il titolo e la CTA in basso.

| Progresso | Posizione | Target | FOV |
| ---: | --- | --- | ---: |
| 0,00 | 37, 23, −33 | 0, 6,4, −1 | 39° |
| 0,12 | 33, 16, −26 | 0, 4, −1 | 38° |
| 0,30 | 28, 11, −22 | 0, 5,2, −2 | 38° |
| 0,49 | 25, 13, −10 | 1, 8,2, −2 | 41° |
| 0,68 | 25, 20, 9 | 0, 10,5, −3 | 39° |
| 0,82 | 26, 24, 25 | 0, 9,4, −2 | 39° |
| 0,94 | 27, 27, 39 | 0, 7,6, −2 | 37° |
| 1,00 | 26, 27, 42 | 0, 7,6, −2 | 37° |

La sezione offre circa 1,88 viewport di scorrimento oltre al fotogramma fisso. La costruzione usa l’82% di quella distanza, contro il 65% di circa 1,6 viewport nella Fase 3. A 900 px corrisponde a circa 1.388 px contro 936 px, prima della piccola differenza dovuta alla barra locale. Camera, geometria, contorni e testi ricevono lo stesso progresso. La curva di montaggio distribuisce la crescita fino al completamento senza ritardare la risposta a mouse o touch.

Parametri delle fasi in `components/rainaldi/hero-timeline.ts`. Coordinate della camera in `demos/rainaldi/home/immersive-camera.ts`. Montaggio e traccia dei piani in `demos/rainaldi/home/immersive-assembly.ts`.
