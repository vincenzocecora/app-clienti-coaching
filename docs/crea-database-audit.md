> **Documento storico (2026-12-16), superato:** CREA è collegato e in produzione nel Generatore unico; resta solo come traccia dell'audit.

# CREA come database base — audit e piano di integrazione

Data audit: 2026-12-16. Stato: **preparazione locale, nessuna sostituzione e nessun caricamento online**.

## Conclusione operativa

CREA è adatto come base autorevole per gli alimenti generici italiani, ma non va importato alla cieca e non sostituisce da solo l'attuale elenco:

1. Il portale ufficiale dichiara circa **900 alimenti**, 20 categorie e oltre 120 nutrienti/componenti, **non tutti disponibili per tutti gli alimenti**.
2. Le schede sono consultabili per alimento/categoria/nutriente/ordine alfabetico e riportano valori per **100 g di parte edibile** e per porzione.
3. Nell'audit non è stato trovato sul portale ufficiale un **download bulk** (CSV/Excel/JSON) né un'**API pubblica documentata** per scaricare legalmente e in modo stabile l'intero dataset. Esistono esportazioni rivendute da terzi: non sono una fonte ufficiale e non vanno usate senza verificarne provenienza e diritti.
4. La strada corretta è ottenere un export ufficiale/autorizzato da CREA oppure costruire un estratto curato e attribuito delle sole voci necessarie, con codice CREA e URL scheda per ogni alimento. Non fare scraping massivo non autorizzato delle circa 900 schede.
5. L'app deve restare ibrida: **CREA per generici italiani + voci Vincenzo/commerciali/proteiche preservate + Open Food Facts per marche/codici a barre**.

Fonti ufficiali consultate:

- Introduzione: https://www.alimentinutrizione.it/introduzione
- Presentazione dati: https://www.alimentinutrizione.it/presentazione-dati
- Ricerca alfabetica: https://www.alimentinutrizione.it/tabelle-nutrizionali/ricerca-per-ordine-alfabetico
- Esempio scheda Fiocchi d'avena: https://www.alimentinutrizione.it/tabelle-nutrizionali/003030
- Esempio scheda Pollo, petto, crudo: https://www.alimentinutrizione.it/tabelle-nutrizionali/106500
- Note legali CREA: https://www.crea.gov.it/note-legali

## Licenza e attribuzione

Le note legali generali CREA indicano, salvo diversa indicazione, licenza **CC-BY 3.0** per i dati pubblicati sul sito CREA, con obbligo di citare la fonte e, ove possibile, l'indirizzo della pagina originale. Il portale AlimentiNUTrizione è un sito CREA separato e nell'audit non è stata individuata una pagina di licenza specifica altrettanto esplicita per il download massivo delle Tabelle. Alcuni riutilizzatori attribuiscono le Tabelle a **CC BY 3.0 IT**, ma questa non è stata assunta come prova definitiva per un'estrazione completa.

Prima della pubblicazione occorre quindi una di queste due conferme:

- export ufficiale CREA con licenza/condizioni allegate; oppure
- conferma scritta CREA che le Tabelle su AlimentiNUTrizione sono riutilizzabili in app commerciale con attribuzione CC BY 3.0 IT (o altra licenza).

Attribuzione da mostrare in app (pagina INFO/privacy o nota database) e conservare nei metadati:

> Fonte alimenti generici: CREA – Centro di ricerca Alimenti e Nutrizione, Tabelle di Composizione degli Alimenti, aggiornamento 2019, www.alimentinutrizione.it. Valori per 100 g di parte edibile; eventuali adattamenti e voci aggiuntive sono indicati separatamente.

Se la licenza confermata è CC BY, aggiungere link alla licenza e indicare le modifiche (nomi semplificati, selezione voci, derivazione grassi saturi in grammi, override Vincenzo).

## Campi CREA e mapping app

