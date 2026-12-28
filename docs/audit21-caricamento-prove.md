# Audit21 — manifest caricamento sicuro e prove

> **Documento storico (25 dicembre 2026), superato come stato
> attuale:** manifest e prove dei caricamenti audit21 di allora,
> poi pubblicati a blocchi. Riferimento attuale: checkpoint attivo
> PR #743, produzione almeno PR #743 (28 dicembre 2026). Le menzioni di PR #710 qui sotto
> sono il checkpoint di quel momento, non quello corrente. Stato
> attuale in `README.md` e `docs/ripristino-checkpoint.md`.

Stato: caricamenti a blocchi sicuri autorizzati da Vincenzo il 25 dicembre 2026. SQL cicli applicata sul database vivo; blocco C pubblicato PR #711, blocchi C/B pubblicati PR #711/#712, blocchi C/B/A pubblicati PR #711/#712/#713, D punto 9 in pubblicazione, poi STOP prova telefono, quindi STOP per prova telefono prima di 15/21/E. Nessun dato reale, nessuna notifica reale, nessun login autenticato. Checkpoint resta PR #710 unico attivo.

## Regola di caricamento

La copia integrata è un unico diff in staging: **non caricare file
singoli a caso**. Per ogni blocco si crea un branch dal main allora
corrente, si applica la patch del blocco più le sole righe delle
scelte finali assegnate sotto, si rieseguono test completi e build,
si pubblica solo dopo conferma di Vincenzo e si fa la prova
telefono/PC del blocco prima del successivo. File caldi condivisi da
riconciliare a mano, mai sovrascrivere in blocco: `app/globals.css`,
`app/coach/page.js`, `components/GeneratoreUnico.js`,
`lib/diario-condiviso.js`, `components/SchedaEditor.js`.

## Ordine proposto

### 0. Migrazione SQL Allenamento (prima del blocco B)

- File: `supabase/migrations-storiche/20261225_audit21_cicli_settimane.sql`,
  da sola sul database vivo. Mai l'intero `supabase/schema.sql`
  sul database vivo (è per database vuoto/ripristino).
- Prova: SQL eseguita senza errori; nessuna scheda cliente aperta
  o modificata per la prova.

### 1. Blocco C — sistema + Next 14.2.35

- Contenuto: coda offline/quarantena, pop-up sul posto che non
  chiude la tendina, stampa/PDF bianco, schema consolidato e docs,
  pulizia codice/test/CI, Next 14.2.5 → 14.2.35.
- Prove telefono: offline con modifica, ritorno online e
  sincronizzazione; logout con pendenti chiede conferma; tendina
  coach resta aperta usando pop-up sesso/menu; Esporta PDF sfondo
  bianco.
- Prove PC: login, pannello, editor, PDF anteprima/stampa.

### 2. Blocco B — Allenamento (dopo migrazione SQL)

- Contenuto: cicli separati senza scritta “Ciclo 2” (scelta finale:
  selettore sempre 1–6 del ciclo corrente, storico salvato, nessuna
  etichetta), date Europe/Rome anti-DST, clamp settimana, prossimo
  check incoerente = 1 settimana, selezione per lettera.
- Prove telefono: scheda senza prossimo check oltre settimana 6:
  torna 1, Kg/Rep grigi di suggerimento, vecchi valori non
  sovrascritti; P solo prima settimana assoluta; cambio settimana
  editor/cliente/PDF coerente.
- Prove PC: editor e anteprima cliente stessa settimana.

### 3. Blocco A — alimenti/Generatore

- Contenuto: database **1991 pulito** (scelta finale: niente +9),
  nomi `Alimento/tipo · Marca`, Zymil, oli 100 g, classificazioni,
  precisione mirata, AUTOMATICO bloccato senza target completo,
  categoria da alimento base, SALVA IN DATA stessa data MANUALE,
  validazione creati/web/barcode, ricerca marca+alimento.
- Scelte finali in questo blocco: TOTALE GIORNATA distacco 8 px
  (sticky 54 px, ancoraggio/tastiera invariati), striscia giorni
  radius 8, chip alimento radius 6, TARGET nuova programmazione
  senza macro riparte dalla prima riga senza ereditare ON/OFF.
- Prove telefono: Database conteggio 1991, ricerca “spaghetti
  barilla”, “tonno rio mare”, “zymil” (parzialmente scremato e
  scremato giusti); Generatore giorno AUTOMATICO → cambio giorno
  MANUALE; senza target AUTOMATICO non muove grammature; TOTALE
  ancorato a 8 px con tastiera aperta/chiusa; nuova programmazione
  senza macro non mostra OFF precedente.
