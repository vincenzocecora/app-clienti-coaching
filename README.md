# Vincenzo Cecora app coaching

App web (mobile e PC, installabile da schermata Home) per i clienti di
**Vincenzo Cecora** — Natural Bodybuilding & Fitness.
Contatti: WhatsApp 346 82 72 627, Instagram vincech_92.

**Dominio:** `app.vincenzocecora.it`
**Stack:** Next.js 14 (App Router) + Supabase (PostgreSQL in UE) + Vercel.
**Stato:** app in uso con i clienti; questo repository è il codice
dell'app (nome progetto/repository: App Clienti Coaching).

## Come funziona

- **Accesso:** il cliente si registra con email e password e resta in
  attesa di approvazione del coach. L'app non invia email: niente
  verifica email e niente recupero password via email; se il cliente
  dimentica la password la reimposta il coach dal pannello.
- **HOME cliente:** Programmazioni, Alimentazione unica (Generatore
  Macro, Calcolatrice Macro/Diario, Consigli e Database, target macro
  della programmazione), Andamento peso e chat/feedback col coach.
- **MENÙ scheda:** Dati, Macro & Integrazione, Allenamento (programmi
  con settimane, Kg e Rep chiuse, timer di recupero) e Prossimo check.
  La scheda è in sola lettura per il cliente, con stampa/salvataggio
  PDF dal browser.
- **Pannello coach:** clienti e approvazioni, editor schede
  (crea/modifica/elimina, Cestino recuperabile), calendario COACH degli
  appuntamenti, promemoria peso, chat e check dei clienti, reimposta
  password.
- **Alimentazione:** un solo database alimenti per cliente (voci
  generiche CREA, confezionati/barcode da Open Food Facts, alimenti
  creati dal cliente), diario, giornate salvate condivise tra
  Generatore e Calcolatrice e storico dei target macro.
- **Notifiche:** campanella e push con percorsi separati per tipo
  (chat con riprove banner 3s/10s su errore transitorio, peso,
  feedback macro, registrazioni, promemoria check, promemoria peso,
  avviso coach prima del check, nuova programmazione, fine recupero
  timer anche ad app chiusa); i cron Vercel sono in `vercel.json`.
- **Offline:** dopo il primo accesso online l'app resta usabile senza
  rete e sincronizza al ritorno della connessione.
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
supabase/     schema.sql e migrations/ (tabelle, RLS, GRANT, trigger)
docs/         note tecniche
```

## Sviluppo in locale

```bash
cp .env.example .env.local   # inserire i valori reali di Supabase/VAPID
npm install
npm run dev                  # http://localhost:3000
npm test                     # tutti gli scripts/test-*.mjs
npm run build                # build di produzione
```

Le variabili d'ambiente sono elencate in `.env.example` (solo nomi,
nessun valore reale): chiavi Supabase pubbliche e server, chiavi VAPID
per le push e `CRON_SECRET` per le rotte cron.

## Deploy e database

- **Vercel:** progetto collegato al repository, framework Next.js,
  variabili d'ambiente impostate in Settings → Environment Variables,
  dominio `app.vincenzocecora.it`, cron da `vercel.json`.
- **Supabase:** tabelle e Row Level Security da `supabase/schema.sql`,
  aggiornamenti in `supabase/migrations/`. Oltre alle policy RLS, ogni
  nuova tabella richiede i GRANT espliciti al ruolo `authenticated`
  (e a `service_role` dove serve lato server), altrimenti l'app riceve
  "permission denied" anche con le policy corrette. La conferma email
  in Authentication va disattivata: l'approvazione è del coach.
- Il primo coach si imposta da SQL Editor promuovendo il suo profilo
  (`ruolo = 'coach'`, `stato = 'approved'`).

## Licenza / proprietà

Codice di proprietà di Vincenzo Cecora. Nessuna chiave, password o dato
reale è contenuto in questo repository: solo i nomi delle variabili
d'ambiente.
