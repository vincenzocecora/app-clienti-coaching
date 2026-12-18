# Promemoria check + notifiche push/banner — setup

Cosa fa:

- **Promemoria in chat**: il giorno prima del prossimo check (ultima
  programmazione, come in home cliente), tra le 9:00 e le 11:59
  Europe/Rome, il cliente riceve una sola volta il messaggio coach
  «Ciao [nome], ti ricordo il check previsto domani, [data], alle
  [ora]. Vincenzo Cecora», non letto con anteprima fuori tendina.
  Niente doppioni se data/ora vengono spostate (log `promemoria_check`
  con chiave unica cliente+data, atomica anche tra run paralleli e
  nuove schede). Un nuovo check dopo quello precedente — anche
  settimanale/bisettimanale sulla stessa scheda — riceve il suo
  promemoria; uno spostamento deciso dopo la data originaria viene
  riavvisato con la nuova data. Se il banner push fallisce alle 9
  (o la campanella viene attivata dopo), i giri delle 10/11 ritentano
  solo la push, mai un secondo messaggio in chat.
- **Banner push**: campanella in home cliente in alto a destra vicino
  ad Aggiorna. Click con bounce, pop-up sul posto «notifiche attivate»
  / «notifiche disattivate», campanella sbarrata quando disattivate.
  Con notifiche attive arrivano banner ad app chiusa per promemoria
  check e nuovi messaggi del coach. Chi non attiva riceve comunque il
  messaggio in chat. Disattivate: campanella sbarrata semitrasparente
  (opacità circa 35%, bordi compresi); attive: piena come gli altri
  tasti.
- **Impostazione persistente account+dispositivo**: la scelta
  attive/disattivate è salvata sul server in `preferenze_notifiche`
  (cliente + id dispositivo casuale) e ricordata sul telefono
  (localStorage per cliente, non cancellata al logout). Logout e
  rientro ritrovano la stessa impostazione: «attive» ricrea/risalva
  la subscription e la campanella torna normale solo a salvataggio
  confermato; «disattivate» resta sbarrata e non si riattiva da sola;
  nessuna scelta resta sbarrata senza inventare un «disattivate».
  Cambio account sullo stesso telefono: ogni account ritrova la sua
  scelta, la subscription del browser viene riassegnata solo se
  quell'account ha scelto «attive». Errori transitori o permesso
  negato non ribaltano la scelta: icona sbarrata finché la
  subscription non è salvata, intento conservato e riprova al
  rientro. Il pop-up SI/NO resta una sola volta (primo accesso /
  dopo riattivazione) e la risposta NO salva «disattivate» anche
  senza subscription.
- **Riquadro SI/NO**: compare UNA SOLA VOLTA, al primo accesso
  assoluto in home da approvato, con «Attivare le notifiche?»,
  tasti SI / NO e il testo che spiega che si può farlo dopo dalla
  campana in alto a destra. Prima di mostrarlo il server consuma
  il flag `profiles.richiedi_notifiche` in modo atomico (azione
  `richiesta-iniziale`): refresh, accessi successivi e risposte
  non segnate non possono farlo ricomparire. Se il coach disattiva
  un account e poi lo riattiva, un trigger rimette il flag a true
  e la domanda viene riposta una sola volta al primo accesso
  successivo. I clienti già approvati e già entrati non lo vedono
  (la migrazione una-volta azzera anche i flag rimasti true con la
  vecchia versione).
- **Limiti reali**: iPhone solo con app aggiunta alla schermata Home
  (iOS 16.4+) e permesso concesso; Android da Chrome o app installata
  e permesso concesso.
- **Intestazione push**: nome app/Home esatto
  `VINCENZO CECORA APP COACHING` in manifest (`name`/`short_name`) e
  `apple-mobile-web-app-title`. iOS aggiunge da solo sotto il titolo
  la riga `from VINCENZO CECORA APP COACHING` (non modificabile per
  singolo messaggio), quindi i titoli payload sono contestuali
  («Nuovo messaggio dal coach», «Promemoria check») e non ripetono il
  nome app: niente doppione. Le copie gia aggiunte alla Home prima
  del cambio conservano il nome salvato all'installazione: per vedere
  nome/`from` in maiuscolo vanno rimosse e riaggiunte lasciando il
  nome proposto, poi la campanella va riattivata.

