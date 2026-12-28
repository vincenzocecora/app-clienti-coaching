# Tasto Invia editor — nuova programmazione (percorso separato)

> **Nota storica (audit PR #735):** le istruzioni SQL/migrazione in questo documento descrivono l'attivazione di allora. Oggi è **vietato rieseguire** le migrazioni in `supabase/migrations-storiche/`; l'unico restore è `supabase/schema.sql` (vedi `docs/ripristino-checkpoint.md`). Checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).


Modulo separato e rimovibile, aggiunto il 2026-12-20 su richiesta di
Vincenzo. Non usa la rotta della chat normale e non condivide stato
con promemoria check, promemoria peso, peso, feedback macro o
notifiche coach. Condivide solo la consegna push esistente: la
campanella del cliente resta l'unico controllo comune.

## Comportamento

- Nell'editor, a fondo pagina: **Copia · Incolla · Invia**, tre
  tasti sulla stessa riga e con lo stesso stile coach invertito.
- Toccando **Invia** compare un pop-up di conferma con il messaggio
  esatto. **Annulla** non invia nulla.
- Confermando, prima la scheda viene salvata online. Se il
  salvataggio online fallisce o si e offline, nessun messaggio parte
  e il pop-up lo dice.
- Messaggio chat esatto, deciso dal server:
  `Nuova programmazione pronta in APP! 💪🏻📲`
  In chat, **Nuova programmazione** e **APP** sono in grassetto
  bordeaux (rosa chiarissimo sul fondo bordeaux del pannello coach).
- Banner push con campanella cliente attiva: titolo
  `Nuovo messaggio dal coach`, corpo il testo esatto, tocco apre
  `/cliente`. Campanella spenta o cliente non approvato: messaggio
  comunque in chat, pop-up coach con il motivo della mancata
  consegna.
- Dopo l'invio il pop-up conferma l'esito. Errori transitori di
  notifica si riprovano con la stessa chiave: nessun messaggio o
  banner duplicato.

## File

- `app/coach/scheda/[id]/page.js` — tasti Copia/Incolla/Invia,
  pop-up conferma/esito, salvataggio online prima dell'invio.
- `app/api/coach/invia-programmazione/route.js` — rotta dedicata.
- `lib/notifica-nuova-programmazione.js` — contenuto e
  classificazione esito push.
- `lib/messaggio-nuova-programmazione.js` — testo esatto e
  riconoscimento per il rendering chat.
- `components/TestoMessaggioChat.js` — evidenziazione esatta.
- `supabase/migrations-storiche/20261220_notifica_nuova_programmazione_separata.sql`
  — log dedicato, da eseguire prima del deploy.
- `scripts/test-editor-invia-programmazione.mjs` — test statici e
  logica pura.

## Rimozione

1. Togliere tasto Invia e pop-up da `app/coach/scheda/[id]/page.js`
   (Copia/Incolla possono restare o tornare ai nomi lunghi).
2. Eliminare rotta, lib, test e questo documento.
3. Togliere il rendering speciale da `components/TestoMessaggioChat.js`
   (i messaggi gia in chat restano leggibili come testo normale).
4. In Supabase:
   `drop table if exists public.notifica_nuova_programmazione_log;`

Campanella, chat normale, promemoria e altre notifiche continuano
a funzionare identici.
