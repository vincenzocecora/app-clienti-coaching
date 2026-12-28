# Ripristino checkpoint — ordine operativo

Stato di riferimento: **checkpoint attivo PR #743**, branch
`checkpoint-ripristino-2026-12-28-pr743`, commit
`4bc87799c736884060e1ecc91397f2cb2c8776fd`; produzione
almeno PR #743 al 28 dicembre 2026. Il checkpoint PR #743 **non va
sostituito** finché Vincenzo non ordina un nuovo checkpoint.

Questo documento descrive solo l'ordine di ripristino. Nessuna
operazione qui descritta va eseguita sul database vivo per
"allinearlo": il ripristino riguarda un database vuoto o un
checkpoint da verificare, con backup preventivo se ci sono dati.

## 1. Prima di tutto: proteggere l'esistente

1. Verificare che il branch `checkpoint-ripristino-2026-12-28-pr743` punti esattamente al commit `4bc87799c736884060e1ecc91397f2cb2c8776fd` e annotarlo.
2. Se il ripristino riguarda un ambiente con dati, fare prima
   backup/export completo (database + Auth) e conservarlo fuori
   dal repository. Nessuna chiave o dato reale va nel repo.
3. Non eseguire `supabase/schema.sql` sul database vivo per
   "allinearlo": è lo schema consolidato per un database vuoto o
   per un checkpoint da verificare, non una migrazione da lanciare
   alla cieca in produzione.

## 2. Database Supabase nuovo/checkpoint

1. Creare/ripristinare il progetto Supabase (regione UE).
2. In Authentication disattivare la conferma email: l'approvazione
   dei clienti è del coach, l'app non invia email.
3. Eseguire **una sola volta** `supabase/schema.sql` completo in
   SQL Editor. È consolidato allo stato finale di produzione
   checkpoint PR #743: tabelle, indici, funzioni
   finali, trigger, policy RLS e GRANT espliciti (anche
   `authenticated` e `service_role`, senza i quali Supabase
   risponde "permission denied" nonostante le policy). Lo schema è
   in un'unica transazione (`begin;` … `commit;`): o entra tutto o
   non entra niente. Gli oggetti sono idempotenti (`if not exists`,
   `create or replace`, `drop ... if exists` prima di policy e
   trigger), ma resta uno schema da database vuoto, non una
   migrazione di allineamento per un database esistente con
   struttura diversa.
4. **Non rieseguire** le migrazioni in
   `supabase/migrations-storiche/`: sono solo la storia che ha
   prodotto lo schema consolidato e il replay è vietato (ordine
   reale dentro la stessa giornata non ricostruibile dai nomi file;
   rieseguirle può ricreare oggetti obsoleti eliminati dalle
   migrazioni successive). Vedi
   `supabase/migrations-storiche/README.md`.
5. Lo schema **non contiene dati reali né seed** di clienti o
   appuntamenti: su un database vuoto crea solo la struttura,
   nessun dato cliente.
6. Registrare il coach dall'app, poi promuoverlo da SQL Editor
   (`ruolo = 'coach'`, `stato = 'approved'` sul suo profilo).
   La registrazione dall'app crea sempre cliente in attesa.

**Limite noto:** lo schema consolidato **non è ancora stato provato
su un ambiente Supabase vuoto**; la prima esecuzione va fatta su un
progetto di prova vuoto, mai direttamente come ripristino vero, e
gli eventuali errori vanno corretti nello schema prima di fidarsi
del ripristino.

## 3. Variabili d'ambiente (solo nomi)

Da `.env.example`, valori reali solo in Vercel/ambiente locale
non committato:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY` (solo server)
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY` (solo server)
- `VAPID_SUBJECT`
- `CRON_SECRET` (solo server)

Le chiavi VAPID di un ambiente esistente vanno riusate se si vuole
mantenere le subscription push già registrate; generarne di nuove
invalida le vecchie subscription e richiede riattivazione
campanella sui telefoni.

## 4. Codice e verifiche locali

```bash
npm ci --ignore-scripts
npm run lint    # node --check su lib/, rotte API, next.config.js
npm test        # esegue tutti gli scripts/test-*.mjs e conta i falliti
npm run build   # copre anche pagine/componenti JSX
```

Stack corrente su `main`: Next.js 16.5.3, React 18.3.1, Node 22
(`.nvmrc`, `engines` in `package.json`). Il checkpoint PR #743 resta
invece congelato con lo stack del suo commit (Next.js 14.2.35):
ripristinarlo significa usare quel `package.json`/`package-lock.json`,
senza riscrivere il checkpoint. La CI è
`.github/workflows/test.yml` (`npm ci --ignore-scripts`, lint, test,
build; nessun segreto richiesto; una sola esecuzione per commit:
push solo su `main`, branch con PR solo come `pull_request`;
concurrency con cancellazione delle esecuzioni superate e timeout
di 15 minuti).

## 5. Deploy e prova sul telefono

1. Deploy solo dopo conferma esplicita di Vincenzo.
2. Verificare login coach e cliente, pannello coach, HOME cliente,
   MENÙ scheda, Alimentazione, calendario COACH e campanella.
3. Le notifiche si considerano verificate solo con prova sul
   telefono (app aperta, background, chiusa/sloggata dove previsto),
   mai dal solo deploy o da una verifica desktop.
4. Dopo le verifiche in app, uscire dai profili usati per la prova.
   GitHub/Vercel restano invece collegati.
5. Solo dopo la conferma telefonica di Vincenzo si crea un nuovo
   checkpoint, sostituendo il precedente: mai due checkpoint
   attivi affiancati.

## 6. Se qualcosa non torna

- Fermarsi e tornare al checkpoint PR #743: non correggere il
  database vivo con SQL improvvisato.
- Confrontare oggetti mancanti con l'inventario consolidato in
  `supabase/schema.sql` (33 funzioni, 19 tabelle, 16 trigger,
  27 policy, 22 indici) e con la storia in
  `supabase/migrations-storiche/` (sola lettura, mai replay).
- Segnalare esattamente quale oggetto/verifica manca prima di
  qualsiasi nuova migrazione.
