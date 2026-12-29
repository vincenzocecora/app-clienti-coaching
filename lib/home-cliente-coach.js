// HOME del cliente aperta dal coach con la casetta nel pannello.
// Il parametro cliente non concede nessun accesso da solo: le pagine
// lo usano solo se la sessione è coach approvata; un cliente loggato
// resta sempre sulla propria HOME anche cambiando l'indirizzo.
import { uuidValido } from './uuid.js';

export function clienteIdDaRicerca(ricerca) {
  const valore = new URLSearchParams(String(ricerca || '')).get('cliente') || '';
  return uuidValido(valore) ? valore : null;
}

export function percorsoHomeClienteCoach(clienteId, vista = null) {
  const parametri = new URLSearchParams();
  if (uuidValido(clienteId)) parametri.set('cliente', clienteId);
  if (vista) parametri.set('vista', vista);
  const query = parametri.toString();
  return query ? `/cliente?${query}` : '/cliente';
}

export function percorsoSchedaClienteCoach(schedaId, clienteId, sezione = null) {
  const base = `/cliente/scheda/${schedaId}`;
  const parametri = new URLSearchParams();
  if (uuidValido(clienteId)) parametri.set('cliente', clienteId);
  if (sezione) parametri.set('sezione', sezione);
  const query = parametri.toString();
  return query ? `${base}?${query}` : base;
}
