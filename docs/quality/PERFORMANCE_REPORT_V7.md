# Prestazioni LoboStudio 7.0

Il collaudo Rainaldi 7.1 aggiunge misure dall’input al primo aggiornamento visivo, tempi del draw WebGL, intervalli massimi, cold reload e rete/CPU emulati. Le misure di questo documento rimangono il riferimento storico per la 7.0. [Confronto 7.0/7.1](../3d-hero/SCROLL_SYNCHRONIZATION_AUDIT.md#confronto-visivo-e-prestazioni)

## Metodo

Preview Docker sulla 3080, Chromium con DPR 1, contesti freschi e tre passaggi per pagina e formato. Il server era già avviato. Il confronto riguarda d06f7c5 e 7.0. La riga Indice Explorer usa un secondo campione dopo aver impostato la priorità della foto principale. I tempi del dev server e del browser variano. I valori sono misure di laboratorio. [Prima](../../assets/3d-building/processed/home/v7/performance-before.json) · [Dopo](../../assets/3d-building/processed/home/v7/performance-after.json)

| Pagina | LCP desktop prima → dopo | LCP mobile emulato prima → dopo |
| --- | ---: | ---: |
| Home | 916 → 588 ms | 1.064 → 524 ms |
| Progetti | 916 → 752 ms | 488 → 488 ms |
| Dettaglio Torri Spadini | 540 → 632 ms | 488 → 404 ms |
| Studio | 640 → 372 ms | 432 → 400 ms |
| Servizi | 728 → 816 ms | 300 → 424 ms |
| Contatti | 632 → 260 ms | 236 → 376 ms |
| Indice Explorer | 952 → 824 ms | 368 → 480 ms |
| Rainaldi con poster | 548 → 348 ms | 344 → 320 ms |

Nelle sei prove Home iniziali la prima foto del carosello era richiesta con priorità e trasferiva 72.116 byte, mentre la Hero era ancora il candidato LCP. Dopo la correzione, la foto viene richiesta quando ci si avvicina al carosello. La differenza iniziale è 72.116 byte in ciascun formato. I poster Rainaldi restano da 121.614 e 24.138 byte trasferiti. La priorità rimane dove il carosello è parte della prima schermata della Home fotografica.

Nell’indice Explorer l’immagine principale risulta il candidato LCP. La priorità esplicita anticipa l’avvio della sua richiesta rispetto al primo byte HTML. La mediana passa da 151 a 14 ms su desktop e da 221 a 11 ms su mobile rispetto al primo campione 7.0. Il tempo di risposta iniziale del server varia nei due campioni. Le future card successive conservano il caricamento lazy. [Campioni Explorer](../../assets/3d-building/processed/home/v7/performance-explorer-priority.json)

Il CLS massimo osservato è 0,0133 su Studio mobile. Home massimo 0,0102 desktop e 0,0022 mobile. La mediana è sette long task all’avvio della Home, contro una o due per la maggior parte delle altre route. Nelle prove Hero non sono emerse long task durante lo scroll. Il JavaScript trasferito inizialmente dal documento Home in dev è circa 1,00 MB e include runtime e strumenti di sviluppo. Le gallerie avanzate si caricano su richiesta e il viewer crea il frame soltanto dopo l’avvio. [Risorse e copertura](../../assets/3d-building/processed/home/v7/coverage.json)

La copertura Chromium del solo avvio registra 4.315 funzioni non eseguite su 7.600 in Home, 4.512 su 6.578 nel portfolio e 4.038 su 5.669 nel viewer al poster. I conteggi includono runtime dev e funzioni attivate da navigazione e interazioni. Il campione iniziale registra zero richieste RSC di prefetch per queste tre pagine in dev. [Copertura](../../assets/3d-building/processed/home/v7/coverage.json)

Il campione Event Timing dei percorsi espone 39 eventi associati a interazioni. I comandi da tastiera del viewer sono fra 16 e 40 ms. L’evento più alto è 464 ms sul passaggio da Home all’archivio durante una sessione dev con build in parallelo. È un picco di laboratorio, distinto dall’INP di campo. [Event Timing](../../assets/3d-building/processed/home/v7/journeys.json)

## Hero e ciclo WebGL

Il P95 della cadenza dello scroll 7.0 è 16,9–17,5 ms a 1440 × 900 e 17,0 ms a 375 × 812. Il CLS aggiuntivo durante lo scroll è zero. Il primo frame mediano nelle sei prove è 1,646 s su desktop e 1,548 s su mobile emulato. La regia e gli asset non sono stati cambiati. Il benchmark precedente dell’Explorer osservava mediane 1,985 s e 2,008 s e un P95 intorno a 17 ms. [Campioni Hero](../../assets/3d-building/processed/home/v7/hero/performance.json)

Home → indice → poster → viewer → Home rileva 1/0/0/1/1 frame Rainaldi attivi. I frame editorial e orbit vengono scollegati durante l’uscita. Il viewer continua a utilizzare l’asset e il canvas esistenti. La memoria GPU in byte e l’INP di campo richiedono misure ulteriori. [Percorsi](../../assets/3d-building/processed/home/v7/journeys.json)
