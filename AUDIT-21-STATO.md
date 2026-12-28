# Audit generale 21 punti — stato sviluppo locale

> **Documento storico (25 dicembre 2026), superato come stato
> attuale:** descrive lo sviluppo audit21 di allora. Riferimento
> attuale: checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026). Le
> menzioni di PR #710 qui sotto sono la base/checkpoint di quel
> momento, non il riferimento corrente. Stato attuale in
> `README.md` e `docs/ripristino-checkpoint.md`.

Aggiornato: 25 dicembre 2026. Sviluppo locale integrato, **non pubblicato**:
niente push, niente merge su main, niente deploy, niente dati reali,
niente notifiche reali, nessun login autenticato app.

- Base pulita verificata: GitHub main PR #710, commit
  `367b1846a8478bb95e3765ca6e649b5305a08769`.
- Copia integrazione: `~/workspace/audit-21-sviluppo`, branch locale
  `audit-21-blocchi-sicuri` (HEAD ancora il commit base: modifiche in
  staging, nessun commit locale).
- Worktree blocchi: `~/workspace/audit21-blocco-A` …
  `~/workspace/audit21-blocco-E` (patch riconciliate in integrazione).
- Checkpoint: resta PR #710 unico attivo, non sostituito.
- Baseline pulita dopo `npm ci`: test 106/108 (fallimenti preesistenti
  Proteine isolate fibre 0,5 e errore grezzo messaggi-letti), build OK.
- Integrazione finale: vedi sezione Verifiche in fondo.

## Stato per punto

### Blocco A — alimenti/Generatore: fatto in locale

- **6 Zymil/duplicati — fatto.** `Latte parzialmente scremato ·
  Parmalat Zymil` 41 kcal C4,9 P3,2 G1,0/100 ml;
  `Latte scremato · Parmalat Zymil` 34 kcal C4,9 P3,3 G0,1 da
  etichetta ufficiale Parmalat concorde; Benefit saturi 0,07;
  eliminati duplicato latte intero sbagliato, Benefit doppione e
  doppione 1% marca senza senso. Alias snapshot vecchi aggiunti.
- **7 Oli/classificazioni — fatto.** 28 oli puri di marca convertiti
  da 100 ml a 100 g verificati (900 kcal G100, saturi scalati;
  Kikkoman sesamo 899/saturi 14 da scheda produttore); circa 77
  `alimentoBase` corretti per gruppi verificati prima della rinomina.
- **8 Precisione mirata — fatto nei limiti approvati.** Formula unica
  4C+4P+9G+2 fibre+7 alcol, polioli 2,4 dentro i carboidrati;
  estremi peggiori riverificati/corretti da fonte; zeri implausibili
  diventati mancanti/stimati, mai zeri inventati. Discrepanze formula:
  >20 kcal 97→72, >30 59→36, >50 21→3. Restano 3 voci >50
  (Corny Free Schoko, Foodspring Protein bar, Enervit THE PROTEIN):
  polioli probabili ma quantità barcode non verificata, non inventata.
  Extra stimati/mancanti restano segnalati (1892 voci con almeno un
  extra stimato): nessun extra reale inventato per tutti.
- **5 Nomi — fatto.** Tutte le 1563 marche `Alimento/tipo · Marca`,
  basi senza crudo/cruda (eccezioni legittime Prosciutto crudo e
  marca Crudolio), zero collisioni; snapshot completi mai riscritti,
  incompleti risolti da nome precedente/alias/firma; creazione
  web/barcode stessa regola.
- **1 AUTOMATICO senza target — fatto.** Bloccato finché C/P/G tutti
  >0 e kcal >0; resta/torna MANUALE, timer generazione annullato,
  grammature intatte, avviso colori sistema. MANUALE sempre libero.
- **2 Categoria porzione — fatto.** Prima da `alimentoBase`/tipo
  registrato, nome solo fallback; nessuna voce in categoria `altro`.
