// Tasto P (programma precedente) — regola unica editor e cliente.
// Programmi non ultimi: una P per lettera esatta; se la lettera è
// quella subito successiva all'ultima precedente e il precedente
// ha programmi in meno, mostra l'ultimo precedente. Ultimo attuale:
// P esatta più ogni precedente extra con lettera maggiore; se il
// precedente ha meno programmi e l'ultimo attuale è oltre la sua
// ultima lettera, P affiancate da quell'ultima lettera fino
// all'attuale incluse, tutte sull'ultimo programma precedente.

const letteraDi = (programma) => String(programma?.nome || '').trim().toUpperCase();
const validi = (programmi) => (programmi || []).filter((p) => p && typeof p === 'object' && letteraDi(p));

export function programmiPrecedentiPerTastoP(programmiAttuali, indiceAttuale, programmiPrecedenti) {
  const attuali = validi(programmiAttuali);
  const precedenti = validi(programmiPrecedenti);
  const attuale = (programmiAttuali || [])[indiceAttuale];
  const cercata = letteraDi(attuale);
  if (!cercata || !precedenti.length) return [];
  const esatto = precedenti.find((p) => letteraDi(p) === cercata);
  const ultimoPrecedente = precedenti[precedenti.length - 1];
  const ultimaLettera = letteraDi(ultimoPrecedente);
  const ultimoAttuale = indiceAttuale === (programmiAttuali || []).length - 1;
  if (!ultimoAttuale) {
    if (esatto) return [{ lettera: cercata, programma: esatto }];
    const successiva = ultimaLettera.length === 1 ? String.fromCharCode(ultimaLettera.charCodeAt(0) + 1) : '';
    return attuali.length > precedenti.length && cercata === successiva
      ? [{ lettera: cercata, programma: ultimoPrecedente }]
      : [];
  }
  if (esatto) {
    return [
      { lettera: cercata, programma: esatto },
      ...precedenti.filter((p) => letteraDi(p) > cercata).map((programma) => ({ lettera: letteraDi(programma), programma })),
    ];
  }
  if (attuali.length > precedenti.length && cercata.length === 1 && ultimaLettera.length === 1 && cercata > ultimaLettera) {
    const voci = [];
    for (let codice = ultimaLettera.charCodeAt(0); codice <= cercata.charCodeAt(0); codice += 1) {
      voci.push({ lettera: String.fromCharCode(codice), programma: ultimoPrecedente });
    }
    return voci;
  }
  return precedenti.filter((p) => letteraDi(p) > cercata).map((programma) => ({ lettera: letteraDi(programma), programma }));
}
