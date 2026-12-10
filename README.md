# App Clienti Coaching — Natural Bodybuilding & Fitness

Pacchetto codice deployabile su Vercel dell'app per i clienti di **Vincenzo Cecora**
(Dott. in Scienze Motorie, preparatore natural bodybuilding — studio Via Adriano 3, Pozzuoli,
Tel./WhatsApp 346 82 72 627, Instagram @vincech_92).

**Dominio:** vincenzocecora.it — **l'app sta su `app.vincenzocecora.it`**.
**Stack:** Next.js 14 (App Router) + Supabase (PostgreSQL in UE, Francoforte) + Vercel.
**Stato:** codice completo, build verificata in locale. **Non è stato fatto nessun deploy,**
nessun account creato, niente pagato da qui: i passi sotto vanno eseguiti con gli account
di Vincenzo (Vercel e Supabase già creati il 10 dicembre 2026).

## Decisioni già prese (v1 congelata)

- **Slow-Negative incluso:** le tecniche di intensità sono **16** in tutto.
- **Scheda congelata:** copiata dal modello Muse, senza modifiche in v1.
- **Pagamenti fuori dall'app:** le consulenze (€70 singola 6 settimane / €180 3 consulenze 18 settimane) si pagano come oggi.
- **Check senza foto:** solo peso e note.
- **Backup PDF** delle schede attive prima di partire (da fare dal modello Muse).
- **Nessun beta tester** per ora: nomi da definire in seguito.
- **Niente verifica email né recupero password via email in v1** (scelta di Vincenzo del 10 dicembre 2026,
  diversa dalla Fase 0 che li prevedeva): il cliente si registra e resta in attesa di approvazione;
  se dimentica la password, **la reimposta il coach** dal pannello (rotta `/api/coach/reset-password`,
  con service-role key solo lato server). Per questo in Supabase va **disattivata la conferma email**
  (Authentication → Providers → Email → togliere "Confirm email"), altrimenti la registrazione
  resta bloccata in attesa di conferma.

## Struttura

```
app-clienti-coaching-codice/
├── package.json                  Next.js 14, React 18, @supabase/supabase-js
├── next.config.js
├── vercel.json                   framework: nextjs
├── .env.example                  nomi delle variabili (nessun valore reale)
├── README.md                     questo file
├── public/
│   ├── logo.svg                  logo nero su fondo chiaro (segnaposto testuale: sostituire con il logo vero)
│   ├── icon.svg                  icona PWA bordeaux (barbell) — sostituire con icona 1024×1024 dal logo
│   └── manifest.webmanifest      PWA: installabile da schermata Home
├── app/
│   ├── layout.js                 intestazione bordeaux #4d0000, logo nero su bianco
│   ├── globals.css               stile bordeaux #4d0000 + regole di stampa PDF
│   ├── page.js                   reindirizza a login / coach / cliente in base al ruolo
│   ├── login/page.js             accesso email + password
│   ├── registrati/page.js        registrazione cliente (stato: pending)
│   ├── coach/page.js             pannello coach: clienti per sezione, approva/disattiva,
│   │                             nuova/duplica/elimina scheda, check, reimposta password
│   ├── coach/scheda/[id]/page.js editor scheda + salvataggio automatico + anteprima + PDF
│   ├── cliente/page.js           le mie schede + invio check (peso e note, niente foto)
│   ├── cliente/scheda/[id]/page.js  scheda in sola lettura + PDF
│   ├── privacy/page.js           informativa BOZZA (da far revisionare da un professionista)
│   └── api/coach/reset-password/route.js  reimposta password cliente (solo coach, service-role)
├── components/
│   ├── SchedaEditor.js           editor completo: Dati, kcal/macro, Integrazione,
│   │                             Attivazione/Defaticamento, Programmi A-B-C,
│   │                             Tecniche, Prossimo check
│   └── SchedaView.js             vista sola lettura + stampa (parti vuote omesse)
├── lib/
│   ├── supabase.js               client Supabase (chiavi pubbliche)
│   ├── auth.js                   sessione corrente + profilo
│   └── scheda.js                 modello dati, Jackson & Pollock 7 siti, dosi integratori,
│                                 16 tecniche, contenuti precompilati Attivazione/Defaticamento
└── supabase/
    └── schema.sql                tabelle + Row Level Security (isolamento clienti)
```

