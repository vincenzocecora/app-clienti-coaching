# Push fine recupero timer Allenamento (modulo separato e cancellabile)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Ricostruito il 2026-12-22 dopo ritardi background di 40-50s.
Causa vecchia architettura: cron ogni minuto che prenotava solo
scadenze entro 65s; un timer breve avviato dopo il giro cron
aspettava il minuto successivo, più finestra ack di 4s. Ora il
cron non detta più i tempi normali.

Non modifica campanella, chat, numerino, promemoria check/peso,
notifica coach check 20 o nuova programmazione. Percorso proprio:
tabella, rotta, waiter, cron recupero e log separati; la consegna
usa i dispositivi campanella già attivi dell'account.

## Architettura

- Avvio/ripresa timer (rotelle minuti 0-10 invariate): il client
  programma sul server la scadenza (`POST
  /api/timer-allenamento/notifica`, azione `programma`, chiave
  idempotenza per avvio, una riga attiva per account+dispositivo
  in `notifica_timer_allenamento`).
- Subito dopo apre una seconda POST autenticata `attendi`
  fire-and-forget, fuori dalla coda API serializzata (non blocca
  pausa/ack/altre richieste): la funzione server (waiter,
  `maxDuration = 720`, timer max 10min + margine) resta in attesa
  fino a scadenza + finestra ack foreground di 2s, controllando
  lo stato della riga (polling 5s lontano, 1s vicino).
- Decisione atomica `programmata/invio -> inviata` prima della
  chiamata push: ack foreground o annullamento già arrivati
  vincono e nessuna push parte; se vince l'invio, ack tardiva
  aggiorna zero righe. Waiter duplicati (reload, riprove, altra
  scheda) sono idempotenti: una sola push.
- Cron Vercel ogni minuto su
  `GET /api/cron/notifica-timer-allenamento` **solo recupero**:
  righe già dovute entro grace di 2 minuti che il waiter non ha
  inviato (funzione morta, richiesta mai partita, app chiusa).
  Non prenota scadenze future. Oltre grace la riga si marca
  `scaduta` senza push stantia.
- Testo: titolo **Fine recupero**, corpo **Il timer è scaduto: è
  ora della prossima serie.** Tag unico per avvio, TTL 180s,
  numerino mai incluso/toccato. Campanella spenta o permesso
  negato: nessuna push, come gli altri banner.
- Pausa, reset e cambio impostazione **prima della scadenza**
  annullano la riga e il waiter esce senza inviare. Pausa
  background sul finito già scaduto non annulla la push dovuta;
  pausa dopo ack foreground non la riapre. Riavvio immediato:
  nuova chiave/waiter, ack precedente pendente resta prioritaria
  e una precedente background dovuta non viene annullata.
- **App aperta in primo piano** a scadenza, pop-up o sezione
  Allenamento: suona soltanto in app, ack dedicata `suonato`
  chiude la riga `suonato-in-app`, nessun push/banner. Ack solo
  se scadenza osservata puntuale con `visibilityState: visible`
  e suono davvero partito; ritorno da background dopo scadenza
  non ack-a la push dovuta.
- **App in background/sospesa:** nessuna ack, push+banner circa
  2s dopo la scadenza più trasporto push. App chiusa non è un
  requisito: se la richiesta waiter sopravvive arriva puntuale,
  altrimenti cron recupero entro grace.
- Reload durante il countdown: programmazione riconfermata con
  stessa chiave e waiter riaperto idempotente; beep riprogrammati
  alla scadenza salvata.
- Pausa mentre il finito suona/lampeggia: silenzia suono/flash e
  il pop-up resta visibile sull'ultimo countdown selezionato
  (es. 01:30), pronto a ripartire con play; non 00:00.
- Push fallita per errore transitorio (rete/429/5xx): una riprova
  dopo 2s nello stesso waiter/recupero, poi `fallita` con esito.

## Limiti Vercel/iOS/PWA

- Waiter = una funzione server aperta fino a ~11 minuti per timer
  attivo: serve piano con `maxDuration` almeno 720s (Pro). Su
  piani con tetto inferiore la funzione muore prima della
  scadenza e resta solo cron recupero entro grace.
- `@vercel/functions/waitUntil` non è installato: si usa la
  seconda POST `attendi` autenticata. Se il telefono chiude
  l'app e iOS/Vercel terminano la richiesta, il waiter muore e
  il cron recupero invia al giro successivo entro grace: app
  chiusa puntuale non è garantita, background sì finché la
  richiesta resta viva lato server.
- In background il suono è quello della notifica di sistema, non
  i beep WebAudio: serve campanella attiva e permesso notifiche
  sull'app installata in Home.
- Reload senza gesto utente: iOS può tenere l'AudioContext
  sospeso e il beep in app può non partire finché non si tocca lo
  schermo; senza suono in app nessuna ack, push/banner fa fallback.
- Race ack/waiter: finestra ack 2s + transizione atomica prima
  della push. Ack ritardata oltre finestra dalla rete può ancora
  far arrivare un banner una volta.
- Trasporto push Apple può aggiungere qualche secondo non
  controllabile dal server.

## Setup

1. Eseguire in Supabase > SQL Editor
   `supabase/migrations-storiche/20261222_notifica_timer_allenamento.sql`
   **prima** del deploy (tabella, RLS righe proprie, GRANT
   espliciti `authenticated` e `service_role`). Nessuna nuova
   migrazione per il waiter: stessa tabella/stati.
2. Deploy con `vercel.json` che dichiara anche il cron recupero
   `/api/cron/notifica-timer-allenamento` ogni minuto.
3. Prova telefono: campanella attiva, timer breve in background
   avviato subito dopo un minuto pieno: **Fine recupero** entro
   pochi secondi dalla scadenza. Ripetere app aperta pop-up e
   Allenamento (solo beep, nessun banner), pausa prima della
   scadenza (nessuna push), pausa sul finito.

## Rimozione

1. Togliere da `vercel.json` solo il cron
   `/api/cron/notifica-timer-allenamento`.
2. Eliminare `app/api/cron/notifica-timer-allenamento/`,
   `app/api/timer-allenamento/`, `lib/notifica-timer-allenamento.js`,
   `lib/notifica-timer-allenamento-client.js` e il suo avvio in
   `components/TimerAllenamento.js`, questo documento e i test
   dedicati.
3. `drop table if exists public.notifica_timer_allenamento;`
