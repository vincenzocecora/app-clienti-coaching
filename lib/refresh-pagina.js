// Ricarica pagina unica per tasto aggiorna e pull-to-refresh:
// prima del reload chi ha modifiche in attesa (debounce diario
// Calcolatrice, autosave scheda cliente/editor) le salva subito
// ascoltando 'prima-pull-refresh' e mettendo la promessa del
// salvataggio in dettaglio.promesse. Si aspettano tutte, al
// massimo 2,5 secondi, poi la pagina si ricarica comunque: un
// salvataggio bloccato non deve impedire l'aggiornamento.
// ritardoMinimo: solo per lasciare vedere il cerchietto del
// pull-to-refresh girare un attimo, come prima.
export function ricaricaPaginaDopoSalvataggi({ ritardoMinimo = 0 } = {}) {
  const dettaglio = { promesse: [] };
  window.dispatchEvent(new CustomEvent('prima-pull-refresh', { detail: dettaglio }));
  const salvataggi = (dettaglio.promesse || []).map((p) => Promise.resolve(p).catch(() => {}));
  const attesa = Promise.race([
    Promise.all(salvataggi),
    new Promise((risolvi) => setTimeout(risolvi, 2500)),
  ]);
  const minimo = new Promise((risolvi) => setTimeout(risolvi, ritardoMinimo));
  return Promise.all([attesa, minimo]).then(() => window.location.reload());
}
