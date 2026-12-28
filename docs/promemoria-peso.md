# Promemoria peso (modulo separato e cancellabile)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Aggiunto il 2026-12-19 come modulo isolato: non modifica campanella,
chat normale, schede o promemoria check.

## Comportamento

- Nel pannello coach, a destra del pulsante calendario nella barra
  COACH, pulsante con logo bilancia: da aperto fondo bordeaux con
  bordo e logo bianchi (come il calendario), da chiuso bianco con
  logo bordeaux. Tendina e selezione giorno/orario restano dopo
  aggiornamento pagina/pull-refresh finché la tendina è aperta
  (sessionStorage).
- Tendina **Promemoria peso**: giorni della settimana in elenco,
  vicino a ogni giorno rotella con **6:00 · 14:00 · 20:00** (click
  sull'orario, frecce laterali o swipe orizzontale). Combinazione
  selezionata evidenziata in bordeaux; sotto solo la barra
  "Seleziona cliente attivo" con tasto **+** (nessuna dicitura
  sopra) e l'elenco delle persone impostate per quel giorno e
  quell'orario, con conteggio.
- La **×** di rimozione apre un piccolo pop-up sul posto ancorato
  alla ×, come per rimuovere un appuntamento dal calendario:
  "Rimuovere dal promemoria?", nome, giorno e orario,
  **Annulla/Rimuovi**, posizione fissa oltre il riquadro (verso
  l'alto se sotto non c'è spazio), nessun rigo sotto.
- Nessun blocco "messaggio inviato al cliente" nel pannello: il
  messaggio è automatico nel giorno e all'ora selezionati.
- Cron Vercel ogni 15 minuti su `GET /api/cron/promemoria-peso`,
  protetto dallo stesso `CRON_SECRET` (env Vercel Production,
  valore mai in chat/repo). Finestra vera in
  `lib/promemoria-peso.js`: solo l'ora scelta
  (**06:00–06:59, 14:00–14:59, 20:00–20:59 Europe/Rome**, ora
  legale/solare gestita), una volta a settimana per combinazione.
  Le corse successive nella stessa ora riprovano **solo il banner**
  se non consegnato; fuori da quell'ora nessuna azione (assegnazione
  creata dopo l'ora scelta: primo invio la settimana dopo; creata
  dentro l'ora scelta: invio alla corsa successiva entro l'ora).
- Candidati: clienti **approved** impostati per quel giorno/ora
  (RPC `promemoria_peso_candidati`). Disattivati, in attesa o
  cestinati non lo ricevono finché non tornano attivi.
- Messaggio in chat **sempre**, anche campanella disattivata o push
  non configurata. Testo esatto:

  `Ricordati di inviarmi il PESO nella sezione ANDAMENTO PESO ⚖️`

- In chat cliente **PESO** e **ANDAMENTO PESO** sono maiuscolo,
  grassetto e bordeaux `#4d0000`, testo semplice mai link
  (componente `TestoMessaggioChat`). Nel pannello coach, su fondo
  bordeaux, l'evidenziazione è rosa chiarissimo per restare
  leggibile, come il promemoria check.
- Banner push solo con **campanella attiva**, tramite
  `inviaPushCliente` esistente: titolo `Promemoria peso`, corpo il
  testo esatto, tag anti-duplicato per cliente+data+ora.
- Anti-duplicati: tabella dedicata `promemoria_peso_log` (unique
  cliente+data+ora e unique chiave) + chiave idempotenza unica sul
  messaggio. Corse parallele/retry non creano un secondo messaggio.
  Se il coach elimina il messaggio promemoria, non viene ricreato
  quella settimana.

## Deploy

1. Migrazione `supabase/migrations-storiche/20261219_promemoria_peso_separato.sql`
   in Supabase SQL Editor, prima del deploy. Idempotente.
2. Env Vercel Production: `CRON_SECRET` già presente per il
   promemoria check, oltre a VAPID/Supabase per la campanella.
3. Deploy con `vercel.json` che dichiara anche il cron
   promemoria-peso ogni 15 minuti.
4. Verifica: cliente di prova impostato nel giorno/ora correnti,
   campanella attiva; entro l'ora messaggio in chat + banner app
   aperta/background/chiusa/logout; campanella disattivata = solo
   chat; seconda corsa nella stessa ora = nessun duplicato.

## Rimozione completa

1. Togliere da `vercel.json` solo il cron `/api/cron/promemoria-peso`
   (il `CRON_SECRET` resta per il promemoria check).
2. Eliminare `app/api/cron/promemoria-peso/route.js`,
   `lib/promemoria-peso.js`, `lib/promemoria-peso-testo.js`,
   `components/PromemoriaPesoCoach.js`,
   `scripts/test-promemoria-peso.mjs`, questo file e la migrazione
   dal repo; in `app/coach/page.js` togliere pulsante bilancia,
   stato/caricamento/handler promemoria peso; in
   `components/TestoMessaggioChat.js` togliere il ramo peso.
3. In Supabase:

   ```sql
   drop function if exists public.promemoria_peso_candidati(smallint, text);
   drop table if exists public.promemoria_peso_log;
   drop table if exists public.promemoria_peso_clienti;
   -- facoltativo, solo per cancellare anche i messaggi già inviati:
   -- delete from public.messaggi
   -- where chiave_idempotenza like 'promemoria-peso:%';
   ```

Campanella, chat normale e promemoria check continuano a funzionare
identici.
