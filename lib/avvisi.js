// Sistema unico degli avvisi di conferma/errore/simili: pop-up fissi
// sotto la barra superiore, in pila (il più nuovo in alto, i più
// vecchi scorrono in basso), ognuno con il proprio timer di 5
// secondi. Niente barra di countdown. Restano fuori, perché hanno
// funzioni diverse: pop-up centrali di scelta/conferma, pop-up sul
// posto, campanella/notifiche push, stati permanenti
// di pagina (scheda non trovata, attesa approvazione, target) e
// validazioni inline attaccate ai campi/pannelli alimento.
//
// Punto 16: il tipo è sempre esplicito, mai dedotto dalle parole
// del testo (prima un messaggio neutro poteva uscire verde "ok").
// Senza tipo dichiarato l'avviso è neutro "info". Gli errori
// passano dal traduttore unico lib/errori.js: a schermo solo
// italiano chiaro, dettaglio tecnico solo nei log.
import { traduciErrore } from './errori.js';
import { TESTO_OFFLINE_SALVATO_TELEFONO } from './salvataggio-automatico.js';

export const DURATA_AVVISO_MS = 5000;
export const EVENTO_AVVISO = 'avviso-fisso';
// Punto 17: la pastiglia ⚠️ Offline vive nella stessa pila degli
// avvisi (prima posizione, gli avvisi scorrono sotto, mai
// sovrapposti): components/Offline.js decide quando mostrarla
// (rete assente da 30 secondi), AvvisiFissi la disegna nella pila.
export const EVENTO_PASTIGLIA_OFFLINE = 'pastiglia-offline';
let pastigliaOffline = false;
export const pastigliaOfflineVisibile = () => pastigliaOffline;
export function impostaPastigliaOffline(visibile) {
  pastigliaOffline = Boolean(visibile);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EVENTO_PASTIGLIA_OFFLINE, { detail: { visibile: pastigliaOffline } }));
  }
}

// Salvataggio locale: avviso una sola volta per periodo offline,
// ovunque (editor, scheda cliente, Alimentazione). Il segno resta
// nella sessione, così refresh e cambio schermata non lo ripetono;
// si riarma quando la rete torna o un salvataggio riesce online.
const CHIAVE_AVVISO_OFFLINE = 'avviso-offline-mostrato';
export function mostraAvvisoOfflineUnaVolta() {
  try {
    if (sessionStorage.getItem(CHIAVE_AVVISO_OFFLINE)) return;
    sessionStorage.setItem(CHIAVE_AVVISO_OFFLINE, '1');
  } catch { /* sessionStorage non disponibile: avviso comunque */ }
  mostraAvviso(TESTO_OFFLINE_SALVATO_TELEFONO, 'info');
}
export function riarmaAvvisoOffline() {
  try { sessionStorage.removeItem(CHIAVE_AVVISO_OFFLINE); } catch { /* niente da riarmare */ }
}

export function normalizzaTipoAvviso(tipo) {
  if (tipo === 'successo') return 'ok';
  if (tipo === 'ok' || tipo === 'errore' || tipo === 'info') return tipo;
  return 'info';
}

// Unico punto di emissione: chi chiama non tiene più stato/render
// propri, la pila vive solo in components/AvvisiFissi.js.
export function mostraAvviso(testo, tipo) {
  const pulito = String(testo || '').trim();
  if (!pulito || typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(EVENTO_AVVISO, {
    detail: { testo: pulito, tipo: normalizzaTipoAvviso(tipo) },
  }));
}

// Azione fallita: sempre avviso fisso di errore per 5 secondi,
// testo tradotto dal traduttore unico.
export function mostraErrore(errore, opzioni) {
  mostraAvviso(traduciErrore(errore, opzioni), 'errore');
}
