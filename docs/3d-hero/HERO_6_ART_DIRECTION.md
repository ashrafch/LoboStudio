# Regia Rainaldi

## Apertura e quartiere della 6.1

Il nome dello studio occupa la prima riga della tavola. Il sans di LOBO e il corsivo di STUDIO condividono la linea di base. Il sottotitolo e la descrizione provengono dai contenuti della Home. Il titolo rimane pieno fino al 9% dello scroll, poi sfuma prima della prima didascalia costruttiva, intorno al 15%. La navbar e i due link della hero restano raggiungibili. Durante i quattro capitoli la dicitura «Rainaldi · Contesto concettuale» identifica la natura del quartiere. [Apertura](../../assets/3d-building/processed/home/v6/environment/1440-0.png)

Il sistema locale del GLB usa metri e asse Y verticale. Le coordinate estreme X/Y/Z misurate sul derivato decodificato sono (−21,702; −0,701; −18,171) e (13,789; 16,500; 14,774). Il gruppo site contiene muri di confine, cordolini, pavimentazioni e verde originario. Sul lato Z negativo si riconosce una superficie pavimentata con segnaletica. Posizione geografica, orientamento rispetto al nord e uso degli accessi attendono il rilievo dello studio. Il muro rimane continuo dove lo prevede il modello. La nuova strada corre longitudinalmente all’esterno, centrata a Z = −23,25 m.

Il terreno di sfondo sottopassa il minimo del GLB. Fasce esterne rialzate portano prati e percorsi alla quota del quartiere. Le case di due piani e gli alberi occupano i margini del campo. Il lotto reale, gli spazi aperti interni, i solai e i prospetti mantengono l’ordine originale. La camera della 6.0 conserva le pose di riferimento. La profondità atmosferica varia con la distanza della camera per lasciare leggibile la geometria anche in verticale. [Costruzione](../../assets/3d-building/processed/home/v6/environment/1440-40.png) · [Vista completa](../../assets/3d-building/processed/home/v6/environment/1440-100.png)

Geometrie, distribuzione, texture di grana e foglie sono realizzate per questa implementazione. Le chiome a trasparenza ritagliata lasciano passare il cielo. I materiali standard condividono luce direzionale, illuminazione emisferica e tone mapping con Rainaldi. Le istanze raggruppano terreno, manufatti, legno e foglie in quattro mesh. Il profilo compatto dimezza circa i ciuffi per ramo e disattiva le ombre proiettate. Per sostituire il quartiere con un contesto rilevato si può cambiare EnvironmentRoot mantenendo riferimento metrico, camera e AssemblyRoot. [Sorgente](../../demos/rainaldi/home/EnvironmentRoot.tsx)


## Recupero cinematografico

La Hero occupa la finestra sotto la navbar. Il canvas resta a piena larghezza con lo stesso ingombro per tutti i capitoli. La testata accosta il sans al corsivo. I titoli partono da sinistra, passano a destra per le logge, si centrano sul prospetto e chiudono sotto il volume completo. Le didascalie occupano i margini liberi. In orizzontale corto il titolo del prospetto lascia il centro alla geometria. I testi sfumano in sincronia con lo scroll e il fondo passa gradualmente dall’avorio alla pietra calda.

| Scroll | Gruppi visibili | Inquadratura |
| --- | ---: | --- |
| 0% | 2 | Vista alta del basamento e del lotto |
| 20% | 6 | Discesa verso i primi livelli |
| 40% | 10 | Passaggio diagonale davanti alle logge |
| 60% | 15 | Risalita sul prospetto, con piano terra visibile |
| 82% | 18 | Volume e fotovoltaico completi |
| 100% | 18 | Campo più aperto sulla copertura |

La revisione `d6fa236` teneva `start.webp` sotto il canvas trasparente. Il test a scroll 40% sulla Home Docker ha rimosso in Chrome il solo `picture` e ha fatto sparire i solai sospesi e la sagoma del lotto. All’apertura anche il renderer tracciava i contorni dei piani futuri. La 6.0 recuperata elimina quella guida, dissolve il poster del basamento se si scorre durante il caricamento e lo smonta al primo frame 3D. Quando serve il fallback mostra il volume completo. [Prova con poster](../../assets/3d-building/processed/home/v6/recovery/diagnosis-0.4-original.jpg) · [Prova senza poster](../../assets/3d-building/processed/home/v6/recovery/diagnosis-0.4-without-picture.jpg)

Confronti ai sei progressi. [Desktop 1440](../../assets/3d-building/processed/home/v6/recovery/confronto.jpg) · [Desktop 1920](../../assets/3d-building/processed/home/v6/recovery/confronto-1920.jpg) · [Tablet](../../assets/3d-building/processed/home/v6/recovery/confronto-768.jpg) · [Telefono verticale](../../assets/3d-building/processed/home/v6/recovery/confronto-375.jpg) · [Telefono orizzontale](../../assets/3d-building/processed/home/v6/recovery/confronto-667.jpg) · [Video](../../assets/3d-building/processed/home/v6/recovery/rainaldi-6-scroll.webm)

### Collaudo della 6.0 recuperata

Chrome locale con SwiftShader abilitato e server Docker 3080 già avviato. Tre contesti nuovi per formato a DPR 1. P95 degli intervalli tra 80 fotogrammi di scroll programmato. Tempo al primo frame dal caricamento della pagina al messaggio `ready` emesso dal renderer dopo il primo fotogramma.

| Viewport | P95 | Primo frame mediano | CLS totale | CLS durante lo scroll |
| --- | ---: | ---: | ---: | ---: |
| 1440 × 900 | 16,8–16,9 ms | 2,04 s | 0,00205 | 0 |
| 375 × 812 emulato | 16,8–16,9 ms | 1,82 s | 0,00086 | 0 |

Gli spostamenti iniziali sono associati a testo e navbar. Durante il benchmark si registrano zero errori console e zero task da almeno 50 ms durante lo scroll. Le prove responsive coprono anche 667 × 320, 768 × 1024 e 1920 × 1080. [Dati Chrome](../../assets/3d-building/processed/home/v6/recovery/performance.json)

## Inquadratura continua · revisione precedente

La revisione `d6fa236` usa un unico riquadro stabile su fondo caldo. L’apertura, il basamento, le logge, il prospetto e la vista completa seguono la stessa progressione. Il titolo rimane leggibile e le didascalie sfumano mentre cambia la camera. La fascia inferiore indica il progresso. Le pose intermedie hanno un campo più ampio per dare margine alla costruzione. Su telefono il modello occupa il pannello centrale e in orizzontale il testo torna a fianco.

I poster della nuova composizione si trovano in `v6/posters/continuous` nell’archivio locale. I cinque viewport di collaudo mantengono le stesse coordinate e dimensioni della figura mentre cambia la fase. Tre sessioni Chrome sulla 3080 per formato riportano P95 di 16,8–16,9 ms su desktop e 17,0–17,2 ms su mobile emulato, senza long task durante lo scroll. Il contatore ha un contributo al CLS dello scroll di circa 0,000002 su desktop e 0,000011 su mobile. I gruppi visibili ai sei punti di prova restano 2, 6, 10, 15, 18 e 18. [Misure della revisione](../../assets/3d-building/processed/home/v6/continuous/performance.json)

Le composizioni descritte di seguito documentano la prima versione 6.0.

## Composizione iniziale della 6.0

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
