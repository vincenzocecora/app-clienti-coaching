# Ripristino checkpoint — ordine operativo

Stato di riferimento: **PR #710, commit `367b184`**. Il checkpoint
PR #710 esistente **non va sostituito** da questo lavoro audit21:
resta il punto di ripristino finché Vincenzo non conferma sul
telefono una versione successiva e ordina un nuovo checkpoint.

Questo documento descrive solo l'ordine di ripristino. Nel lavoro
audit21 BLOCCO C **non** è stato toccato il database vivo, non è
stato pubblicato nulla e non sono stati usati dati reali.

## 1. Prima di tutto: proteggere l'esistente

1. Verificare branch/commit del checkpoint PR #710 e annotarli.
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
   SQL Editor. È consolidato allo stato finale PR #710: tabelle,
   indici, funzioni finali, trigger, policy RLS e GRANT espliciti
   (anche `authenticated` e `service_role`, senza i quali Supabase
   risponde "permission denied" nonostante le policy).
4. **Non rieseguire** poi le migrazioni in `supabase/migrations/`:
   sono la storia che ha prodotto lo schema consolidato. Rieseguirle
   su uno schema già finale può ricreare oggetti obsoleti eliminati
   dalle migrazioni successive.
5. Lo schema contiene il seed storico idempotente delle ombre
   calendario del 2026-12-22 già presente nel repository: su un
   database vuoto crea solo quelle tre ombre storiche, nessun altro
   dato cliente.
6. Registrare il coach dall'app, poi promuoverlo da SQL Editor
   (`ruolo = 'coach'`, `stato = 'approved'` sul suo profilo).
   La registrazione dall'app crea sempre cliente in attesa.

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
npm test        # esegue tutti gli scripts/test-*.mjs e conta i falliti
npm run build
```

Stack di riferimento: Next.js 14.2.35 (patch linea 14.x), React
18.3.1. La CI locale è `.github/workflows/test.yml`
(`npm ci --ignore-scripts`, test, build; nessun segreto richiesto).

## 5. Deploy e prova sul telefono

1. Deploy solo dopo conferma esplicita di Vincenzo; audit21 è
   sviluppo locale finché non viene pubblicato.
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

- Fermarsi e tornare al checkpoint PR #710: non correggere il
  database vivo con SQL improvvisato.
- Confrontare oggetti mancanti con l'inventario consolidato in
  `supabase/schema.sql` (33 funzioni, 19 tabelle, 16 trigger,
  27 policy, 22 indici) e con la storia in `supabase/migrations/`.
- Segnalare esattamente quale oggetto/verifica manca prima di
  qualsiasi nuova migrazione.
