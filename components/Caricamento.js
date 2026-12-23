// Punto 14 (audit 2026-12-23): caricamenti con UN solo componente,
// tre livelli, vecchie formule/misure separate eliminate
// ("Caricamento dettagli…" font 10/9,5 in classe etichetta,
// "Ricerca in corso…" / "Ricerca prodotto…" font 12,5).
//
// 1. Pagina intera: schermata bordeaux, "Caricamento…" bianco al
//    centro (classe unica .caricamento-pagina in app/globals.css).
// 2. Sezione interna: "Caricamento…" font 12, grigio di sistema
//    #555, stessa riga e stesso margine 4px ovunque.
// 3. Ricerca: "Ricerca…" identica per web e codice a barre, stessa
//    misura/colore/margine della sezione interna.
// 4. Tasto in azione: sempre scritta con … (testoTastoInAzione) e
//    tasto disattivato con opacita unica 0,55 (regola globale
//    button:disabled in app/globals.css; la campanella non usa
//    l'attributo disabled e resta intatta, eccezione dichiarata).
// Solo colori di sistema, nessuna regola doppia.
export const stileCaricamentoSezione = {
  fontSize: 12,
  color: '#555',
  lineHeight: 1.35,
  margin: '4px 0',
};

export function CaricamentoPagina() {
  return <p className="caricamento-pagina">Caricamento…</p>;
}

export function CaricamentoSezione() {
  return <p style={stileCaricamentoSezione}>Caricamento…</p>;
}

export function CaricamentoRicerca() {
  return <p style={stileCaricamentoSezione}>Ricerca…</p>;
}

// Scritta unica del tasto mentre l'azione e in corso: sempre con …
export function testoTastoInAzione(inCorso, testoInAzione, testo) {
  return inCorso ? testoInAzione : testo;
}
