# Migrazioni storiche — NON rieseguire

Questi 36 file SQL sono la **storia** che ha prodotto lo schema
attuale. Sono conservati solo come traccia di come si è arrivati allo
stato finale (definizioni sostituite, oggetti poi eliminati, seed
storici di allora): **vietato il replay**, in tutto o in parte, su
qualsiasi database — vuoto, di prova o vivo.

Perché non vanno rieseguiti:

- l'ordine reale di applicazione dentro la stessa giornata non è
  ricostruibile in modo affidabile dai soli nomi file: rieseguirli
  in ordine alfabetico o per data può ricreare oggetti obsoleti
  eliminati dalle migrazioni successive o sovrascrivere definizioni
  finali con versioni vecchie;
- alcuni file contengono dati/seed storici di quel momento, che non
  devono entrare in un database nuovo.

## Unico restore

Per un ripristino da zero su database Supabase vuoto si esegue
**solo** `supabase/schema.sql`, una sola volta, seguendo
`docs/ripristino-checkpoint.md`. Lo schema consolidato contiene già
le versioni finali di tabelle, funzioni, trigger, policy, indici e
GRANT prodotti da queste migrazioni.

Sul database vivo esistente non si esegue né lo schema intero né
queste migrazioni per "allinearlo": una futura modifica al database
va fatta con una nuova migrazione dedicata, applicata una sola volta
e poi consolidata in `supabase/schema.sql`.

Riferimento attuale: checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026).
