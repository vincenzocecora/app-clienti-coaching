# Audit21 BLOCCO C — sistema

> **Documento storico (25 dicembre 2026), superato come stato
> attuale:** descrive il blocco C audit21 di allora. Riferimento
> attuale: checkpoint attivo PR #743, produzione almeno PR #743 (28 dicembre 2026). Le
> menzioni di PR #710 qui sotto sono la base/checkpoint di quel
> momento, non il riferimento corrente.

Base: PR #710, commit `367b184`. Pubblicazione blocco C autorizzata; SQL cicli già applicata sul database vivo il 25 dicembre 2026, niente dati reali,
checkpoint PR #710 non sostituito. Scelte finali audit21 di
Vincenzo applicate in locale negli altri blocchi: manifest e prove
in `docs/audit21-caricamento-prove.md`.

## Punti implementati

- **10 Coda offline:** una voce rifiutata in modo permanente
  (validazione/permessi/riferimento inesistente/conflitto
  definitivo) va in quarantena conservata sul telefono e segnalata;
  il resto della coda continua. Errori di rete/5xx/rate-limit
  restano in coda per la riprova. Quota memoria: scritture locali
  con esito esplicito, snapshot liberati prima della coda, avviso
  chiaro e nessun falso "salvato sul telefono". Logout con
  pendenti/quarantena: avviso e conferma esplicita, annullo resta
  dentro.
- **14 Pop-up sul posto:** il click dentro un pop-up sul posto
  (portal fuori dalla card) non chiude la tendina coach e non segna
  letti; il click fuori vero chiude come prima.
- **16 Stampa/PDF:** unico blocco `@media print`, bianco garantito,
  strato argento di pagina nascosto, contenuto invariato.
- **17 Schema/checkpoint:** `supabase/schema.sql` consolidato allo
  stato finale PR #710 (33 funzioni, 19 tabelle, 16 trigger, 27
  policy, 22 indici, definizioni uniche), con inclusa la migrazione
  audit21 `20261225_audit21_cicli_settimane.sql` del blocco B
  (chiavi settimana assolute oltre 99; sul database vivo va eseguita
  da sola prima di pubblicare B, da zero è già nello schema) e ordine
  di ripristino in `docs/ripristino-checkpoint.md`. Database vivo
  intatto in questo sviluppo.
- **18 Documentazione:** README allineato a PR #710/audit21 non
  online; documenti storici con banner. Nel repository non è
  presente una specifica separata da marcare superata.
- **20 Pulizia/CI/dipendenze:** `RitardoTasti` orfano, `.griglia`
  morta, alias `.ok` e allowlist colore vecchia eliminati;
  costanti duplicate unificate (bordeaux, giorni brevi, chiavi
  vista); test comportamento date/cambio giorno; CI
  `.github/workflows/test.yml`; runner test che li esegue tutti e
  conta i falliti.

## Dipendenze

Next.js aggiornato in locale da 14.2.5 a **14.2.35** (patch linea
14.x, React resta 18.3.1, nessun major/React 19). Il registry ha
consentito risoluzione e aggiornamento di `package.json`/
`package-lock.json`. `npm audit` resta bloccato da policy 403:
nessun bypass tentato; l'esito audit va riverificato quando la
policy lo consente.

## Performance (misura, nessuna ottimizzazione alla cieca)

Build baseline PR #710 (Next 14.2.5): First Load JS circa
257 kB `/`, 325 kB `/cliente`, 299 kB scheda cliente, 312 kB
`/coach`, 303 kB editor coach, 87,2 kB condivisi. Dopo BLOCCO C +
Next 14.2.35: 260/328/302/316/306 kB, 87,4 kB condivisi
(+3-4 kB pagine principali, nessun taglio alla cieca). Nessuna
ottimizzazione applicata senza evidenza mirata: il peso principale
è il bundle applicativo/alimenti delle pagine cliente/coach e va
affrontato, se Vincenzo lo decide, con una prova dedicata
(lazy-load misurato prima/dopo), non con tagli generici.