## La scheda (copiata dal modello Muse)

1. **Dati** — Anagrafica (data di nascita, età calcolata, altezza, peso); Pliche Jackson & Pollock
   7 siti (Petto, Ascella, Tricipite, Sottoscapolare, Addome, Sovrailiaca, Coscia) con selettore
   Uomo/Donna e calcolo automatico di % massa grassa, massa grassa (kg) e massa magra (kg);
   Circonferenze (Spalle, Torace, Addome, Fianchi, Braccio rilassato e contratto, Avambraccio,
   Coscia, Polpaccio); BIA (%FM, LBM, % acqua totale, Grasso viscerale, Densità ossea,
   Età metabolica, BMR — la BIA si fa sempre).
2. **Kcal e macronutrienti** — parte da una sola riga (nome libero, kcal target, proteine,
   carboidrati, grassi), righe aggiungibili/rimovibili, controllo automatico kcal da macro
   (proteine e carboidrati × 4, grassi × 9). Nessuna sezione alimenti.
3. **Integrazione** — multi-select (Multivitaminico, Creatina, Aminoacidi essenziali,
   Aminoacidi ramificati, Proteine in polvere, Omega-3, Altro) con dose standard inserita
   automaticamente nelle note.
4. **Attivazione / mobilità** e 5. **Defaticamento** — tabelle precompilate dalla scheda di
   Salvatore, righe aggiungibili/eliminabili, cardio con tendine (attrezzo, Tempo 5'–30',
   Pen/Res 1–15, Velocità 1–25 con "-" come prima opzione), nota visibile solo se scritta
   con pulsante "+ Nota".
6. **Programma di allenamento** — base A-B-C, aggiungibili e riducibili fino al solo A,
   ogni programma parte con 0 esercizi; ogni esercizio ha Set, Rep, Rec, Kg e tendina
   Tecnica di intensità (solo la tendina, "—" se nessuna).
7. **Tecniche di intensità** — mostra solo quelle selezionate, una sola volta, con titolo
   e spiegazione.
8. **Prossimo check** — solo data e orario.

Regole rispettate: nessun campo obbligatorio, salvataggio parziale e automatico, righe
e sezioni vuote non salvate e non presenti nel PDF, stile bordeaux scuro **#4d0000**,
logo nero su fondo chiaro in intestazione e PDF, PDF via stampa del browser
(Stampa → Salva come PDF; su iPhone via Condividi, con pulsante sempre visibile in pagina).
Limite dichiarato in pagina: il PDF è fedele alla schermata ma una copia identica
al 100%, pixel per pixel, non è garantibile da una pagina web.

## Funzioni

**Coach (unico amministratore):** crea / modifica / duplica / elimina schede; approva,
disattiva e riattiva clienti; vede tutti i clienti (una sezione per cliente, chiudibile)
e tutti i check (peso + note, con "segna letto"); esporta/stampa il PDF di qualsiasi
scheda; reimposta la password di un cliente.

**Cliente:** si registra con email e password, resta in attesa di approvazione, vede
**solo le proprie** schede (sola lettura, la più recente in alto), invia check con peso
e note (niente foto), scarica il PDF delle proprie schede. L'isolamento è garantito
da Row Level Security in Supabase + filtro per `cliente_id` in ogni query.

## 1. Preparare Supabase (già fatto in parte)

Il progetto **app-clienti-coaching** (regione eu-central-1, Francoforte) esiste già e le
tabelle `profiles`, `schede`, `checks` sono già create. Manca solo:

