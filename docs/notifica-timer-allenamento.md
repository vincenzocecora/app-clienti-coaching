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
  prenota i timer in scadenza entro 65 secondi, aspetta scadenza
  + finestra ack foreground di 4 secondi e decide atomicamente
  ack vs invio prima di chiamare la push. Claim atomico anti-doppioni
  tra giri sovrapposti; un giro saltato invia comunque entro 2
  minuti dalla scadenza, oltre la riga si marca `scaduta`.
- Testo: titolo **Fine recupero**, corpo **Il timer è scaduto: è
  ora della prossima serie.** Tag unico per avvio, TTL 180s,
  numerino mai incluso/toccato. Campanella spenta o permesso
  negato: nessuna push, come gli altri banner.
- Pausa, reset e cambio impostazione **prima della scadenza**
  annullano la riga. Pausa background sul finito già scaduto non
  annulla la push dovuta; pausa dopo ack foreground non la riapre.
- **App aperta in primo piano** a scadenza, pop-up o sezione
  Allenamento: suona soltanto in app, ack dedicata `suonato`
  chiude la riga `suonato-in-app`, nessun push/banner. Ack solo
  se scadenza osservata puntuale con `visibilityState: visible`
  e suono davvero partito; ritorno da background dopo scadenza
  non ack-a la push dovuta.
- **App in background/sospesa:** nessuna ack, push+banner dopo la
  finestra ack di 4 secondi. App chiusa non è un requisito.
- Reload durante il countdown riprogramma i beep alla scadenza
  salvata, di nuovo a primo tocco/tasto e a ritorno visibile.
- Pausa mentre il finito suona/lampeggia: silenzia suono/flash e
  il pop-up resta visibile sull'ultimo countdown selezionato
  (es. 01:30), pronto a ripartire con play; non 00:00.
- Push fallita per errore transitorio (rete/429/5xx): una riprova
  dopo 5s nello stesso giro cron, poi `fallita` con esito salvato.

## Limiti iOS/PWA

- In background il suono è quello della notifica di sistema, non
  i beep WebAudio: serve campanella attiva e permesso notifiche
  sull'app installata in Home. App chiusa non è un requisito.
- Reload senza gesto utente: iOS può tenere l'AudioContext
  sospeso e il beep in app può non partire finché non si tocca lo
  schermo; senza suono in app nessuna ack, push/banner fa fallback.
- Race ack/cron: finestra ack 4s + transizione atomica
  `invio -> inviata` prima della chiamata push. Se ack arriva
  oltre finestra o rete la ritarda oltre decisione cron, banner
  può ancora arrivare una volta.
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
3. Prova telefono: campanella attiva, timer 1 minuto in
   background: deve arrivare **Fine recupero**. Ripetere con app
   aperta pop-up e Allenamento (solo beep, nessun banner), pausa
   prima della scadenza (nessuna push) e pausa sul finito
   (pop-up visibile sull'ultimo countdown selezionato).

## Rimozione

1. Togliere da `vercel.json` solo il cron
   `/api/cron/notifica-timer-allenamento`.
2. Eliminare `app/api/cron/notifica-timer-allenamento/`,
   `app/api/timer-allenamento/`, `lib/notifica-timer-allenamento.js`,
   `lib/notifica-timer-allenamento-client.js` e il suo avvio in
   `components/TimerAllenamento.js`, questo documento e i test
   dedicati.
3. `drop table if exists public.notifica_timer_allenamento;`
