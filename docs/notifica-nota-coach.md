# Notifica nota generale del coach (percorso separato)

Modulo separato e rimovibile, aggiunto il 2026-12-20 su richiesta di
Vincenzo. Non scrive in chat e non condivide stato con tasto Invia,
promemoria check/peso, peso, feedback macro o notifiche coach.
Condivide solo la consegna push esistente: la campanella del
cliente resta l'unico controllo comune.

## Comportamento

- Quando Vincenzo inserisce direttamente una nota in **Note
  generali A/B/C** dall'editor, la nota riceve id e data/ora di
  inserimento e resta fissata in alto con etichetta **Coach**, come
  prima.
- La push parte solo se il giorno Europe/Rome di inserimento della
  nota e successivo al giorno Europe/Rome di creazione della
  scheda (`schede.created_at`, non la data modificabile della
  programmazione).
- Note inserite il giorno di creazione della scheda, usate come
  appunti durante il check, non notificano mai, nemmeno con retry
  nei giorni successivi.
- Prima della push la scheda viene salvata online e il server
  verifica che la nota esista una sola volta, sia del coach e
  rispetti la regola del giorno. Copia/incolla programmi, note
  portate da una scheda precedente, modifiche ed eliminazioni non
  generano una nuova notifica.
- Push solo, nessun messaggio chat: titolo **Nuova nota del
  coach**, corpo `Note generali {lettera}: {anteprima nota}`.
  Toccandola si apre la scheda cliente in sezione Allenamento.
- Campanella cliente spenta o cliente non approvato: nessuna
  consegna, esito registrato nel log dedicato.
- Offline o errore transitorio: coda locale nell'editor e retry
  alla riapertura/ritorno online, anti-duplicati per id nota.

## File

- `components/SchedaEditor.js` — id/data sulle nuove note coach e
  callback di inserimento diretto.
- `app/coach/scheda/[id]/page.js` — coda, salvataggio online e
  chiamata alla rotta dedicata.
- `app/api/coach/notifica-nota-coach/route.js` — rotta dedicata.
- `lib/notifica-nota-coach.js` — regola giorno, contenuto ed esito.
- `lib/notifica-nota-coach-client.js` — coda locale e retry.
- `supabase/migrations/20261220_notifica_nota_coach_separata.sql`
  — log dedicato, da eseguire prima del deploy.
- `scripts/test-notifica-nota-coach.mjs` — test logica e percorsi.

## Rimozione

1. Togliere callback/coda dall'editor e id/data dalle nuove note
   coach (le note esistenti restano leggibili).
2. Eliminare rotta, lib, client, test e questo documento.
3. In Supabase:
   `drop table if exists public.notifica_nota_coach_log;`

Campanella, chat, tasto Invia, promemoria e altre notifiche
continuano a funzionare identici.
