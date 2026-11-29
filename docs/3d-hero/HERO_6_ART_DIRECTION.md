# Cinque tavole per Rainaldi

La tela WebGL rimane montata mentre cambiano dimensioni e posizione della finestra. La camera interpola le pose in coordinate locali del modello. La progressione dei pezzi usa la stessa funzione della 5.0. I due rami selezionano esplicitamente il GLB di costruzione.

| Progresso | Tavola | Inquadratura |
|---|---|---|
| 0–17% | Testata LOBO STUDIO sulla larghezza del foglio sabbia | Vista alta sul lotto |
| 17–38% | Struttura, testo in colonna su carbone | Discesa al piano dei primi livelli |
| 38–59% | Fotogramma a sinistra, titolo corsivo a destra | Avvicinamento alle logge |
| 59–82% | Testata del prospetto su blu ardesia | Rotazione e risalita verso la copertura |
| 82–100% | Panorama e didascalia di chiusura | Allontanamento sul volume completo |

Il telefono riserva una fascia centrale al modello e una fascia inferiore alla descrizione. Il formato orizzontale basso dispone testo e figura affiancati. Un riquadro statico prende il posto del canvas con movimento ridotto o errore del renderer. Le due destinazioni rimangono accessibili tramite link HTML.

## Stabilità durante i cambi di tavola

Nel benchmark precedente, Chrome attribuiva gli spostamenti soprattutto alla figura del canvas. Il suo riquadro cambiava posizione tramite `inset` a ogni capitolo. Contribuivano anche la variazione tipografica dell’indice e la riduzione transitoria dell’altezza durante l’idratazione.

La tavola sticky ha ora altezza stabile all’avvio. La figura mantiene la stessa origine di layout. Una traslazione CSS governa la posizione e le dimensioni del riquadro si aggiornano al cambio di capitolo per dare al renderer il rapporto d’aspetto corretto. La numerazione aumenta di scala tramite trasformazione. Le altezze della versione statica rispondono alla preferenza di movimento ridotto nel CSS o all’errore effettivo del renderer. Il modello resta montato durante i cinque capitoli.

### Misurazioni Chrome sulla 3080

Tre sessioni per formato e variante, viewport a DPR 1, contesti nuovi e server locale già avviato. Avvio mediano al segnale `ready`, P95 degli 80 intervalli di `requestAnimationFrame` durante lo scroll programmato. Il CLS riporta quanto osservato nel test, incluso lo scroll. I valori «prima» provengono dalla stessa prova prima delle modifiche alla figura e all’idratazione.

| Formato | CLS 6.0 prima → dopo | Avvio 5.0 / 6.0 corretta | P95 5.0 / 6.0 corretta |
| --- | ---: | ---: | ---: |
| 1440 × 900 | 0,66228 → 0,00012 | 2,09 / 2,12 s | 16,8–17,0 / 16,9–17,0 ms |
| 375 × 812 | 0,09368 → 0 | 2,18 / 2,09 s | 16,8 / 16,8–17,1 ms |

Nelle prove dopo il fix, l’unico spostamento misurato sulla 6.0 è quello della navbar desktop all’arrivo del font. Il CLS resta uguale dall’avvio alla fine dello scroll. Zero errori console e zero long task durante lo scroll sintetico. Nelle singole sessioni 6.0 Chrome rileva 5–7 long task da almeno 50 ms prima dello scroll, durante caricamento e avvio. Sono misure di Chrome locale, con supporto SwiftShader abilitato. [Misure prima](../../assets/3d-building/processed/home/v6/performance-before-stability.json) · [Misure dopo](../../assets/3d-building/processed/home/v6/performance.json)