- **11 SALVA IN DATA/chiusura — fatto.** Apre sul mese visualizzato
  (una sola prop `dataIniziale`, regola A/E unificata), stessa data
  selezionabile a due tocchi e torna MANUALE senza rigenerare;
  chiusura affidabile `try/finally` una volta sola.
- **12 Validazione creati/web/barcode — fatto.** Unico
  `validaAlimento`: precisione fonte senza arrotondamenti,
  plausibilità per 100 g, zuccheri/saturi/polioli ≤ totali, formula
  con tolleranza etichetta, nome punto 5, tipo/base/fonte/URL salvati,
  polioli/alcol da Open Food Facts; uso temporaneo validato come il
  salvataggio.
- **13 Ricerca — fatto.** Marca completa+alimento prima della base
  (Barilla spaghetti, Rio Mare tonno, Mulino Bianco Pan di Stelle,
  Parmalat Zymil latte scremato verificati); parole generiche non
  attivano la marca da sole; generico base prima invariato.
- **Conteggio database: 2000 → 1991** (428 base + 1563 marche;
  fonti Open Food Facts 1551, CREA 211, Database Vincenzo 136,
  Etichetta 89, Override Vincenzo 4). Eliminati 16 duplicati,
  inserite 7 voci verificate. **Scelta finale Vincenzo: database
  resta 1991 pulito, niente +9** per tornare a 2000.

### Blocco B — Allenamento: fatto in locale, niente scritta Ciclo 2

- **3B Cicli separati — fatto.** Senza prossimo check selettore sempre
  1–6 del ciclo corrente, chiavi assolute interne (1–6, 7–12, …),
  storico Kg/Rep/Note/feedback preservato, nuova settimana 1 con
  suggerimento grigio dall'ultima settimana 6 (o ultimo valore
  inserito), tasto P solo prima settimana assoluta. Guardia server
  allargata: migrazione `20261225_audit21_cicli_settimane.sql`
  (chiavi 1–4 cifre, niente tetto 99), già inclusa in
  `supabase/schema.sql`; sul database vivo va eseguita da sola prima
  di pubblicare B. **Scelta finale Vincenzo: niente scritta
  “Ciclo 2”**. Selettore sempre 1–6 del ciclo corrente; i cicli
  passati sono salvati ma non riapribili dal selettore.
- **4 Date pulite — fatto.** Giorni civili Europe/Rome (DST e fuso
  telefono ininfluenti, test primavera/autunno e fusi esteri),
  metodo invariato lun–dom/settimana 1 primo lunedì strettamente dopo
  la data scheda/6 senza check; prossimo check prima dell'inizio = 1
  settimana; selezione clampata alle esistenti e legata alla lettera
  programma; editor/anteprima/PDF stessa selezione.

### Blocco C — sistema: fatto in locale

- **10 Coda offline — fatto.** Voce permanente errata in quarantena
  persistente segnalata, resto della coda continua; transitori
  (rete/401/408/425/429/5xx) restano per la riprova; quota memoria
  con esiti espliciti e nessun falso salvato; avviso/conferma prima
  del logout con pendenti/quarantena. Percorso `notifica-coach`
  escluso dalla quarantena per non toccare le notifiche separate.
- **14 Pop-up sul posto — fatto.** Click dentro non chiude la tendina
  coach né segna letti; click fuori vero chiude.
- **16 PDF/stampa — fatto.** Unico blocco `@media print`, sfondo
  bianco garantito, strato argento nascosto, contenuto invariato.
- **17 Schema/checkpoint — fatto in locale.** `supabase/schema.sql`
  consolidato allo stato finale PR #710 (33 funzioni, 19 tabelle, 16
  trigger, 27 policy, 22 indici) più migrazione audit21 cicli già
  inclusa; ordine in `docs/ripristino-checkpoint.md`. Schema **non
  eseguito** su database vivo né vuoto: nella macchina non ci sono
  binari PostgreSQL/Docker e servono oggetti Supabase
  (`auth.uid()`, `auth.jwt()`, ruoli `authenticated`/`service_role`),
  quindi la prova va fatta su ambiente Supabase vuoto prima di un
  ripristino vero. Checkpoint PR #710 intatto.
