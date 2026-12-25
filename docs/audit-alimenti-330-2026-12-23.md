> **Documento storico (2026-12-23), superato come stato attuale:** audit delle 330 voci di allora; il database alimenti è poi cresciuto e va verificato sul codice/test attuali. Resta come traccia dell'audit.

# Audit valori 330 alimenti — 2026-12-23

Audit locale del database condiviso (`lib/alimenti.js` + mappa CREA +
override). Nessun valore inventato: i campi assenti restano segnalati
stimati (`extraStimati`/`valoriMancanti`), gli override Vincenzo sono
intatti.

## Conteggi

Totale **330 voci, nomi univoci, nessun doppione**.

| Stato effettivo | N |
|---|---:|
| CREA effettive | 188 |
| Ambigui (nessuna scheda CREA univoca) | 48 |
| Assenti in CREA | 46 |
| Commerciali/proteici preservati | 44 |
| Override Vincenzo | 4 |
| **Totale** | **330** |

Chiarimento conteggi: il mapping originario (2026-12-16) era
189 mappati / 49 ambigui / 46 assenti / 44 commerciali / 2 override.
Oggi gli override sono 4 (Petto di pollo, Sale, Carne bianca magra,
Mozzarella di bufala): Carne bianca magra esce dagli ambigui
(49 → 48) e Mozzarella di bufala, pur presente tra le 189 chiavi
della mappa CREA, è sovrascritta dall'override (189 → 188 CREA
effettive). Fonti in app: CREA 188, Database Vincenzo 138
(48+46+44), Override Vincenzo 4.

Campi CREA mancanti tra le 189 chiavi mappate: saturi 118, potassio
38, sodio 37, zuccheri 11, grassi 9 (+2 `tr`), carboidrati 7,
fibre 2, proteine 1. Restano stimati e segnalati, mai zero inventati.

## Errori corretti

1. **Hamburger di pollo**: K165 C0 P27 G6 → **K138 C2,8 P18 G6,1**,
   saturi 2,4 g, zuccheri 0,9 g, sodio 560 mg (sale 1,4 g), potassio
   stimato e segnalato. P27/100 g è un valore da carne cotta e non
   esiste in nessuna etichetta italiana di hamburger di pollo crudo
   (range reale P17–18, G6–7, K132–138); riferimento usato:
   etichetta italiana rappresentativa di hamburger di pollo crudo
   (Fileni Bio: 138 kcal, grassi 6,1/saturi 2,4, carboidrati
   2,8/zuccheri 0,9, proteine 18, sale 1,4). Voce resta ambigua di
   categoria: ricetta e % di grasso variano per prodotto, per il
   prodotto esatto resta Cerca sul web/codice a barre.
2. **Refuso «Miglo (crudo)» → «Miglio (crudo)»** in database, mappa
   CREA, mapping CSV e stime; valori CREA invariati
   (K342 C67,8 P11 G4,2, scheda 000081). Il mapping stesso lo
   segnalava come verosimile refuso.
3. **Stime extra oli/burri**: Olio di semi di lino aveva fibre 8 g e
   potassio 600 mg (categoria «semi»); ora fibre 0, potassio basso
   stimato. Stesso per il potassio stimato dell'Olio di arachidi
   (600 → basso). Burro di mandorle aveva saturi stimati 47,6 g
   (quota burro vaccino 85%); ora quota frutta secca, saturi 7,8 g
   stimati e segnalati.
4. **Conteggi nei commenti** di `lib/alimenti.js`,
   `lib/alimenti-crea.js` e generatore mappa aggiornati ai conteggi
   effettivi sopra (prima: 189 CREA e soli Petto di pollo/Sale come
   override, non più veri).

## Verifiche senza errori

- Nessun valore negativo/non finito; saturi ≤ grassi e
  zuccheri ≤ carboidrati in tutte le 330 voci.
- Scarti kcal vs 4/4/9 grandi solo dove spiegati: vino rosso
  (alcol), zucchero C104,5 (convenzione CREA monosaccaridi),
  semi/frutta secca e pomodori secchi (fibre dentro i carboidrati).
- Gruppi con K/C/P/G identici sono sinonimi/alias voluti (es.
  Branzino/Spigola, Alici/Acciughe, Valeriana/Songino) o varianti
  commerciali equivalenti: nessuna unione automatica.
- Override intatti: Petto di pollo K106 C0 P24 G1,1 saturi 0,3;
  Carne bianca magra K116 C0 P20 G4; Mozzarella di bufala
  K280 C1 P15 G24; Sale sodio 39.300 mg.

## Ambigui (48) — valori corretti dopo approvazione

