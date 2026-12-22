// Tasto P (programma precedente) — regola unica editor e cliente
// (ordine Vincenzo punto 22):
// - la lettera cercata esiste nella programmazione precedente:
//   si mostra quel programma;
// - la lettera manca nel precedente: non si mostra nulla (mai il
//   programma per indice, che mostrerebbe una lettera sbagliata);
// - eccezione: se il precedente ha programmi in meno dell'attuale,
//   il suo ultimo programma porta due lettere (es. precedente A/B,
//   attuale A/B/C: l'ultimo precedente è B/C) e il tasto P lo
//   mostra per entrambe le lettere. Solo la lettera subito dopo
//   l'ultima precedente: due lettere, mai tre (attuale A/B/C/D con
//   precedente A/B: C mostra B, D non mostra nulla).

const letteraDi = (programma) => String(programma?.nome || '').trim().toUpperCase();

export function programmaPrecedentePerLettera(programmiAttuali, lettera, programmiPrecedenti) {
  const cercata = String(lettera || '').trim().toUpperCase();
  const precedenti = (programmiPrecedenti || []).filter(
    (p) => p && typeof p === 'object' && letteraDi(p),
  );
  if (!cercata || !precedenti.length) return null;
  const esatto = precedenti.find((p) => letteraDi(p) === cercata);
  if (esatto) return esatto;
  const attuali = (programmiAttuali || []).filter(
    (p) => p && typeof p === 'object' && letteraDi(p),
  );
  if (attuali.length <= precedenti.length) return null;
  const ultimo = precedenti[precedenti.length - 1];
  const ultimaLettera = letteraDi(ultimo);
  if (ultimaLettera.length !== 1 || cercata.length !== 1) return null;
  const successiva = String.fromCharCode(ultimaLettera.charCodeAt(0) + 1);
  return cercata === successiva ? ultimo : null;
}
