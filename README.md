# Vincenzo Cecora app coaching

App web (mobile e PC, installabile da schermata Home) per i clienti di
**Vincenzo Cecora** — Natural Bodybuilding & Fitness.
Contatti: WhatsApp 346 82 72 627, email vcecora@gmail.com,
Instagram vincech_92.

**Dominio:** `app.vincenzocecora.it`
**Stack:** Next.js 14.2.35 (App Router) + React 18.3.1 + Supabase
(PostgreSQL in UE) + Vercel.
**Stato:** app in uso con i clienti; produzione almeno PR #743
(28 dicembre 2026), checkpoint attivo PR #743 sul branch
`checkpoint-ripristino-2026-12-28-pr743`, commit
`4bc87799c736884060e1ecc91397f2cb2c8776fd` (non sostituito finché
Vincenzo non ordina un nuovo checkpoint). Le scelte finali audit21 di Vincenzo del 25 dicembre
2026 sono incluse: database alimenti
allora 1991 pulito senza +9, poi ampliato a 2310 voci con
integratori per marca (PR #740–#741), niente scritta “Ciclo 2”, barra COACH stretta
variante B, TOTALE GIORNATA a 8 px, DATA/ORA 72 px, larghezze PC in
`dvw`, focus tastiera `:focus-visible`, contatti 9 px+safe-area,
angoli scelti con eccezioni checkbox 3/pennello 12 e pesi 600
invariati, P cliente con Note generali, sesso mancante senza
assumere uomo, profilo offline 7 giorni, messaggio a tutti con
mancante non attivo escluso e segnalato, TARGET nuova
programmazione senza macro dalla prima riga. Manifest e prove di
allora nel documento storico `docs/audit21-caricamento-prove.md`. Questo
repository è il codice dell'app (nome progetto/repository:
App Clienti Coaching).

## Come funziona

- **Accesso:** il cliente si registra con email e password e resta in
  attesa di approvazione del coach. L'app non invia email: niente
  verifica email e niente recupero password via email; se il cliente
  dimentica la password la reimposta il coach dal pannello.
- **HOME cliente:** Programmazioni, Alimentazione unica (Generatore
  Macro MANUALE/AUTOMATICO, Consigli e Database, target macro
  della programmazione), Andamento peso e chat/feedback col coach.
- **MENÙ scheda:** Dati, Macro & Integrazione, Allenamento (programmi
  con settimane, Kg e Rep chiuse, timer di recupero) e Prossimo check.
  La scheda è in sola lettura per il cliente (Kg/Rep chiuse e check
  a parte).
- **Pannello coach:** clienti e approvazioni, editor schede
  (crea/modifica/elimina, Cestino recuperabile), calendario COACH degli
  appuntamenti, promemoria peso, chat e check dei clienti, reimposta
  password.
- **Alimentazione:** un solo database alimenti per cliente (voci
  generiche CREA, confezionati/barcode da Open Food Facts, alimenti
  creati dal cliente), diario e giornate salvate nel Generatore
  unico e storico dei target macro.
- **Notifiche:** campanella e push con percorsi separati per tipo
  (chat con riprove banner 3s/10s su errore transitorio, peso,
  feedback macro, registrazioni, promemoria check, promemoria peso,
  avviso coach prima del check, nuova programmazione, fine recupero
  timer anche ad app chiusa); i cron Vercel sono in `vercel.json`.
- **Offline:** dopo il primo accesso online l'app resta usabile senza
  rete e sincronizza al ritorno della connessione. Una modifica
  rifiutata in modo permanente va in quarantena sul telefono e viene
  segnalata senza bloccare le altre; se la memoria del telefono è
  piena l'app lo dice e non dichiara salvato ciò che non è salvato.
  Uscendo con modifiche pendenti chiede conferma esplicita.
- **INFO pubblico** dalla pagina di login: "Chi sono" e "Panoramica
  APP".