| Campo app | Campo CREA | Note |
|---|---|---|
| `nome` | Nome alimento + codice | Conservare anche `nomeCrea`, `codiceCrea`, `categoriaCrea`, URL scheda. Il nome visualizzato può restare quello familiare ai clienti solo se il mapping è univoco. |
| `kcal` | Energia (kcal) | Calcolata CREA secondo Southgate; non ricalcolarla automaticamente con 4/4/9. |
| `p` | Proteine (g) | Fattori azoto specifici per alimento. |
| `g` | Lipidi (g) | Grassi totali. |
| `c` | Carboidrati disponibili (g) **oppure** Amido + Zuccheri solubili | Decisione critica, vedi sotto. |
| `zuccheri` | Zuccheri solubili (g) | Espressi come monosaccaridi. |
| `carboidratiComplessi` | Amido (g) | Più corretto che derivarlo sempre da `c - zuccheri` se si usa il C disponibile CREA. |
| `fibre` | Fibra totale (g) | Può mancare; vuoto ≠ zero. |
| `grassiSaturi` | Acidi grassi Saturi (%) | CREA lo esprime in **% dei lipidi**, non in grammi: derivare `g * percentuale / 100` e marcare il campo come derivato. Può mancare l'intera sezione acidi grassi. |
| `grassiInsaturi` | Monoinsaturi (%) + Polinsaturi (%) oppure totale − saturi | Preferire totale − saturi per coerenza col totale app; conservare le percentuali originali nei metadati se disponibili. |
| `sodioMg` | Sodio (mg) | Può mancare in alcune schede/campi. |
| `potassioMg` | Potassio (mg) | Può mancare in alcune schede/campi. |
| `proteineNobili` | Non è un campo CREA diretto | Mantenere la regola app attuale (animali + soia), segnalandola come classificazione interna, non dato CREA. |
| provenienza | Origine Dato + Metodiche | Conservare per campo: valori analitici, bibliografici, calcolati, imputati/stimati e zero logico non hanno la stessa affidabilità. |

### Decisione sui carboidrati

CREA esprime i carboidrati disponibili come monosaccaridi: amido e disaccaridi vengono convertiti con fattori 1,10 e 1,05. Perciò `Carboidrati disponibili` può essere superiore ad `Amido + Zuccheri solubili`, e l'energia usa 3,75 kcal/g per i carboidrati disponibili espressi come monosaccaridi.

Opzioni:

- **Fedeltà CREA (consigliata per il database):** `c = Carboidrati disponibili`, `kcal = Energia CREA`, `carboidratiComplessi = Amido`, `zuccheri = Zuccheri solubili`. Il totale C del Generatore/Calcolatrice sarà leggermente diverso dalla convenzione etichetta C×4.
- **Convenzione etichetta/macro:** `c = Amido + Zuccheri solubili`, kcal CREA invariata. Più vicina ai macro impostati dal coach, ma è un adattamento da dichiarare e può creare incoerenza kcal rispetto a 4×C+4×P+9×G.

Non mescolare le due convenzioni tra alimenti. La scelta va approvata da Vincenzo prima dell'importazione definitiva; l'importatore locale supporta entrambe con `--carboidrati=crea|etichetta` e registra la scelta nei metadati.

## Qualità e limiti CREA

- Circa 80% valori sperimentali originali, una parte bibliografica e circa 2% calcolati/stimati da alimenti simili, secondo CREA.
- I valori sono medie di riferimento per campionamenti specifici: indicativi, non assoluti.
- Crudo/cotto, taglio, parte edibile, ricetta e preparazione cambiano molto i valori. Il mapping deve scegliere la scheda esatta, non solo il nome generico.
- Oltre 120 componenti non significa completezza: sodio, potassio, fibra e profilo acidi grassi possono mancare.
- Esempi verificati:
  - Fiocchi d'avena CREA: K367 C66,8 P8,0 G7,5, zuccheri 0,6, fibra 8,3; nella scheda consultata non compaiono sodio/potassio né acidi grassi saturi. L'attuale “Avena” app è K389 C66 P17 G7: proteine molto diverse, quindi non sostituire senza decidere se l'app intende fiocchi d'avena o avena generica/altro riferimento.
  - Pollo, petto, crudo CREA: K100 C0 P23,3 G0,8, sodio 33 mg, potassio 370 mg, saturi 37,20% dei lipidi. **Non usarlo per sovrascrivere l'override Vincenzo**.
  - Burro CREA: K758 C1,1 P0,8 G83,4, zuccheri 1,1, fibra 0, sodio 7 mg, potassio 15 mg, saturi 64,99% dei lipidi. L'app attuale ha K717 C0,1 P0,9 G81: differenze reali da approvare.

## Confronto con database attuale

- Database attuale: **330 voci**, nomi univoci (case-insensitive), nessun duplicato esatto di nome.
- Struttura attuale: solo K/C/P/G nella lista base; extra sodio/potassio/fibre/saturi/zuccheri in gran parte stimati o da riferimenti interni in `lib/nutrienti.js`.
- CREA: circa 900 schede, più varianti crudo/cotto/tagli/ricette; non tutte utili o desiderabili in un elenco clienti snello.
- Obiettivo consigliato: non mostrare automaticamente tutte le 900 voci. Usare CREA per correggere/arricchire le voci generiche selezionate e aggiungere solo varianti utili approvate, mantenendo ricerca semplice.