- Prove PC: Database/Generatore larghezze e scorrimento senza
  tagli laterali.

### 4. Blocco D — notifiche, una alla volta (9 → 15 → 21)

Campanella intatta, percorsi separati, prova telefono dopo ognuna
(app aperta, background, chiusa/sloggata dove previsto). Mai due
percorsi insieme.

- **9 Promemoria prossimo check**: cambio ora prima/dopo invio,
  nessun duplicato, correttivo eliminato non ricreato.
- **15 Messaggio a tutti**: chiavi anti-duplicato persistenti;
  scelta finale: mancante diventato non attivo escluso, segnalato
  non raggiunto (pallino rosso 60 s), esito chiuso; fallito ancora
  attivo riprovabile con stessa chiave; nuovi approvati esclusi;
  testo cambiato = nuovo invio. Prova con account di prova, mai
  invio reale a tutti i clienti per test.
- **21 Minori notifiche**: numerino coach oltre 1000 paginato,
  profilo offline valido **7 giorni** (scelta finale), rotazione
  endpoint con mirror coach-20; numerino a campanella spenta
  invariato come già deciso.

### 5. Blocco E — minori e grafica scelte finali

- Contenuto minori: conteggi M/F/attivi fuori ricerca, compleanno
  scheda recente, Spuntino extra quota 0,10, striscia giorni tocchi
  rapidi/`pointercancel`, SALVA IN DATA mese visualizzato.
- Grafica scelta finale, tutta applicata in locale:
  - barra COACH variante B: sotto 390 px nowrap/gap 4/COACH 19 px,
    sotto 340 px tasti 30 px; telefono normale invariato
    (COACH 21 px, tasti 34 px, campanella intatta);
  - DATA/ORA pillole uguali 72 px, valori centrati sotto
    (ON/OFF/TARGET HOME invariati);
  - larghezze PC residue `100vw/50vw/99vw/94vw` → `dvw` ovunque;
  - focus tastiera PC visibile solo `:focus-visible` su cerchi
    MENÙ (doppio anello bianco+bordeaux) e ricerca unica
    (bordeaux); tocco/mouse invariati;
  - contatti sopra home indicator: padding unico
    `9px + safe-area-inset-bottom` ovunque, senza doppi padding;
  - angoli: contenuto Alimentazione 12→8, login card 12→16
    (striscia giorni/chip nel blocco A); eccezioni dichiarate
    checkbox radius 3 e pennello radius 12; pesi scritta invariati,
    600 non cambiato;
  - P cliente mostra Note generali precedenti come editor;
  - sesso mancante: tasto `—`, pop-up M e F entrambi, editor nessun
    pallino, Jackson-Pollock e MASSAGRASSA-RANGE fermi a `—`
    finché il coach sceglie M/F; conteggi già corretti.
- Prove telefono normale: barra COACH, MENÙ DATA/ORA, contatti,
  HOME Alimentazione, login identici salvo angoli scelti; P cliente
  con Note generali; cliente senza sesso tasto `—` e scelta M/F.
- Prove telefono stretto (o finestra ridotta): barra COACH una
  riga a 360 px e tasti 30 px sotto 340 px, calendario/promemoria
  non coperti.
- Prove PC: scrollbar classica senza spostamenti/tagli di fasce,
  gradienti, menu e pop-up P; Tab su cerchi MENÙ e ricerca mostra
  focus, click mouse non lascia anello permanente.

## Checkpoint e limiti

- Nuovo checkpoint solo dopo conferma telefono/PC di Vincenzo di
  una versione pubblicata: verificare il nuovo, poi eliminare
  PR #710; mai due checkpoint attivi affiancati. Archivio locale
  allineato in posto, mai copie affiancate.
- `npm audit`: bloccato da policy registry 403, nessun bypass;
  `npm ci` segnala 2 vulnerabilità (1 alta, 1 critica) da
  riverificare quando l'audit è consentito.
- Schema consolidato: non eseguito su Postgres vuoto locale perché
  nella macchina non ci sono binari PostgreSQL/Docker e lo schema
  richiede oggetti Supabase (`auth.uid()`, `auth.jwt()`, ruoli
  `authenticated`/`service_role`): su Postgres vanilla servirebbero
  stub dedicati. Inventario statico e ordine di ripristino in
  `docs/ripristino-checkpoint.md`; prova su ambiente Supabase vuoto
  prima di qualsiasi ripristino vero.