Manzo magro, Vitello, Verdure miste, Legumi cotti, Tortilla/piadina,
Crema di riso (polvere), Olive, Pancetta, Pizza margherita,
Prosciutto crudo, Salsiccia, Salame, Torta/crostata, Succo di
frutta, Salsa yogurt, Hamburger di manzo, Cotoletta di pollo,
Nuggets di pollo, Frutta secca mista, Biscotti dell'infanzia,
Cereali per colazione, Hamburger di pollo, Hamburger di tacchino,
Filetti di pesce azzurro, Formaggi molli, Formaggi freschi, Ricotta
magra, Cous cous integrale, Salsiccia di pollo, Straccetti
di pollo, Coscia di pollo, Ali di pollo, Bistecca di manzo,
Macinato magro, Macinato misto, Arrosto di tacchino, Polpette di
manzo, Polpette di pollo, Fave cotte, Peperoni grigliati, Carciofi,
Zucca delica, Melone, Gelato alla crema, Sorbetto, Yogurt greco 2%,
Yogurt greco 5%, Smoothie alla frutta.

Nota storica: prima della correzione alcune voci di carne avevano
valori «da cotto» (Straccetti P31, Vitello P31, Hamburger tacchino
P26); sostituiti dai valori approvati qui sotto.

Test: `scripts/test-audit-alimenti-330.mjs`.

## Correzione 48 ambigui approvata da Vincenzo (2026-12-23)

Vincenzo ha approvato la tabella dei valori proposti dalla ricerca
(CREA per generici, etichette italiane/Open Food Facts per
preparati/confezionati), con nomi senza «crudo» perché in app è
sempre tutto a crudo. Applicati in `lib/alimenti.js` i valori
K/C/P/G proposti per tutte e 48 le voci (Manzo magro e Hamburger
di manzo preservati come già corretti da Vincenzo; Hamburger di
pollo già corretto sopra). Nomi generici originali conservati per
non creare doppioni con voci già presenti (es. Corn flakes,
Sgombro, Crescenza) e non rompere diario/giornate salvate;
unica rinomina: «Cous cous integrale (crudo)» → «Cous cous
integrale». «Prosciutto crudo» resta perché è il nome del
prodotto. Le voci restano categorie generiche: per il prodotto
esatto restano Cerca sul web/codice a barre. Valori esatti
verificati in `scripts/test-audit-alimenti-330.mjs`.

## Ricontrollo completo e correzione di tutto ciò che non tornava

Vincenzo ha segnalato Manzo magro 160/0/26/6: proteine da cotto su
voce da crudo. Ricontrollate tutte le 330 voci (macro, extra,
categorie porzione, proteine nobili, ricerca). Correzioni:

- **Manzo magro 117/0/21,5/3,4** (CREA bovino adulto tagli
  posteriori crudi, saturi 1,14, sodio 55, potassio 335). CREA non
  ha una voce generica "carne magra": i tagli magri crudi stanno a
  P20,5–22, G1,8–6,1; P26/G6 era da cotto.
- Altre proteine da cotto/residui corretti: Pesce spada, Platessa
  (kcal), Totani, Cotoletta/Nuggets (etichette), Parmigiano C4→0,
  Mortadella C3→0, Fiocchi di latte, Robiola, Stracchino, Burrata,
  Stracciatella, Mozzarella light, Formaggio a fette, Kefir,
  Milk Pro budino (etichetta), Tofu/Seitan/Tempeh/Edamame,
  Prosciutto crudo (CREA disossato), Pancake mix, Fesa affettata.
- Carboidrati disponibili (fibre escluse) anche per semi, tahina,
  burro di mandorle, bulgur, popcorn, pomodori secchi: prima C
  includeva le fibre e le kcal non tornavano.
- Extra da categoria sbagliata sostituiti da valori da
  etichetta/fonte: bevande senza fibre/sodio inventati, oli puri
  sodio/potassio 0, cereali crudi sodio ~5, salse e piatti pronti
  sodio da etichetta, zuccheri biscotti non più 85% dei
  carboidrati, proteici commerciali con zuccheri/fibre/sodio reali,
  pomodori secchi fibre/potassio reali. Gli extra corretti valgono
  anche per gli snapshot già nel diario.
- Categorie porzione Generatore: mappa esplicita per le trappole
  (Sale max 10 g, Caseina polvere, Tonno sott'olio, Cioccolato al
  latte, Salsa di soia, Pasta di legumi, Fiocchi di mais, bevande,
  frutta essiccata, formaggi/pesci prima in "altro/proteina").
  Nessuna delle 330 voci resta in categoria "altro".
- Proteine nobili: High Protein Pudding/Drink contano come i
  gemelli; prodotti misti frazione unica dichiarata (70%
  proteici misti, 50% piatti), Cioccolato al latte non più 100%
  per sottostringa "latte". Ricalcolate sempre con la regola unica.
- Ricerca: match a confini di parola e stopword (cola≠cioccolato,
  chia≠chiarificato, olio di cocco senza petto di pollo), gruppi
  legumi/soia/proteine completi (caseina, tofu, tempeh, edamame).
- Tuple base in `lib/alimenti.js` sincronizzate ai valori
  effettivi: nessun vecchio valore mascherato dalla mappa CREA che
  possa resuscitare. Override Vincenzo intatti.