## Da fare prima/durante il caricamento online (in quest'ordine)

1. **Migrazioni Supabase**: eseguire in Supabase > SQL Editor
   (idempotenti) `supabase/migrations/20261218_promemoria_push.sql`
   (crea `push_subscriptions`, `promemoria_check`, aggiunge
   `messaggi.tipo` e `messaggi.chiave_promemoria`, policy RLS e
   GRANT `authenticated`) e
   `supabase/migrations/20261218_richiesta_notifiche.sql` (aggiunge
   `profiles.richiedi_notifiche` e il trigger che ripropone il
   riquadro SI/NO dopo riapprovazione da disattivato) e
   `supabase/migrations/20261218_richiesta_notifiche_una_volta.sql`
   (azzera i flag rimasti true a chi il riquadro lo ha già visto e
   ribadisce il trigger: il riquadro compare una sola volta) e
   `supabase/migrations/20261218_notifiche_grant_service_role.sql`
   (GRANT `service_role` sulle tabelle usate da rotte server/cron —
   service_role bypassa la RLS ma non i GRANT: senza, la rotta
   notifiche rispondeva «Verifica account non riuscita.» e la
   campanella restava sbarrata — più RPC atomica
   `consuma_richiesta_notifiche`). Il codice usa comunque prima il
   client dell'utente autenticato, quindi l'attivazione campanella
   funziona anche prima di questa migrazione; eseguirla comunque
   per cron promemoria e riassegnazione endpoint tra account, e
   `supabase/migrations/20261218_preferenza_notifiche_persistente.sql`
   (tabella `preferenze_notifiche` account+dispositivo con RLS e
   GRANT authenticated/service_role, allineamento iniziale dalle
   subscription esistenti). Senza quest'ultima il codice degrada a
   subscription + preferenza locale sul telefono, ma la scelta non
   è persistente sul server: eseguirla prima del deploy, e
   `supabase/migrations/20261218_notifiche_consegna.sql` (elimina le
   righe preferenza vecchie sullo stesso endpoint: una vecchia riga
   «disattivate» dell'allineamento iniziale poteva bloccare tutti i
   banner dopo la riattivazione, campanella attiva ma niente push;
   il codice usa comunque la riga più recente per endpoint e le
   allinea a ogni salvataggio) e
   `supabase/migrations/20261218_notifiche_consegna_zero.sql`
   (riallineamento policy/GRANT di `push_subscriptions` e
   `preferenze_notifiche` + indice endpoint: serve anche alla
   rotazione subscription dal service worker, che usa il client
   admin senza sessione).
2. **Chiavi VAPID** (una sola volta, non rigenerarle dopo: le
   subscription esistenti smetterebbero di funzionare):
   `npx web-push generate-vapid-keys`
