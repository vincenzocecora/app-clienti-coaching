# Notifica coach 20 minuti prima del check (modulo separato)

Aggiunta il 2026-12-19 come modulo isolato e cancellabile: non
modifica campanella, chat, schede, calendario, promemoria check
cliente o promemoria peso.

## Comportamento

- Cron Vercel **ogni minuto** su
  `GET /api/cron/notifica-coach-check-20`, protetto dallo stesso
  `CRON_SECRET` (env Vercel Production, valore mai in chat/repo).
- Finestra vera in `lib/notifica-coach-check-20.js`: il primo
  tentativo parte solo nella corsa dei **20 minuti prima** del
  check (oltre 19 e fino a 20 minuti), **Europe/Rome** (ora
  legale/solare gestita, anche check dopo mezzanotte).
- Appuntamenti letti con la stessa fonte del calendario coach
  (RPC `notifica_coach_check_20_candidati`):
  - `prossimoCheck` della scheda più recente non cestinata, se ha
    data valida (ora non valida = nessun avviso);
  - altrimenti appuntamento solo-calendario del cliente
    registrato (approvato, disattivato o in attesa, mai cestinato);
  - nome manuale non registrato presente solo in calendario.
- Solo **notifica push** sullo schermo e nella barra notifiche
  del telefono, agli account coach approvati con campanella
  attiva, tramite `inviaPushAccount` esistente. Nessun messaggio
  in chat e nessun avviso dentro l'app. Contenuto:

  - titolo: `VINCENZO CECORA APP COACHING`
  - corpo: `{nome e cognome} · {hh:mm} · check`
  - tocco sul banner: apre `/coach`.

- Anti-duplicati: tabella dedicata
  `notifica_coach_check_20_log` (unique soggetto+data+ora e
  unique chiave). Un solo banner consegnato per appuntamento;
  corse parallele non duplicano.
- Se non consegnato (campanella spenta, nessun dispositivo, push
  fallita) riprova **ogni minuto fino all'ora del check**: se la
  campanella viene attivata in quel frattempo, il banner arriva
  comunque prima del check. Dopo l'ora del check nessuna azione.
- Appuntamento inserito o spostato quando mancano già 19 minuti
  o meno al check: **nessun avviso in ritardo**. Solo il retry di
  un tentativo già partito nella corsa dei 20 minuti può avvenire
  nei minuti successivi.
  Appuntamento spostato a un nuovo orario dopo un avviso già
  consegnato: nuovo avviso 20 minuti prima del nuovo orario.
  Appuntamento eliminato prima della finestra: nessun avviso.

## Deploy

1. Migrazione
   `supabase/migrations/20261219_notifica_coach_check_20_separata.sql`
   in Supabase SQL Editor, prima del deploy. Idempotente.
2. Env Vercel Production: `CRON_SECRET` già presente per gli
   altri promemoria, oltre a VAPID/Supabase per la campanella.
3. Deploy con `vercel.json` che dichiara anche il cron
   notifica-coach-check-20 ogni minuto.
4. Verifica: appuntamento di prova tra circa 20 minuti,
   campanella coach attiva; banner con nome e orario app aperta,
   background, chiusa e logout; corsa successiva = nessun
   duplicato; campanella spenta = nessun banner.

## Rimozione completa

1. Togliere da `vercel.json` solo il cron
   `/api/cron/notifica-coach-check-20` (il `CRON_SECRET` resta
   per gli altri promemoria).
2. Eliminare `app/api/cron/notifica-coach-check-20/route.js`,
   `lib/notifica-coach-check-20.js`,
   `scripts/test-notifica-coach-check-20.mjs`, questo file e la
   migrazione dal repo.
3. In Supabase:

   ```sql
   drop function if exists
     public.notifica_coach_check_20_candidati(date, date);
   drop table if exists public.notifica_coach_check_20_log;
   ```

Campanella, chat, calendario, promemoria check cliente e
promemoria peso continuano a funzionare identici.
