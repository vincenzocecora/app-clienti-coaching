# Notifiche push/banner campanella — setup

Cosa fa:

- **Banner push**: campanella in home cliente in alto a destra vicino
  ad Aggiorna. Click con bounce, pop-up sul posto «notifiche attivate»
  / «notifiche disattivate», campanella sbarrata semitrasparente
  (opacità circa 35%, bordi compresi) quando disattivate, piena
  quando attive. Con notifiche attive arrivano banner ad app aperta,
  in background, chiusa e da sloggato per i **nuovi messaggi del
  coach**. Nessun invio automatico legato alle date check: il
  promemoria automatico è stato eliminato per intero (codice, cron,
  rotta, log e messaggi automatici già salvati, tramite la
  migrazione controllo 360). Le date prossimo check nelle schede
  restano solo informative.
- **Impostazione persistente account+dispositivo**: scelta salvata
  sul server (`preferenze_notifiche`) e sul telefono, non cancellata
  al logout. «Attive» ricrea/risalva la subscription al rientro;
  «disattivate» resta sbarrata, disiscrive subito il browser e non
  si riattiva da sola. Una scelta non ancora confermata dal server
  (offline, timeout, chiusura app) resta come operazione pendente
  sul telefono e si allinea al ritorno online/rientro/prima del
  logout: niente divergenza telefono/server.
- **Riquadro SI/NO**: una sola volta al primo accesso assoluto da
  approvato e una sola volta dopo riattivazione da disattivato.
  Il server concede una lease di 10 minuti con token di sessione e
  consuma il flag solo alla risposta SI/NO: refresh nella stessa
  sessione rivede lo stesso riquadro, chiusura senza risposta non
  perde la domanda, dopo la risposta non ricompare mai più.
  Testo sotto i tasti: «Attiva le notifiche per ricevere avvisi
  importanti e nuovi messaggi del coach in chat. Se scegli di non
  attivarle adesso, puoi farlo in un secondo momento cliccando
  sulla campana in alto a destra nella schermata home».
- **Messaggio coach idempotente**: ogni bozza ha una chiave UUID
  riusata a ogni riprova; timeout o rete caduta non duplicano
  messaggio né banner, e l'esito push resta registrato sul
  messaggio. Niente ripiego su inserimento diretto.
- **Sicurezza collegata** (migrazione controllo 360): registrazione
  sempre cliente pending (niente auto-promozione a coach/approved),
  pending/disattivati/cestinati fuori da schede/check/chat/push,
  cliente non può riscrivere i campi coach della scheda (trigger
  che conserva i campi coach e accetta solo kg/rep/note/diario/
  alimenti personalizzati/giornate/feedback macro), endpoint push
  solo dei push service reali (FCM/Mozilla/Apple/WNS), chiavi
  subscription nelle lunghezze esatte, tetto 10 dispositivi attivi
  per cliente, subscription spente quando l'account non è più
  approvato.
- **Limiti reali**: iPhone solo con app aggiunta alla schermata Home
  (iOS 16.4+) e permesso concesso; Android da Chrome o app installata
  e permesso concesso.
- **Intestazione push**: nome app/Home esatto
  `VINCENZO CECORA APP COACHING`. iOS aggiunge da solo la riga
  `from VINCENZO CECORA APP COACHING`; il titolo payload è
  contestuale («Nuovo messaggio dal coach»), mai il nome app.
  Le copie Home aggiunte prima del cambio nome conservano il nome
  salvato: rimuoverle e riaggiungerle, poi riattivare la campanella.

## Da fare prima/durante il caricamento online (in quest'ordine)

1. **Migrazione Supabase**: eseguire in Supabase > SQL Editor
   `supabase/migrations/20261218_notifiche_controllo_360.sql`
   (idempotente, prima del deploy). Elimina dati/strutture del
   promemoria automatico e installa policy, trigger, GRANT e RPC
   del controllo 360. Le migrazioni notifiche precedenti restano
   come storia; questa è quella finale da eseguire ora.
2. **Chiavi VAPID** (una sola volta, non rigenerarle dopo: le
   subscription esistenti smetterebbero di funzionare):
   `npx web-push generate-vapid-keys`
3. **Variabili in Vercel Production**:
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY` = chiave pubblica
   - `VAPID_PRIVATE_KEY` = chiave privata (solo server)
   - `VAPID_SUBJECT` = `mailto:vcecora@gmail.com`
   - Già presenti: `NEXT_PUBLIC_SUPABASE_URL`,
     `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`
   - Nessun cron e nessun `CRON_SECRET`: rimuoverli da Vercel se
     presenti, non servono più.
4. **Deploy** del codice senza rotta cron: nessun invio automatico
   può partire.
5. **Prova telefono**: cliente nuovo approvato → riquadro SI/NO una
   volta → SI attiva / NO chiude; refresh e secondo accesso senza
   riquadro; chiusura senza risposta e rientro dopo 10 minuti →
   riquadro riproposto una volta, poi mai più dopo la risposta.
   Messaggio coach con app aperta/background/chiusa/logout →
   banner; campanella disattivata (anche offline) → nessun banner;
   logout/rientro conserva la scelta; disattivazione account dal
   pannello → subscription spenta, riattivazione → riquadro SI/NO
   una volta.

## Se i banner non arrivano (campanella attiva)

La consegna non dipende dallo stato dell'app: aperta, background,
chiusa e logout devono ricevere allo stesso modo. Cause possibili,
tutte con motivo esplicito nel pannello coach e nei log server
(senza endpoint/chiavi):

- **Coppia VAPID** non corrispondente o bundle client vecchio:
  attivazione rifiutata visibilmente, niente falso «attivate».
  Subscription creata con chiave vecchia e rifiutata 401/403 dal
  push service: viene spenta con marcatore e la sincronizzazione
  campanella la ricrea con la chiave corrente.
- **Lettura subscription**: coach e admin interrogati entrambi e
  righe unite; un vuoto RLS non nasconde le righe dell'altro.
  L'invio si basa solo su `push_subscriptions.attiva`.
- **Service worker**: aggiornamento esplicito (`update()` +
  `updateViaCache: 'none'`, versione v5), push con fallback a
  notifica minima, rotazione subscription comunicata al server
  anche da sloggato/app chiusa.
- **Endpoint non valido**: solo push service reali; righe con
  endpoint/chiavi malformati vengono spente, mai tentate.

Controllare: app dalla schermata Home (non scheda Safari), permesso
concesso, campanella normale piena; in Supabase riga
`push_subscriptions` attiva recente con `ultimo_errore` vuoto dopo
un messaggio coach di prova; in Vercel Production le tre variabili
VAPID con coppia corrispondente e log di `/api/coach/messaggio`.