### Override obbligatori

- **Petto di pollo:** K106 C0 P24 G1,1; sodio 74 mg e potassio 256 mg invariati. CREA non deve sovrascrivere né macro né sodio/potassio.
- **Sale:** mantenere voce app K0 C0 P0 G0, sodio 39.300 mg/100 g, salvo diversa decisione.
- Voci commerciali/proteiche e varianti “light”/mix non presenti come tali in CREA: preservare come database Vincenzo, con fonte interna/etichetta da verificare separatamente. Esempi: Milk Pro, High Protein Pudding/Drink, proteine in polvere/isolate, caseina, gainer, barrette/biscotti/gelato proteici, Skyr drink, yogurt proteico, Nutella, Coca-Cola, Oreo, Kinder cereali, Pan di stelle, Wasa.
- Nomi generici composti o ambigui (Verdure miste, Legumi cotti, Formaggi molli/freschi, Carne bianca magra, Filetti di pesce azzurro, Frutta secca mista, Cereali per colazione, Torta/crostata) non hanno un mapping CREA univoco: mantenerli come voci Vincenzo o sostituirli con schede CREA specifiche approvate.

### Duplicati semantici / valori identici da revisionare

Non sono duplicati di nome, ma gruppi con K/C/P/G identici o sinonimi probabili. Prima dell'importazione decidere se tenerli come alias di ricerca invece che voci separate:

- Avena / Farina di avena
- Yogurt greco intero / Yogurt greco 5%
- Pasta (cruda) / Spaghetti (crudi)
- Tacchino / Petto di tacchino / Arrosto di tacchino
- Salmone / Salmone a filetti
- Olio EVO / Olio di semi di lino / Olio di girasole / Olio di arachidi (macro identici, extra diversi)
- Avocado / Avocado Hass
- Insalata / Lattuga
- Cornetto / Brioche
- Piselli / Piselli surgelati
- Milk Pro (Müller) / Milk Pro budino proteico
- High Protein Pudding / Budino proteico
- High Protein Drink / Latte proteico / Milk Pro drink proteico / Bevanda proteica
- Nutella / Crema di nocciole
- Hamburger di tacchino / Carne bianca magra
- Sgombro / Mackerel
- Calamari / Totani
- Stracciatella / Stracchino (valori identici ma alimenti diversi: correggere, non unire automaticamente)
- Corn flakes / Fiocchi di mais
- Branzino / Spigola
- Nasello / Platessa (valori identici ma alimenti diversi)
- Alici / Acciughe
- Valeriana / Songino

## File preparati localmente

- `data/crea/mapping-alimenti-attuali.csv`: una riga per ciascuna delle 330 voci attuali, con azione proposta, query CREA suggerita e motivo. È un mapping di lavoro, non una prova che ogni candidato esista o sia equivalente.
- `scripts/genera-mapping-crea.mjs`: rigenera il mapping dalla lista attuale.
- `scripts/importa-crea.mjs`: importa un export ufficiale CSV/JSON fornito localmente, valida campi/duplicati/intervalli, deriva saturi in grammi, conserva provenienza e produce JSON con metadati/attribuzione. Non scarica dati dal web.
- `lib/alimenti-crea.js`: layer di unione CREA + extra Vincenzo/commerciali + override, con deduplica per nome normalizzato e priorità override. Non è ancora collegato all'interfaccia.

## Procedura quando arriva l'export ufficiale

1. Salvare export e licenza fuori dal repository pubblico se contengono condizioni restrittive; registrare versione/data/hash.
2. Eseguire importatore in modalità validazione e leggere report: righe, duplicati codice/nome, campi mancanti per nutriente, valori fuori intervallo, saturi/zuccheri incoerenti.
3. Compilare nel mapping `codice_crea`, nome CREA esatto e stato per le voci candidate; revisione manuale delle ambiguità crudo/cotto/taglio/ricetta.
4. Generare anteprima diff alimento per alimento: attuale vs CREA K/C/P/G/zuccheri/fibre/saturi/sodio/potassio, con evidenza variazioni grandi.
5. Vincenzo approva: convenzione carboidrati, voci da sostituire/aggiungere/tenere come alias, override e attribuzione visibile.
6. Solo dopo collegare `lib/alimenti-crea.js` a Generatore/Calcolatrice/Report, build, verifica browser e prova telefono. I vecchi snapshot diario non vanno riscritti retroattivamente senza decisione esplicita.

## Rischi da non sottovalutare

