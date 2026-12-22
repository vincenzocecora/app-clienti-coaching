# Push fine recupero timer Allenamento (modulo separato e cancellabile)

Aggiunto il 2026-12-22 (punto 21 ordine unico): non modifica
campanella, chat, numerino, promemoria check/peso, notifica coach
check 20 o nuova programmazione. Percorso proprio: tabella, rotta
programmazione, cron e log separati; la consegna usa i dispositivi
campanella già attivi dell'account.

## Comportamento

- Avvio/ripresa timer (rotelle minuti 0-10 invariate): il client
  programma sul server la scadenza (`POST
  /api/timer-allenamento/notifica`, chiave idempotenza per avvio,
  una riga attiva per account+dispositivo in
  `notifica_timer_allenamento`).
- Cron Vercel ogni minuto su
  `GET /api/cron/notifica-timer-allenamento` (stesso `CRON_SECRET`):
  prenota i timer in scadenza entro 65 secondi e aspetta fino alla
  scadenza esatta prima di inviare, così la push arriva a fine
  recupero e non fino a un minuto dopo. Claim atomico anti-doppioni
  tra giri sovrapposti; un giro saltato invia comunque entro 2
  minuti dalla scadenza, oltre la riga si marca `scaduta`.
- Testo: titolo **Fine recupero**, corpo **Il timer è scaduto: è
  ora della prossima serie.** Tag unico per avvio, TTL 180s,
  numerino mai incluso/toccato. Campanella spenta o permesso
  negato: nessuna push, come gli altri banner.
- Pausa, reset e cambio impostazione **prima della scadenza**
  annullano la riga; il cron rilegge lo stato subito prima
  dell'invio, anche dopo l'attesa. Pausa sul finito già scaduto
  non annulla la push dovuta.
- Push+banner sempre: reload durante il countdown riprogramma i
  beep alla scadenza salvata, di nuovo a primo tocco/tasto e a
  ritorno visibile/focus. A scadenza push/banner di sistema
  arriva comunque anche se i beep in app suonano (nessuna ack
  `suonato-in-app` la ferma); una sola push, tag unico.
- Pausa mentre il finito suona/lampeggia: silenzia suono/flash e
  il pop-up resta visibile sull'ultimo countdown selezionato
  (es. 01:30), pronto a ripartire con play; non 00:00.
- Push fallita per errore transitorio (rete/429/5xx): una riprova
  dopo 5s nello stesso giro cron, poi `fallita` con esito salvato.

## Limiti iOS/PWA

- Con app chiusa il suono è quello della notifica di sistema, non
  i beep WebAudio: serve campanella attiva e permesso notifiche
  sull'app installata in Home.
- Reload senza gesto utente: iOS può tenere l'AudioContext
  sospeso e il beep in app può non partire finché non si tocca lo
  schermo; push/banner arriva comunque.
- Beep in app e banner di sistema possono coincidere a scadenza:
  è il comportamento richiesto (push+banner), non una doppia push.
  iOS decide presentazione/suono del banner secondo permesso,
  campanella attiva, app in primo piano o chiusa e impostazioni
  notifiche: con app aperta il banner può essere meno visibile
  o silenzioso rispetto ad app chiusa.
- Il cron Vercel può partire con qualche secondo di ritardo:
  scadenza già passata da pochi secondi = push immediata al giro
  utile, dentro la grace di 2 minuti.

## Setup

1. Eseguire in Supabase > SQL Editor
   `supabase/migrations/20261222_notifica_timer_allenamento.sql`
   **prima** del deploy (tabella, RLS righe proprie, GRANT
   espliciti `authenticated` e `service_role`).
2. Deploy con `vercel.json` che dichiara anche il cron
   `/api/cron/notifica-timer-allenamento` ogni minuto.
3. Prova telefono: campanella attiva, timer 1 minuto, chiudere
   l'app: a scadenza deve arrivare **Fine recupero**. Ripetere con
   pausa prima della scadenza (nessuna push), con app aperta
   (beep in app più push/banner) e pausa sul finito (pop-up
   visibile sull'ultimo countdown selezionato).

## Rimozione

1. Togliere da `vercel.json` solo il cron
   `/api/cron/notifica-timer-allenamento`.
2. Eliminare `app/api/cron/notifica-timer-allenamento/`,
   `app/api/timer-allenamento/`, `lib/notifica-timer-allenamento.js`,
   `lib/notifica-timer-allenamento-client.js` e il suo avvio in
   `components/TimerAllenamento.js`, questo documento e i test
   dedicati.
3. `drop table if exists public.notifica_timer_allenamento;`
