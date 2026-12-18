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
- **Riquadro SI/NO**: al primo accesso assoluto in home da approvato
  compare «Attivare le notifiche?» con tasti SI / NO e il testo che
  spiega che si può farlo dopo dalla campana in alto a destra. La
  risposta viene segnata sul server (`profiles.richiedi_notifiche`)
  e la domanda non ricompare a ogni accesso. Se il coach disattiva
  un account e poi lo riapprova, un trigger rimette il flag a true
  e la domanda viene riposta al prossimo accesso. I clienti già
  approvati e già entrati prima di questa funzione non lo vedono.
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
   riquadro SI/NO dopo riapprovazione da disattivato).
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
   attivare, e al secondo accesso il riquadro non ricompare; coach
   disattiva e riapprova lo stesso cliente → al suo prossimo accesso
   il riquadro ricompare. Poi cliente con check domani → campanella
   attiva (permesso) → banner promemoria alle 9 e banner a un nuovo
   messaggio coach; campanella disattivata (sbarrata) → nessun
   banner, messaggio in chat comunque presente.
