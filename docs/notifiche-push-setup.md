# Promemoria check + notifiche push/banner — setup

Cosa fa:

- **Promemoria in chat**: il giorno prima del prossimo check (ultima
  programmazione, come in home cliente), tra le 9:00 e le 11:59
  Europe/Rome, il cliente riceve una sola volta il messaggio coach
  «Ciao [nome], ti ricordo il check previsto domani, [data], alle
  [ora]. Vincenzo Cecora», non letto con anteprima fuori tendina.
  Niente doppioni se data/ora vengono spostate (log `promemoria_check`).
- **Banner push**: campanella in home cliente in alto a destra vicino
  ad Aggiorna. Click con bounce, pop-up sul posto «notifiche attivate»
  / «notifiche disattivate», campanella sbarrata quando disattivate.
  Con notifiche attive arrivano banner ad app chiusa per promemoria
  check e nuovi messaggi del coach. Chi non attiva riceve comunque il
  messaggio in chat.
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
   per cron promemoria e riassegnazione endpoint tra account.
2. **Chiavi VAPID** (una sola volta, non rigenerarle dopo: le
   subscription esistenti smetterebbero di funzionare):
   `npx web-push generate-vapid-keys`
3. **Variabili in Vercel** (Settings > Environment Variables, Production):
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = chiave pubblica
   - `VAPID_PRIVATE_KEY` = chiave privata (solo server)
   - `VAPID_SUBJECT` = `mailto:vcecora@gmail.com`
   - `CRON_SECRET` = stringa lunga casuale (Vercel la invia al cron
     come `Authorization: Bearer …`)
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
   messaggio coach; campanella disattivata (sbarrata) → nessun
   banner, messaggio in chat comunque presente.