3. **Variabili in Vercel** (Settings > Environment Variables, Production):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = chiave pubblica
   - `VAPID_PRIVATE_KEY` = chiave privata (solo server)
   - `VAPID_SUBJECT` = `mailto:vcecora@gmail.com`
   - `CRON_SECRET` = stringa lunga casuale (Vercel la invia al cron
     come `Authorization: Bearer …`; senza, la rotta risponde 401 e
     nessun promemoria parte)
   - Già presenti per l'app, verificare che ci siano anche in
     Production: `NEXT_PUBLIC_SUPABASE_URL`,
     `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
     (il cron usa la secret key: senza, risponde 500)
4. **Deploy**: `vercel.json` dichiara il cron orario
   `0 * * * *` su `/api/cron/promemoria-check`; la rotta agisce solo
   nella finestra 9–12 Europe/Rome (gestisce ora legale/solare).
5. **Prova telefono**: cliente nuovo approvato → primo accesso in
   home con riquadro SI/NO → SI attiva (permesso) / NO chiude senza
   attivare; refresh e secondo accesso: il riquadro NON ricompare
   mai più. Coach disattiva e riattiva lo stesso cliente → al suo
   primo accesso successivo il riquadro ricompare una sola volta,
   poi refresh/accessi successivi senza riquadro. Poi cliente con check domani → campanella
   attiva (permesso) → banner promemoria alle 9 e banner a un nuovo
   messaggio coach; campanella disattivata (sbarrata
   semitrasparente) → nessun banner, messaggio in chat comunque
   presente. Poi logout e rientro con campanella attiva → torna
   normale da sola, pop-up assente; logout e rientro con campanella
   disattivata → resta sbarrata semitrasparente, pop-up assente;
   refresh in entrambi i casi senza cambi di impostazione.

## Se i banner non arrivano (campanella attiva)

La consegna non dipende dallo stato dell'app: aperta, background,
chiusa e logout devono ricevere allo stesso modo, perché la
subscription è del dispositivo e l'invio è server -> push service
-> service worker. Se la consegna è zero in tutti gli stati, la
causa è in uno di questi anelli, ora tutti con motivo esplicito
(niente più zero silenzioso):

- **Coppia VAPID**: il server valida formato e corrispondenza
  pubblica/privata. Se non corrispondono, l'attivazione campanella
  fallisce visibilmente (`vapid-non-corrispondenti`) invece di dare
  un falso "attivate" con ogni invio rifiutato 401/403. Correggere
  le env in Vercel con la coppia originale; se le chiavi sono state
  rigenerate, tutti devono riattivare la campanella.
- **Lettura subscription**: coach e admin vengono interrogati
  entrambi e le righe unite; un vuoto da RLS su un client non
  nasconde più le righe dell'altro. L'invio si basa solo su
  `push_subscriptions.attiva` (la disattivazione spegne la riga
  prima della preferenza): vecchie righe `preferenze_notifiche`
  non possono più bloccare un endpoint attivo.
- **Service worker**: aggiornamento esplicito (`update()` +
  `updateViaCache: 'none'`, versione v4), handler push con fallback
  a notifica minima e handler `pushsubscriptionchange` che comunica
  la rotazione subscription al server anche da sloggato/app chiusa
  (rotta `/api/cliente/notifiche-rotazione`, prova = vecchio
  endpoint). La subscription esistente non viene più ricreata a
  ogni sincronizzazione se il browser non espone
  `applicationServerKey`.
- **Esito visibile**: se un messaggio coach non consegna banner, il
  pannello coach mostra "Messaggio salvato in chat, ma banner non
  consegnato: <motivo>"; i log server riportano motivo/stato HTTP
  del push service senza endpoint/chiavi.

Controllare in quest'ordine, senza esporre endpoint/chiavi:

1. **Telefono**: app dalla schermata Home (non scheda Safari),
   permesso notifiche concesso nelle impostazioni iOS/Android,
   campanella normale piena in home. Se la copia Home è stata
   rimossa/riaggiunta, riattivare la campanella: la subscription
   viene ricreata se la chiave VAPID non corrisponde più.
2. **Supabase** `push_subscriptions` del cliente: riga `attiva=true`
   recente e `ultimo_errore` vuoto dopo un messaggio coach di prova.
   `ultimo_errore` con 401/403 = coppia VAPID in Vercel non
   corrispondente alla subscription (pubblica nel bundle diversa
   dalla privata server, o chiavi rigenerate): ripristinare la
   coppia originale oppure, se cambiata, far riattivare la
   campanella a tutti (le subscription vecchie non sono più
   utilizzabili). 404/410 = subscription morta, viene disattivata.
3. **Vercel Production**: `NEXT_PUBLIC_VAPID_PUBLIC_KEY`,
   `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET` presenti e
   coppia corrispondente; log funzione `/api/coach/messaggio` e
   `/api/cron/promemoria-check` (motivo push: nessuna subscription
   attiva, VAPID mancanti/non valide/non corrispondenti, stato
   HTTP del push service).
4. **Promemoria**: solo finestra 9:00–11:59 Europe/Rome, check
   domani sull'ultima programmazione, cliente approvato; log
   `promemoria_check` con `push_inviate`/`push_fallite`.
