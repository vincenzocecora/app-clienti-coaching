# Notifiche push/banner campanella — sistema da zero

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Ricostruito il 2026-12-18 dopo consegna zero ripetuta. Architettura
semplice, un solo percorso per ogni cosa:

- **Una tabella**: `notifiche_dispositivi`
  (`cliente_id`, `dispositivo_id`, `attive`, `endpoint`, `p256dh`,
  `auth`). Scelta account+dispositivo ed endpoint stanno insieme:
  una vecchia preferenza non può più bloccare un endpoint attivo.
  Disattivare cancella l'endpoint (invariante SQL): nessun banner
  da una riga disattivata.
- **Chiave pubblica sempre dal server**: la campanella la riceve da
  `POST /api/cliente/notifiche {azione:'stato'}`. Il bundle client
  non usa più `NEXT_PUBLIC_VAPID_PUBLIC_KEY` per subscribe: bundle
  vecchio e server non possono usare chiavi diverse.
- **Subscription fresca a ogni attivazione esplicita**: la vecchia
  viene disiscritta e ricreata con la chiave server corrente.
  Endpoint rifiutato dal push service (401/403/404/410): endpoint
  cancellato, scelta conservata, ricreazione alla prossima apertura.
- **Client server**: rotte notifiche cliente usano il client admin
  dopo verifica token+profilo. Invio messaggio coach: admin prima,
  client coach autenticato come ripiego se la lettura dispositivi
  admin fallisce (policy coach su `notifiche_dispositivi`,
  migrazione `20261218_messaggio_coach_push.sql` da eseguire prima
  del deploy). Messaggio salvato in chat anche se la push fallisce;
  pannello riprova da solo rete/500/503 e attende l'invio in corso
  con la stessa chiave idempotenza, senza duplicare.
- **Scelta persistente**: server + telefono (localStorage per
  account, non cancellata al logout). Primo paint dalla scelta
  locale: attiva subito, nessun flash disattivate. Banner anche
  app aperta, background, chiusa e da sloggato.
- **SI/NO una volta**: primo accesso assoluto o primo dopo
  riapprovazione da disattivato. Lease server 10 minuti, consumo
  atomico alla risposta. Testo campanella senza promemoria.
- **Intestazione**: titolo contestuale "Nuovo messaggio dal coach";
  nome Home/manifest `VINCENZO CECORA APP COACHING` (iOS aggiunge
  "from <nome Home>": mai il nome app come titolo, niente doppione).
- **Promemoria check separato**: modulo isolato e cancellabile
  (`docs/promemoria-check.md`), cron orario con finestra
  09:00-11:59 Europe/Rome e `CRON_SECRET`. Non modifica la
  campanella: chat sempre, banner solo con campanella attiva.

## Caratteristiche campanella

Home cliente, destra di Aggiorna. Bounce al tocco. Attiva: normale,
opacità piena. Disattiva: sbarrata, 35% inclusi bordi. Piccolo
pop-up sul posto: sfondo bordeaux `#4d0000`, testo/bordo grigio
chiaro `#d3d3d3`, "notifiche attivate" / "notifiche disattivate".

## Setup / deploy

1. **Migrazione prima del deploy**:
   `supabase/migrations-storiche/20261218_notifiche_da_zero.sql` in Supabase
   SQL Editor. Cancella `push_subscriptions` e
   `preferenze_notifiche` con tutte le vecchie subscription/scelte,
   crea `notifiche_dispositivi`, RLS, GRANT authenticated +
   service_role, trigger guardia e spegnimento su disattivazione.
   Idempotente.
2. **Env Vercel Production** (valori mai in chat/repo):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` (pubblica)
   - `VAPID_PRIVATE_KEY` (solo server)
   - `VAPID_SUBJECT=mailto:vcecora@gmail.com`
   - `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_URL`,
     `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   Generare VAPID una sola volta: `npx web-push generate-vapid-keys`.
   Non rigenerare dopo: le subscription esistenti morirebbero
   (verrebbero ricreate alla riapertura, ma non serve il rischio).
   Coppia non corrispondente = attivazione bloccata con motivo
   visibile e motivo nel pannello coach, mai falso "attivate".