- Cambiare K/C/P/G altera Generatore, totali Calcolatrice e Report per le nuove selezioni; gli snapshot già salvati possono restare con vecchi valori.
- CREA crudo vs alimento consumato cotto: se il cliente pesa cotto, usare scheda cotta o fattore di resa; non mescolare.
- Parte edibile: i valori sono per 100 g edibili, non necessariamente per 100 g acquistati con scarto.
- Saturi derivati da percentuale: arrotondare a 0,1 g e non presentarli come misurati direttamente in grammi.
- Campi vuoti: restano mancanti/stimati nel Report, non diventano zero.
- Proteine nobili: classificazione interna app, non dato CREA.

## Open Food Facts: confezionati e codici a barre affidabili

Divisione definitiva richiesta da Vincenzo:

- **CREA:** alimenti generici italiani.
- **Open Food Facts (OFF):** prodotti confezionati, marche e codici a barre.
- **Vincenzo:** override e voci commerciali/proteiche utili già presenti, finché non sostituite da etichetta verificata.

Stato attuale codice: `components/CercaSulWeb.js` chiama direttamente dal browser `world.openfoodfacts.org/cgi/search.pl`; `components/CodiceABarre.js` chiama direttamente `/api/v2/product/{codice}.json`. Non ci sono timeout, retry, cache, deduplica richieste simultanee o distinzione completa degli errori. Il browser non permette di impostare liberamente lo User-Agent richiesto da OFF.

Limiti ufficiali OFF: 15 richieste/minuto/IP per lettura prodotto e 10/minuto/IP per ricerca; OFF richiede User-Agent personalizzato `AppName/Version (ContactEmail)` e raccomanda retry con backoff esponenziale e jitter per rete/timeout/429/5xx, senza retry per altri 4xx. Fonte: https://openfoodfacts.github.io/openfoodfacts-server/api/

### Piano tecnico OFF (da approvare prima di modificare l'app)

1. **Proxy server Next.js** (route API interna) per ricerca e barcode:
   - imposta User-Agent `VincenzoCecoraAppCoaching/1.0 (vcecora@gmail.com)`;
   - valida query/codice, limita campi restituiti e normalizza nome/marca/K/C/P/G/extra;
   - evita che ogni cliente esponga richieste non identificate e consente cache/log degli errori;
   - attenzione: il proxy concentra il traffico su pochi IP Vercel, quindi cache e throttling sono obbligatori per non colpire prima i limiti OFF.
2. **Timeout e retry limitati:** timeout per tentativo (es. 6-8 s), massimo 3 tentativi solo per errore rete, timeout, 429 e 5xx; attesa con backoff esponenziale + jitter e rispetto di `Retry-After` se presente. Nessun retry per query invalida, prodotto assente o valori mancanti.
3. **Cache:**
   - barcode: cache server/CDN e locale dispositivo, TTL lungo (es. 7-30 giorni) con refresh in background; anche cache negativa breve per codice assente (es. 1-6 ore);
   - ricerca testuale: cache per query normalizzata + paese/lingua, TTL breve (es. 15-60 minuti), risultati stale utilizzabili se OFF è temporaneamente irraggiungibile, segnalando “risultati salvati”;
   - deduplica richieste identiche simultanee e annullamento richiesta precedente quando cambia query/pasto.
4. **Throttling lato app:** una ricerca OFF alla volta per utente, pulsante disabilitato durante caricamento, minimo intervallo tra ricerche manuali; mai search-as-you-type verso OFF.
5. **Errori distinti in UI:**
   - nessun risultato;
   - prodotto trovato ma valori nutrizionali incompleti;
   - limite temporaneo/429: “Troppe ricerche ora, riprova tra poco”;
   - OFF irraggiungibile/timeout/5xx dopo retry;
   - offline del dispositivo;
   - codice non letto/codice non valido;
   - prodotto assente nel database.
   In tutti i casi offrire Crea alimento manuale senza perdere pasto/grammi già inseriti.
6. **Qualità dati:** preferire prodotti con nome italiano, marca, valori per 100 g completi e codice; scartare o marcare risultati con macro incoerenti; mantenere conferma/modifica C/P/G e salvataggio solo nella scheda cliente o uso temporaneo.
7. **Attribuzione/licenza OFF:** mostrare fonte Open Food Facts nei risultati/scheda salvata e rispettare ODbL/DbCL per eventuali copie/cache persistenti; non costruire un database comune dei prodotti salvati dai clienti senza revisione licenza e qualità.
8. **Test:** query nota, query senza risultati, barcode noto/assente, 429 simulato, timeout, offline, retry riuscito, cache hit, doppia pressione pulsante, cambio pasto durante ricerca, refresh e logout.