- **Pagamenti:** fuori dall'app, come concordato col coach; nell'app
  non ci sono pagamenti online.

## Struttura

```
app/          pagine (login, registrati, cliente HOME/MENÙ, coach,
              info, privacy) e rotte API (coach, cliente, cron,
              registrazione, notifiche)
components/   componenti UI (editor e vista scheda, Alimentazione,
              calendario coach, campanella, pop-up, refresh)
lib/          logica pura e condivisa (scheda, alimenti, diario,
              giornate salvate, calendario, notifiche, offline, auth)
public/       icone, logo nero, manifest PWA, service worker, INFO
scripts/      test (test-*.mjs) e strumenti dati alimenti CREA
supabase/     schema.sql consolidato finale (unico restore) e
              migrations-storiche/ (storia, vietato rieseguirle)
docs/         note tecniche, ripristino checkpoint, audit21
.github/      CI test+build (nessun segreto richiesto)
```

## Sviluppo in locale

```bash
cp .env.example .env.local   # inserire i valori reali di Supabase/VAPID
npm ci                       # dipendenze esatte da package-lock.json
npm run dev                  # http://localhost:3000
npm run lint                 # node --check su lib/, rotte API, config
npm test                     # tutti gli scripts/test-*.mjs, conta i falliti
npm run build                # build di produzione (copre anche il JSX)
```

Node 22 (`.nvmrc`, `engines` in `package.json`).

Le variabili d'ambiente sono elencate in `.env.example` (solo nomi,
nessun valore reale): chiavi Supabase pubbliche e server, chiavi VAPID
per le push e `CRON_SECRET` per le rotte cron.

## Deploy e database

- **Vercel:** progetto collegato al repository, framework Next.js,
  variabili d'ambiente impostate in Settings → Environment Variables,
  dominio `app.vincenzocecora.it`, cron da `vercel.json`.
- **Supabase:** `supabase/schema.sql` è consolidato allo stato
  finale al checkpoint PR #743 (produzione almeno PR #743 al
  28 dicembre 2026),
  migrazione audit21 cicli settimane inclusa: per un ripristino
  da zero su database vuoto si esegue solo lo schema, in un'unica
  transazione, senza rieseguire le migrazioni storiche in
  `supabase/migrations-storiche/` (vietato il replay: vedi il README
  in quella cartella). Sul database vivo esistente non si esegue né
  lo schema intero né le migrazioni storiche per "allinearlo".
  Ordine completo in `docs/ripristino-checkpoint.md`. Oltre alle
  policy RLS, ogni nuova
  tabella richiede i GRANT espliciti al ruolo `authenticated`
  (e a `service_role` dove serve lato server), altrimenti l'app riceve
  "permission denied" anche con le policy corrette. La conferma email
  in Authentication va disattivata: l'approvazione è del coach.
  Il checkpoint PR #743 non va sostituito finché Vincenzo non
  ordina un nuovo checkpoint.
- Il primo coach si imposta da SQL Editor promuovendo il suo profilo
  (`ruolo = 'coach'`, `stato = 'approved'`).

## Documentazione

- `docs/ripristino-checkpoint.md` — ordine di ripristino e checkpoint.
- `docs/audit21-blocco-c.md` e `AUDIT-21-STATO.md` — documenti
  storici audit21 (banner in testa), non stato attuale.
- `docs/audit21-caricamento-prove.md` — documento storico: manifest
  blocchi, scelte finali e prove telefono/PC di allora.
- `docs/notifiche-push-setup.md` e i documenti dei singoli moduli
  separati (promemoria, coach check 20, timer, nuovo cliente,
  nuova programmazione).
- Documenti con banner "storico/superato" in testa: traccia di audit
  passati, non stato attuale. Nel repository non è presente una
  specifica separata.

## Licenza / proprietà

Codice di proprietà di Vincenzo Cecora. Nessuna chiave, password o dato
reale è contenuto in questo repository: solo i nomi delle variabili
d'ambiente.