1. In Supabase → SQL Editor → eseguire `supabase/schema.sql` (attiva la RLS e le politiche).
2. In Supabase → Authentication → Providers → Email → **disattivare "Confirm email"**
   (in v1 non c'è verifica email).
3. Prendere le chiavi in Supabase → Settings → API:
   `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
   e la service-role key (`SUPABASE_SECRET_KEY`, solo lato server, mai nel browser).

**Primo coach (bootstrap):** registrarsi dall'app come un normale utente, poi in
Supabase → SQL Editor eseguire:
```sql
update public.profiles set ruolo = 'coach', stato = 'approved' where email = 'vcecora@gmail.com';
```
Solo dopo, quell'account vede il pannello coach.

## 2. Importare su Vercel

1. Mettere questo codice su GitHub: creare un repository (es. `app-clienti-coaching`),
   caricare tutti i file **tranne** `.env` (mai committare chiavi: `.env.example` è il modello).
2. In Vercel (account `vincenzo-cecora`) → Add New → Project → Import Git Repository → scegliere il repository.
3. Framework Preset: **Next.js** (rilevato in automatico). Non cambiare le impostazioni di build.
4. In Settings → Environment Variables aggiungere:
   - `NEXT_PUBLIC_SUPABASE_URL` = URL del progetto Supabase
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = publishable key
   - `SUPABASE_SECRET_KEY` = service-role key (solo server, per il reset password del coach)
5. Deploy. L'app sarà su un indirizzo `*.vercel.app` provvisorio.

> Nota: il piano gratuito Vercel (Hobby) è per uso non commerciale; per un'attività
> la specifica Fase 0 indica il piano Pro (circa $20/mese). Valutarlo prima del lancio.
> Il piano gratuito Supabase mette in pausa il progetto dopo 1 settimana di inattività:
> per la produzione considerare il piano Pro (da $25/mese, backup giornalieri inclusi).

## 3. Collegare il dominio app.vincenzocecora.it

1. In Vercel → progetto → Settings → Domains → aggiungere `app.vincenzocecora.it`.
2. Vercel mostra i record DNS da creare: in Aruba (dove è registrato vincenzocecora.it)
   aggiungere il record indicato da Vercel (di solito un CNAME verso `cname.vercel-dns.com`).
3. Attendere la propagazione DNS (da minuti a qualche ora): Vercel attiva HTTPS in automatico.
4. Verificare aprendo `https://app.vincenzocecora.it` da iPhone e da PC.

## 4. Test prima di aprire ai clienti

1. Registrare un account di prova come cliente → deve restare in attesa, senza vedere schede.
2. Approvarlo dal pannello coach → deve vedere solo le proprie schede.
3. Creare una scheda da zero, compilarla tutta, salvare, riaprire: niente dati persi;
   verificare il calcolo Jackson & Pollock con un caso noto.
4. Provare un secondo cliente: non deve vedere schede o check del primo, nemmeno con un ID indovinato.
5. Esportare il PDF da PC e da iPhone e condividerlo su WhatsApp.
6. Installare la PWA da Safari (Condividi → Aggiungi alla schermata Home) e da Android.

## Cosa manca ancora (da fare prima del lancio)

- [ ] **Logo vero**: `public/logo.svg` è un segnaposto testuale nero; sostituirlo con il logo
      nero ufficiale, e `public/icon.svg` con un'icona 1024×1024 ricavata dal logo.
- [ ] **Spiegazioni delle 16 tecniche**: in `lib/scheda.js` (`TECNICHE_SPIEGAZIONE`) ci sono
      testi brevi di servizio; vanno sostituiti con i **testi completi della scheda di Salvatore**
      copiati dal modello Muse.
- [ ] **Testi privacy/termini**: `app/privacy/page.js` è una bozza tecnica; farla revisionare
      da un professionista (i dati trattati sono dati sanitari, art. 9 GDPR). Servono anche
      DPA con Supabase/Vercel e consenso esplicito separato per i dati sanitari.
- [ ] **Email professionale** sul dominio (es. info@vincenzocecora.it) per le comunicazioni;
      in v1 l'app non manda email.
- [ ] **Backup PDF** delle schede attive dal modello Muse, prima di migrare i clienti.
- [ ] **Beta tester**: nomi da definire (per ora nessuno).
- [ ] **Verifica finale dei preventivi/costi**: dominio già pagato (Aruba, 4,87 € il 1° anno);
      hosting e backend secondo i piani sopra.

## Sviluppo in locale

```bash
cp .env.example .env.local   # e inserire i valori reali di Supabase
npm install
npm run dev                  # http://localhost:3000
npm run build                # build di produzione (verificata: passa)
```

## Licenza / proprietà

Codice di proprietà di Vincenzo Cecora. Nessuna chiave, password o dato reale è
contenuto in questo pacchetto: solo i nomi delle variabili d'ambiente.
