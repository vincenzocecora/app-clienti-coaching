> **Documento storico (2026-12-16), superato:** CREA è collegato e in produzione nel Generatore unico; resta solo come traccia dell'audit.

# Rimappatura alimenti attuali → CREA — diff per anteprima

Data: 2026-12-16. Stato: **189 voci mappate applicate localmente al database condiviso dopo Vai di Vincenzo; nessun caricamento online**. Ambigui/assenti/commerciali/override preservati. Campi CREA assenti segnalati in `valoriMancanti`, valore attuale/stima conservati.

Fonti: schede ufficiali CREA AlimentiNUTrizione (alimentinutrizione.it), valori per 100 g parte edibile. C = Carboidrati disponibili CREA (convenzione monosaccaridi: può differire da etichetta/amido+zuccheri). Saturi CREA in % lipidi, grammi derivati `g×%/100`. Campi assenti/`tr` lasciati vuoti, mai zero inventati.

## Conteggi su 330 voci attuali

| Stato | N |
|---|---:|
| Mappato su scheda CREA (codice+URL+valori) | 189 |
| Ambiguo (candidati nelle note, nessun valore assegnato) | 49 |
| Assente in CREA | 46 |
| Preserva commerciale/proteico/confezionato (extra/Open Food Facts) | 44 |
| Preserva override Vincenzo | 2 |

Override invariati: **Petto di pollo C0 P24 G1.1, sodio 74 mg, potassio 256 mg**; **Sale** sodio 39.300 mg/100 g.

Confidenza complessiva: alta 178, media 83, bassa 69 (ambigui/assenti/preservati inclusi).

## Completezza campi tra le 189 mappate

Mancanti in scheda CREA: saturi 118/189, potassio 38, sodio 37, zuccheri 11, grassi 9 (spesso `tr`), carboidrati 7, fibre 2, proteine 1. Kcal presenti 189/189. I mancanti restano da stimare/segnalare nel Report, non diventano zero.

## Differenze attuali vs CREA (189 mappate)

Mediana differenza assoluta: kcal 13, C 1,8 g, P 0,6 g, G 0,5 g. La maggior parte è vicina; le code grandi sono quasi sempre crudo-vs-cotto, ricetta-vs-vasetto o convenzione carboidrati (frutta secca: C CREA molto più bassi perché fibra esclusa dai disponibili).

Variazioni kcal più grandi (attuale → CREA), da approvare una a una prima di sostituire:

| Alimento | Attuale K/C/P/G | CREA K/C/P/G | Δkcal | Nota |
|---|---|---|---:|---|
| Pesto | 460/6/5/46 | 250/1,8/11/21,8 | −210 | Ricetta genovese con acqua vs vasetto; conf. bassa |
| Agnello | 294/0/25/21 | 159/0/20/8,8 | −135 | Scheda crudo magro; conf. bassa |
| Maiale magro | 242/0/27/14 | 146/0/20,7/7 | −96 | Lombo crudo; attuale sembra cotto |
| Avocado / Hass | 160/9/2/15 | 238/1,8/4,4/23 | +78 | CREA lipidi 23 g |
| Pistacchi | 560/28/20/45 | 629/8,1/18,1/56,1 | +69 | Convenzione C/fibra |
| Zucchine grigliate | 20/3/1,2/0,5 | 75/5,5/4,3/3,8 | +55 | Ricetta condita olio/sale |
| Trota | 140/0/20/6 | 86/0/14,7/3 | −54 | Cruda vs attuale |
| Vitello magro | 160/0/30/4 | 107/0/20,7/2,7 | −53 | Solo filetto crudo; conf. bassa |
| Filetto di manzo | 180/0/28/7 | 127/0/20,5/5 | −53 | Crudo; attuale sembra cotto |
| Arachidi | 567/16/26/49 | 620/8,5/29/50 | +53 | Tostate, unica scheda |
| Anacardi | 553/30/18/44 | 604/33/15/46 | +51 | |
| Mandorle | 579/22/21/50 | 628/4,6/22/55,3 | +49 | C disponibili vs totali |
| Noci | 654/14/15/65 | 702/5,1/14,3/68,1 | +48 | C disponibili vs totali |
| Gelato al cioccolato | 220/26/4/11 | 173/25,3/3,6/7,1 | −47 | Confezionato cacao vaschetta |
| Albicocche secche | 240/63/3/0,5 | 286/66,5/5/0,5 | +46 | |
| Biscotti secchi | 450/72/7/14 | 404/80,4/6,6/7,9 | −46 | |
| Sugo di pomodoro | 29/5,3/1,4/0,3 | 74/3,6/1,3/5,7 | +45 | Ricetta con olio |
| Brioche | 406/45/8/21 | 362/38/8,3/20,3 | −44 | Croissants |
| Nocciole | 628/17/15/61 | 671/6,1/13,8/64,1 | +43 | C disponibili |
| Burro | 717/0,1/0,9/81 | 758/1,1/0,8/83,4 | +41 | |
| Burro di arachidi | 588/20/25/50 | 625/8/24,9/53,7 | +37 | CREA sodio 370 mg: salato |

