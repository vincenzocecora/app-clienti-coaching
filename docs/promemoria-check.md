# Promemoria check (modulo separato e cancellabile)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Aggiunto il 2026-12-18 come modulo isolato: non modifica campanella,
chat normale, schede o date prossimo check.

## Comportamento

- Cron Vercel orario su `GET /api/cron/promemoria-check`, protetto da
  `CRON_SECRET` (env Vercel Production, valore mai in chat/repo).
- Finestra vera in `lib/promemoria-check.js`: giorno prima del check,
  **09:00–11:59 Europe/Rome** (ora legale/solare gestita). Corse
  utili alle 9, 10 e 11 italiane; fuori finestra nessuna azione.
- Candidati: clienti **approved** il cui `prossimoCheck` della scheda
  più recente per data programmazione (non cestinata) è domani, con
  ora valida `HH:MM`. Senza ora valida nessun promemoria, perché il
  testo esatto la richiede.
- Messaggio in chat **sempre**, anche campanella disattivata o push
  non configurata. Testo esatto:

  `Ciao {primo nome}! Ti ricordo l'appuntamento per il check di domani {gg-mm-aaaa} | {hh:mm}. Conferma il tuo appuntamento quì in chat. 💪🏻`

- In chat cliente nome, data e ora sono **grassetto bordeaux**
  `#4d0000`, testo semplice mai link blu (componente
  `TestoMessaggioChat`, `format-detection` disattivata in layout).
  Nel pannello coach, su fondo bordeaux, l'evidenziazione è rosa
  chiarissimo per restare leggibile.
- Banner push solo con **campanella attiva**, tramite
  `inviaPushCliente` esistente: titolo `Promemoria check`, corpo il
  testo esatto, tag anti-duplicato per cliente+data.
- Anti-duplicati: tabella dedicata `promemoria_check_log`
  (unique cliente+data e unique chiave) + chiave idempotenza unica
  sul messaggio. Corse parallele/retry non creano un secondo
  messaggio; le corse delle 10 e 11 riprovano **solo il banner** se
  non ancora consegnato (es. campanella attivata dopo le 9). Stesso
  tag: un banner già arrivato viene sostituito, non duplicato.
- Se il coach elimina il messaggio promemoria, non viene ricreato.
  Se data/ora cambiano dopo l'invio, il messaggio già in chat resta
  quello inviato; una nuova data di check riceve il suo promemoria
  il giorno prima. Check inserito dopo le 11:59 del giorno prima:
  nessun promemoria (finestra chiusa).

## Deploy

1. Migrazione `supabase/migrations-storiche/20261218_promemoria_check_separato.sql`
   in Supabase SQL Editor, prima del deploy. Idempotente.
2. Env Vercel Production: `CRON_SECRET` (nuovo valore casuale lungo),
   oltre a VAPID/Supabase già presenti per la campanella.
3. Deploy con `vercel.json` che dichiara il cron orario.
4. Verifica: cliente di prova con check domani e ora, campanella
   attiva; alle 9 italiane messaggio in chat + banner app
   aperta/background/chiusa/logout; campanella disattivata = solo
   chat; seconda corsa nella finestra = nessun duplicato.

## Rimozione completa

1. Togliere `crons` da `vercel.json` e rimuovere `CRON_SECRET` da
   Vercel.
2. Eliminare `app/api/cron/promemoria-check/route.js`,
   `lib/promemoria-check.js`, `lib/promemoria-check-testo.js`,
   `components/TestoMessaggioChat.js`,
   `scripts/test-promemoria-check.mjs`, questo file e la migrazione
   dal repo; in `app/cliente/page.js` e `app/coach/page.js`
   ripristinare `{testo}`/`{m.testo}`/`{msg.testo}`/`{n.testo}` al
   posto del componente.
3. In Supabase:

   ```sql
   drop function if exists public.promemoria_check_candidati(date);
   drop table if exists public.promemoria_check_log;
   -- facoltativo, solo per cancellare anche i messaggi già inviati:
   -- delete from public.messaggi
   -- where chiave_idempotenza like 'promemoria-check:%';
   ```

Campanella e chat normale continuano a funzionare identiche.