- **18 Documenti — fatto nel repository.** README/docs allineati a
  PR #710 e audit21 non online, documenti storici con banner.
  Specifica completa esterna marcata superata con banner (file fuori
  repository). Memoria globale/topic fuori dal repository: da
  allineare dal coordinatore principale (PR #708–#710, MASSAGRASSA
  fondo BIA, checkpoint PR #710, audit 21 approvato/sviluppato).
- **20 Pulizia/test/CI/dipendenze/performance — fatto nei limiti.**
  `RitardoTasti` orfano, `.griglia` morta, alias `.ok`, allowlist
  `#6f6f6f` eliminati; costanti duplicate unificate; test
  comportamento nuovi per blocchi A–E; `npm test` esegue tutti gli
  script e conta i falliti; CI `.github/workflows/test.yml` senza
  segreti. Next 14.2.5 → **14.2.35** esatto (React 18.3.1 invariato).
  `npm audit` bloccato da policy registry 403, nessun bypass:
  `npm ci` segnala ancora 2 vulnerabilità (1 alta, 1 critica) da
  riverificare quando la policy consente l'audit. Performance
  misurata, nessuna ottimizzazione alla cieca (First Load JS circa
  +3–6 kB sulle pagine principali dopo integrazione completa).

### Blocco D — notifiche isolate: fatto in locale, campanella intatta

- **9 Promemoria prossimo check — fatto.** Ora cambiata prima
  dell'invio: pendente aggiornato sul posto, stesso messaggio;
  dopo l'invio: messaggio correttivo chiaro con nuova ora, banner
  riprovato da solo se manca, niente duplicati, correttivo eliminato
  dal coach non ricreato. Solo quel percorso.
- **15 Messaggio a tutti — fatto.** Testo/chiavi anti-duplicato
  conservati finché l'esito è completo; riprova solo mancanti ancora
  attivi, nuovi approvati esclusi, testo cambiato = nuovo invio.
  **Scelta finale applicata:** mancante diventato non attivo
  escluso, segnalato non raggiunto (pallino rosso 60 s), esito
  chiuso; fallito ancora attivo riprovabile con stessa chiave.
- **21 Notifiche minori — fatto.** Numerino coach oltre 1000 con
  lettura paginata completa; cache profilo con scadenza **7 giorni
  confermata da Vincenzo** e verificata da test; rotazione endpoint
  riallineata anche nel mirror
  coach-20, 409 altro account e 410 non approvato intatti. Numerino
  con campanella spenta **non cambiato**, come deciso.

### Blocco E — grafica/minori: fatto in locale con scelte finali

- **19 Grafica minore — scelte finali applicate in locale.**
  Barra COACH variante B (sotto 390 px nowrap/gap 4/COACH 19 px,
  sotto 340 px tasti 30 px, telefono normale invariato); TOTALE
  GIORNATA distacco 8 px (sticky 62→54 px, ancoraggio/tastiera
  invariati); DATA/ORA pillole uguali 72 px con valori centrati
  (ON/OFF/TARGET invariati); larghezze PC residue
  `100vw/50vw/99vw/94vw` → `dvw` ovunque; focus tastiera PC solo
  `:focus-visible` su cerchi MENÙ (doppio anello bianco+bordeaux) e
  ricerca unica (bordeaux), tocco/mouse invariati; contatti padding
  unico `9px + safe-area-inset-bottom` ovunque senza doppi padding;
  angoli striscia giorni 7→8, contenuto Alimentazione 12→8, chip
  alimento 12→6, login card 12→16; eccezioni dichiarate checkbox
  radius 3 e pennello radius 12; pesi scritta invariati, 600 non
  cambiato.
- **21 Pannello/Generatore minori — fatto in locale.** Conteggi
  M/F/attivi su tutti i clienti (ricerca filtra solo le righe), fonte
  sesso unica coerente senza assumere uomo nei conteggi; compleanno
  dalla scheda attiva più recente che lo riporta; Spuntino extra
  quota 0,10; striscia giorni tocchi rapidi accumulati e
  `pointercancel` non conferma; **TARGET nuova programmazione senza
  macro riparte dalla prima riga confermato** (periodo vuoto blocca
  ON/OFF precedente, prima riga quando i macro arrivano); SALVA IN
  DATA mese visualizzato unificato col blocco A.
- **21 Scelte finali applicate:** P cliente mostra Note generali
  precedenti come editor; sesso mancante senza assumere uomo:
  tasto `—`, pop-up M/F entrambi, editor nessun pallino,
  Jackson-Pollock e MASSAGRASSA-RANGE fermi a `—` finché il coach
  sceglie M/F, nuova scheda senza sesso noto nasce vuota; conteggi
  già corretti e invariati.

## Scelte finali di Vincenzo — tutte applicate in locale

1. Niente scritta “Ciclo 2” Allenamento.
2. Database alimenti resta 1991 pulito, niente +9.
3. Barra COACH variante B telefoni stretti; normale invariato.
4. TOTALE GIORNATA distacco 8 px (sticky 54 px).
5. DATA/ORA pillole uguali 72 px, valori centrati.
6. Larghezze PC residue in `dvw` ovunque.
7. Focus tastiera PC solo `:focus-visible`, cerchi MENÙ e ricerca.
8. Contatti `9px + safe-area` ovunque.
9. Tutti gli angoli proposti; checkbox 3/pennello 12 eccezioni;
   pesi invariati, 600 non cambiato.
10. P cliente Note generali come editor.
11. Sesso mancante: tasto `—`, pop-up M/F, nessun pallino editor,
    Jackson-Pollock/MASSAGRASSA-RANGE fermi a `—`.
12. Profilo offline valido 7 giorni.
13. Messaggio a tutti: mancante non attivo escluso, segnalato,
    esito chiuso; anti-duplicato invariato.
14. TARGET nuova programmazione senza macro dalla prima riga.

Restano solo decisioni di caricamento: se/quando pubblicare i
blocchi e prova schema su ambiente Supabase vuoto prima di un
ripristino vero. Niente è online.

## Ordine caricamenti sicuri proposto (niente pubblicato)

Manifest completo, file caldi da riconciliare e prove
telefono/PC per blocco: `docs/audit21-caricamento-prove.md`.

1. **Migrazione SQL** `20261225_audit21_cicli_settimane.sql` sul
   database vivo, da sola, prima del blocco B (mai l'intero schema).
2. **Blocco C sistema + Next 14.2.35**: prova offline/logout/PDF.
3. **Blocco B Allenamento** (dopo migrazione): cicli senza scritta
   Ciclo 2, date.
4. **Blocco A alimenti/Generatore**: conteggio 1991, TOTALE 8 px,
   TARGET prima riga.
5. **Blocco D notifiche, una alla volta** 9 → 15 → 21, prova
   telefono dopo ognuna, campanella intatta.
6. **Blocco E minori/grafica scelte finali**: barra COACH stretta,
   DATA/ORA, PC `dvw`/focus, contatti, angoli, P cliente, sesso
   mancante.
Checkpoint nuovo solo dopo conferma telefonica/PC di Vincenzo, mai
due attivi affiancati.

## Verifiche integrazione e scelte finali

- Conflitti riconciliati: import pannello coach C/D/E (costanti vista
  + conteggi/compleanno E, via `compleannoOggi` duplicato);
  `messaggi-letti` errore generico con log solo codice; `lib/auth.js`
  unione offline C + cache profilo D; SALVA IN DATA una sola regola
  `dataIniziale` A/E; nomi Zymil esatti approvati con alias vecchi.
- Scelte finali: vecchie regole sostituite, nessun override
  affiancato. Ricerche di conflitto in produzione: nessuna scritta
  “Ciclo 2”, nessun residuo `100vw/50vw/99vw/94vw`, nessun
  ancoraggio TOTALE 62 px, nessun fallback sesso Uomo, nessun chip
  radius 12, nessuna vecchia regola messaggio a tutti.
- Vicini invariati verificati: COACH normale 21 px/tasti 34 px e
  campanella `altezza={34} contornoPieno`; ON/OFF/TARGET pillola
  argento min-width 44 px; checkbox radius 3 e pennello radius 12
  eccezioni; pesi 600 invariati; colori solo sistema.
- Inventario finale locale: **119 file cambiati, +5710/−1029**
  rispetto a PR #710, branch locale `audit-21-blocchi-sicuri`,
  HEAD ancora `367b1846a8478bb95e3765ca6e649b5305a08769`,
  modifiche in staging, nessun commit locale.
- `npm test`: **114 ok, 0 falliti** (baseline pulita 106/108; nuovi
  script comportamento blocchi A–E più
  `test-audit21-scelte-finali.mjs`).
- `npm run build`: **OK**, Next 14.2.35, 15/15 pagine statiche;
  First Load JS `/cliente` 333 kB, scheda cliente 306 kB,
  `/coach` 320 kB, editor coach 311 kB, condivisi 87,4 kB.
- `git diff --check` / `git diff --cached --check`: puliti.
- `npm audit`: **403 policy_denied** dal registry, nessun bypass;
  restano segnalate da `npm ci` 2 vulnerabilità (1 alta, 1 critica)
  da riverificare quando l'audit è consentito.
- Schema consolidato: **non eseguito** su Postgres vuoto locale
  (nessun binario PostgreSQL/Docker nella macchina; servono oggetti
  Supabase `auth.uid()`/`auth.jwt()` e ruoli
  `authenticated`/`service_role`). Prova su ambiente Supabase vuoto
  prima di un ripristino vero; mai schema intero sul database vivo.
- Nessuna pubblicazione, nessun push/merge/deploy, nessun
  checkpoint nuovo (resta PR #710 unico), nessun dato reale,
  nessuna notifica reale, nessun login app autenticato.
  Telefono/PC: nessuna prova fatta in questo sviluppo; prove per
  blocco in `docs/audit21-caricamento-prove.md`, da fare solo dopo
  eventuale pubblicazione approvata da Vincenzo.

## Caricamenti audit21 — avviati 25 dicembre 2026

Autorizzazione Vincenzo: “Avvia caricamenti in ordine sicuro”.
Ordine: SQL cicli → C → B → A → D punto 9 → STOP prova telefono
(prima di 15/21/E). Checkpoint resta PR #710 unico.

- Verifica preliminare: GitHub main ancora PR #710 commit
  `367b1846a8478bb95e3765ca6e649b5305a08769`; nessuna PR audit21
  aperta (solo vecchie PR #487/#480, non audit); nessun blocco già
  caricato, niente da duplicare.
- Passo 1 SQL: file esatto
  `supabase/migrations-storiche/20261225_audit21_cicli_settimane.sql`
  verificato (sha256
  `75783310b5964991436bd61e5e0ea18fb503b2e6114de8483d6b8e82d43d0d4e`),
  unica funzione `guardia_scheda_cliente`, guardia settimane
  `^[0-9]{1,4}$`. Eseguita sul Supabase vivo il 25 dicembre 2026 12:58 CET: pre-check false, Run Success/No rows, verifica guardia `[0-9]{1,4}` true, nessuna scheda modificata, Supabase lasciato aperto. Non rieseguire.
- Vercel: connettore non collegato in questa macchina; verifica
  Production via browser a ogni blocco. Sito pubblico
  app.vincenzocecora.it risponde (titolo app, caricamento).
- Blocco C pubblicato PR #711 commit c4efa0f (109/109 test, build OK; workflow CI da aggiungere via browser per 403 GitHub App); Blocco B pubblicato PR #712 commit a9475ac (110/110 test, build OK); Blocco A pubblicato PR #713 commit 1315d8e (111/111 test, build OK, database 1991); D punto 9 in corso, poi STOP prova telefono prima di 15/21/E; nessun dato cliente toccato,
  nessuna notifica reale.