Altri scarti noti: Avena→Fiocchi d'avena P 17→8,0; Yogurt greco intero G 5→9,1; Fiocchi di latte→Fiocchi di formaggio magro G 4,3→7,1 (conf. bassa); Robiola P 12→20; Zucchero C CREA 104,5 (monosaccaridi).

## Ambigui (49) — decisione richiesta

Manzo magro, Vitello, Verdure miste, Legumi cotti, Tortilla/piadina, Crema di riso (polvere), Olive, Pancetta, Pizza margherita, Prosciutto crudo, Salsiccia, Salame, Torta/crostata, Succo di frutta, Salsa yogurt, Hamburger di manzo/pollo/tacchino, Cotoletta di pollo, Nuggets di pollo, Frutta secca mista, Biscotti dell'infanzia, Cereali per colazione, Carne bianca magra, Filetti di pesce azzurro, Formaggi molli, Formaggi freschi, Ricotta magra, Cous cous integrale, Salsiccia di pollo, Straccetti di pollo, Coscia di pollo, Ali di pollo, Bistecca di manzo, Macinato magro/misto, Arrosto di tacchino, Polpette di manzo/pollo, Fave cotte, Peperoni grigliati, Carciofi, Zucca delica, Melone, Gelato alla crema, Sorbetto, Yogurt greco 2%, Yogurt greco 5%, Smoothie alla frutta.

Motivi tipici: solo tagli/varianti specifici in CREA, ricette multiple, crudo/cotto non dichiarato nella voce app, percentuale grassi non presente (yogurt greco 2%/5%).

## Assenti in CREA (46) — restano voce Vincenzo/Open Food Facts

Patate dolci, Gallette di riso/mais, Pomodori secchi, Sciroppo d'acero, Semi di chia/lino/zucca/girasole, Tofu, Seitan, Tempeh, Edamame, Focaccia, Popcorn, Fesa di pollo affettato, Pesce spada, Platessa, Totani, Olio di semi di lino, Burro di mandorle/chiarificato, Burrata, Stracciatella, Provola, Kefir, Noodles, Pane ai cereali, Baguette, Porridge di avena, Bulgur, Valeriana, Songino, Cavolo nero, Tahina, Senape, Salsa barbecue/rosa, Guacamole, Cioccolato bianco, Tiramisù, Cheesecake, Panna cotta, Budino al cioccolato, Tè freddo, Acqua di cocco.

## File

- `data/crea/mapping-alimenti-attuali.csv` — 330 righe aggiornate: valori attuali, azione, stato, confidenza, codice/nome/URL CREA, valori CREA/100 g, campi mancanti, note, diff K/C/P/G.
- `data/crea/batch-1.csv` … `batch-6.csv` — batch di lavoro (batch-1 completato dal coordinatore per 11 schede bloccate da 429: Fette biscottate, Marmellata, Miele, Banana, Mela, Noci, Mandorle, Burro di arachidi, Salmone, Merluzzo, Orata).

## Decisioni prima di sostituire il database live

1. Convenzione carboidrati: C disponibili CREA (fedeltà fonte) vs amido+zuccheri (convenzione etichetta/macro).
2. Voci crudo/cotto: confermare se i clienti pesano crudo o cotto per carni/pesci/legumi/cereali.
3. Ambigui: scegliere scheda specifica o mantenere voce Vincenzo.
4. Grandi diff sopra: approvare o mantenere valori attuali come override.
5. Attribuzione CREA in app e conferma licenza/export ufficiale (vedi `docs/crea-database-audit.md`).
