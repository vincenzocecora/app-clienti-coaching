# Notifica coach nuovo cliente (modulo separato e rimovibile)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Aggiunto il 2026-12-18 come percorso isolato: non modifica chat,
peso, feedback macro, promemoria check o campanella.

## Comportamento

- Dopo la registrazione riuscita e la creazione del profilo
  `cliente` con stato `pending`, `app/registrati/page.js` chiama
  `avvisaCoachNuovoCliente` (`lib/notifica-nuovo-cliente-client.js`)
  prima del passaggio alla schermata di attesa.
- La chiamata va a `POST /api/registrazione/notifica-nuovo-cliente`
  con il bearer token del nuovo cliente. Il server verifica token,
  ruolo `cliente` e stato `pending`; nome ed email arrivano dal
  profilo verificato, mai dal browser.
- Banner agli account coach approvati con campanella attiva, url
  `/coach`, titolo `Nuovo cliente — {nome e cognome}` e corpo
  `Richiesta di approvazione in attesa.`
- Anti-duplicati: tabella dedicata
  `notifiche_nuovo_cliente_log` con `cliente_id` unico. Retry di
  rete, doppio invio o chiamate concorrenti non duplicano il
  banner. Campanella coach spenta/nessun dispositivo attivo =
  esito definitivo senza retry; errore transitorio = 503 e il
  client riprova la sola notifica con scadenza complessiva di
  25 secondi.
- La notifica non blocca mai la registrazione: se non parte, il
  profilo pending resta creato e il cliente vede comunque la
  schermata di attesa approvazione. Nessun messaggio viene
  scritto in chat.

## Deploy

1. Migrazione
   `supabase/migrations-storiche/20261218_notifica_nuovo_cliente.sql` in
   Supabase SQL Editor, prima del deploy. Idempotente: crea solo
   il log dedicato, RLS senza policy authenticated/anon e GRANT
   espliciti `service_role`.
2. Deploy dei file del modulo e della pagina registrazione.
3. Verifica: campanella coach attiva, registrazione di un cliente
   di prova, banner con app aperta/background/chiusa/logout;
   campanella coach disattivata e nuova registrazione di prova =
   nessun banner e registrazione comunque riuscita; nessun
   doppione ricaricando o reinviando la registrazione.

## Rimozione completa

1. In `app/registrati/page.js` togliere import e chiamata
   `avvisaCoachNuovoCliente`.
2. Eliminare dal repo:
   `app/api/registrazione/notifica-nuovo-cliente/route.js`,
   `lib/notifica-nuovo-cliente.js`,
   `lib/notifica-nuovo-cliente-client.js`,
   `scripts/test-notifica-nuovo-cliente.mjs`, questo file e
   `supabase/migrations-storiche/20261218_notifica_nuovo_cliente.sql`;
   togliere il blocco tabella da `supabase/schema.sql`.
3. In Supabase:

   ```sql
   drop table if exists public.notifiche_nuovo_cliente_log;
   ```

Chat, peso, feedback macro, promemoria check e campanella
continuano a funzionare identici.
