// Tasto Invia editor: modulo separato e rimovibile.
// Trigger, rotta, log anti-duplicati e testo sono dedicati; non usa
// la rotta della chat normale e non condivide stato con promemoria
// check, promemoria peso, peso, feedback macro o notifiche coach.
// Condivide solo la consegna push esistente: la campanella del
// cliente resta l'unico controllo comune.
import { TESTO_NUOVA_PROGRAMMAZIONE } from './messaggio-nuova-programmazione.js';

export function contenutoNotificaNuovaProgrammazione() {
  return {
    titolo: 'Nuovo messaggio dal coach',
    corpo: TESTO_NUOVA_PROGRAMMAZIONE,
    testoChat: TESTO_NUOVA_PROGRAMMAZIONE,
  };
}

// - consegnata: almeno un banner partito;
// - definitiva: campanella spenta o cliente non approvato, nessun
//   retry automatico e messaggio comunque presente in chat;
// - riprova: errore transitorio, la stessa chiave riprova solo la
//   notifica senza duplicare il messaggio.
export function classificaPushNuovaProgrammazione(push) {
  if (Number(push?.inviate || 0) > 0) return 'consegnata';
  if (push?.motivo === 'nessuna-subscription-attiva'
    || push?.motivo === 'cliente-non-approvato') return 'definitiva';
  return 'riprova';
}