3. **iPhone**: notifiche web solo da app aggiunta alla schermata
   Home, iOS 16.4+. In Safari tab la campanella spiega di aggiungere
   alla Home. Copie Home vecchie: rimuovere e riaggiungere per nome
   esatto maiuscolo, poi riattivare la campanella.
4. **Verifica telefono** (decisiva): campanella normale piena
   subito a refresh/ingresso/ritorno home; messaggio coach con
   banner app aperta, background, chiusa, dopo logout;
   disattivazione sbarrata 35% e nessun banner; rientro scelta
   conservata; nessun SI/NO ripetuto.
5. **Diagnosi consegna zero**: pannello coach mostra il motivo
   (`nessuna-subscription-attiva`, `vapid-*`, `push-service-<stato>`,
   `errore-lettura-subscription`). In Supabase controllare la riga
   `notifiche_dispositivi`: `attive=true`, endpoint presente,
   `ultimo_errore` vuoto e `ultimo_invio_at` recente dopo la prova.
   Log Vercel di `/api/coach/messaggio`: solo stati HTTP, mai
   endpoint/chiavi.

## Campanella coach (messaggi, peso, feedback macro)

Stessa campanella nella barra del pannello coach (altezza 34 come
gli altri tasti), stessa tabella/scelta persistente del cliente:
`POST /api/coach/notifiche` (stato/attiva/scelta, niente SI/NO).
Banner per: messaggio chat del cliente, peso inviato, feedback
macro nuovo. Titoli contestuali con nome cliente ("Nuovo messaggio
— Mario", "Nuovo peso — Mario", "Feedback macro — Mario"), url
`/coach`, mai nome app come titolo.

Percorso evento: il cliente salva prima l'evento (chat/peso nella
home, feedback macro con id proprio nella scheda, anche offline in
coda), poi chiama `POST /api/cliente/notifica-coach`, che verifica
esistenza e proprietà sul server e consegna con `inviaPushAccount`
agli account coach approvati. Log `notifiche_coach_log` con chiave
unica per evento: retry/coda/doppio salvataggio non duplicano.
Campanella coach spenta = nessun banner e nessun retry; errore
transitorio = 503 e il cliente accoda (`notifica-coach` in coda
offline, rimandata in fondo senza bloccare le modifiche dati).

Migrazione prima del deploy:
`supabase/migrations-storiche/20261218_notifiche_coach.sql` (guardia/trigger/
policy coach, log, GRANT). Senza, il trigger profilo spegnerebbe
le subscription coach e la guardia le rifiuterebbe.

Stesso telefono, due account: una sola subscription per browser,
quindi sul dispositivo vale l'ultimo account che ha sincronizzato
la campanella attiva; dispositivi diversi possono ricevere uno le
notifiche cliente e l'altro quelle coach. Verifica telefono/PC:
attiva campanella coach, cliente invia messaggio/peso/feedback,
banner con app aperta/background/chiusa/logout; disattiva e
ripeti (nessun banner); riattiva e controlla nessun doppione.

## Notifica nuovo cliente da approvare

Percorso separato e rimovibile (`docs/notifica-nuovo-cliente.md`):
alla registrazione con profilo `pending`, banner agli account coach
approvati con campanella attiva, url `/coach`, titolo con nome e
cognome. Log dedicato anti-duplicati: non parte a ogni accesso, solo
alla registrazione. Campanella coach spenta = nessun banner;
registrazione mai bloccata dalla notifica.

## Audit 2026-12-18

Prima del deploy dell'audit eseguire in Supabase SQL Editor
`supabase/migrations-storiche/20261218_audit_notifiche.sql`: guardie trigger
senza bypass `current_user`, colonna terminale
`notifiche_coach_log.completata_at`, SI/NO riproposto anche dopo
ripristino da Cestino e risposta solo entro il lease. La rotta
notifica-coach seleziona `completata_at`, quindi la migrazione deve
precedere il deploy.
