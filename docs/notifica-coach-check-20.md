# Notifica coach 20 minuti prima del check (modulo separato)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Aggiunta il 2026-12-19 come modulo isolato e cancellabile: non
modifica campanella, chat, schede, calendario, promemoria check
cliente o promemoria peso.

## Comportamento

- Cron Vercel **ogni minuto** su
  `GET /api/cron/notifica-coach-check-20`, protetto dallo stesso
  `CRON_SECRET` (env Vercel Production, valore mai in chat/repo).
- Niente cache sulle letture del modulo: cron e ripiego pannello
  usano il client dedicato
  `lib/notifica-coach-check-20-admin.js`, che forza
  `cache: 'no-store'` su ogni fetch Supabase. Next.js 14 altrimenti
  può riusare dalla Data Cache la prima risposta GET con la stessa
  query (appuntamenti manuali, profili, log, dispositivi) e non
  vedere un check appena inserito. Le rotte dichiarano anche
  `fetchCache = 'force-no-store'`, `revalidate = 0` e rispondono
  con `Cache-Control: no-store, max-age=0`. Il client admin
  condiviso e le altre notifiche restano invariati.
- Ripiego pannello (2026-12-19, dopo prova senza banner): il
  pannello coach aperto chiama in silenzio
  `POST /api/coach/notifica-check-20` all'apertura e ogni
  60 secondi (`lib/notifica-coach-check-20-client.js`, solo coach
  approvato autenticato), eseguendo la stessa corsa separata.
  Anti-duplicati nel log dedicato: cron e pannello insieme non
  duplicano mai. Nessun avviso dentro l'app: solo banner push.
  Nei log Vercel ogni corsa riporta conteggi e motivi di mancata
  consegna (es. `nessuna-subscription-attiva`), senza nomi/orari.
  TTL push limitato ai minuti rimanenti fino al check.
- Finestra vera in `lib/notifica-coach-check-20.js`: il primo
  tentativo parte alla **prima corsa utile da 20 minuti prima**
  del check in poi (0 < minuti <= 20), **Europe/Rome** (ora
  legale/solare gestita, anche check dopo mezzanotte).
- Appuntamenti letti con la stessa fonte del calendario coach
  (RPC `notifica_coach_check_20_candidati`):
  - `prossimoCheck` della scheda più recente non cestinata, se ha
    data valida (ora non valida = nessun avviso);
  - altrimenti appuntamento solo-calendario del cliente
    registrato (approvato, disattivato o in attesa, mai cestinato);
  - nome manuale non registrato presente solo in calendario
    (persona non presente tra attivi/disattivati): avviso come
    per tutti, anche se la riga conserva `nome_calendario` dopo
    un'associazione a un profilo poi cestinato; orario
    normalizzato `HH:MM` in RPC.
  - Ripiego candidati manuali (2026-12-19 sera, appuntamento
    "Prova test" presente ma candidati 0): le righe con
    `nome_calendario` vengono anche lette **direttamente** da
    `appuntamenti_calendario_coach` e unite ai candidati RPC con
    dedupe soggetto+data+ora e normalizzazione data/ora in JS.
    RPC vecchia, lenta o in errore non azzera più i nomi manuali.
    Nei log ogni corsa riporta `candidatiRpc`,
    `candidatiManualiDiretti` e `candidatiGrezzi` (solo conteggi)
    per distinguere subito fonte vuota e filtro finestra.
- Solo **notifica push** sullo schermo e nella barra notifiche
  del telefono, agli account coach approvati con campanella
  attiva. Rifatta per **app chiusa e sloggato** (2026-12-19
  sera): la subscription coach viene specchiata nella tabella
  dedicata `notifica_coach_check_20_dispositivi` a ogni
  attivazione/scelta dalla campanella coach
  (`lib/notifica-coach-check-20-dispositivi.js`) e il cron legge
  **solo quella**. Nella tabella condivisa
  `notifiche_dispositivi` un unico endpoint per telefono viene
  riassegnato all'ultimo account sincronizzato: logout seguito da
  altro account poteva cancellare la riga coach e lasciare il
  cron senza destinatario. La riga dedicata non viene toccata da
  logout, chiusura app o cambio account; spegnere la campanella
  coach la spegne, la rotazione subscription dal service worker
  la aggiorna anche ad app chiusa. Nessun messaggio in chat e
  nessun avviso dentro l'app. Contenuto:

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
- Appuntamento inserito o spostato già dentro i 20 minuti
  (anche nome manuale di prova) o corsa cron saltata/ritardata:
  l'avviso parte **alla prima corsa successiva**, comunque prima
  del check; anti-duplicati nel log, mai dopo l'ora del check.
  Appuntamento spostato a un nuovo orario dopo un avviso già
  consegnato: nuovo avviso 20 minuti prima del nuovo orario.
  Appuntamento eliminato prima della finestra: nessun avviso.

## Deploy

1. Migrazioni
   `supabase/migrations-storiche/20261219_notifica_coach_check_20_separata.sql`,
   poi
   `supabase/migrations-storiche/20261219_notifica_coach_check_20_nome_manuale.sql`,
   `supabase/migrations-storiche/20261219_notifica_coach_check_20_riparazione.sql`
   e per ultima
   `supabase/migrations-storiche/20261219_notifica_coach_check_20_app_chiusa.sql`
   (tabella dispositivi dedicati + backfill immediato delle righe
   coach attuali: nessuna riattivazione campanella necessaria)
   in Supabase SQL Editor, prima del deploy. Idempotenti.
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
   `app/api/coach/notifica-check-20/route.js`, la chiamata
   `controllaNotificaCoachCheck20` in `app/coach/page.js`,
   `lib/notifica-coach-check-20-client.js`,
   `lib/notifica-coach-check-20-dispositivi.js`,
   `lib/notifica-coach-check-20-admin.js`, la chiamata
   `specchiaDispositivoCoachCheck20` in
   `app/api/coach/notifiche/route.js`, la chiamata
   `ruotaDispositivoCoachCheck20` in
   `app/api/cliente/notifiche-rotazione/route.js`,
   `lib/notifica-coach-check-20.js`,
   `scripts/test-notifica-coach-check-20.mjs`, questo file e la
   migrazione dal repo.
3. In Supabase:

   ```sql
   drop function if exists
     public.notifica_coach_check_20_candidati(date, date);
   drop table if exists public.notifica_coach_check_20_log;
   drop table if exists public.notifica_coach_check_20_dispositivi;
   ```

Campanella, chat, calendario, promemoria check cliente e
promemoria peso continuano a funzionare identici.
