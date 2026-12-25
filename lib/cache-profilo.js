// Cache profilo con scadenza (punto 21 audit21): lo snapshot del
// profilo (ruolo/stato) in localStorage vale solo per l'uso
// offline a breve termine. Senza scadenza, un profilo vecchio
// (cliente disattivato o ruolo cambiato sul server) restava
// buono per sempre a ogni errore di rete. Oltre la scadenza, o
// con data di salvataggio assente/illeggibile, la cache si
// scarta e si rimuove: serve una lettura online del profilo.
// Solo il profilo scade così: le altre cache offline (dati già
// caricati) restano con le loro regole in lib/offline.js.

export const SCADENZA_CACHE_PROFILO_MS = 7 * 24 * 60 * 60 * 1000;
const PREFISSO = 'offline-v1:';

// grezzo: stringa salvata da salvaCache ({ salvatoIl, valore }).
// Restituisce il profilo solo se fresco e coerente con l'utente.
export function profiloDaCache(grezzo, userId, adesso = Date.now()) {
  try {
    const parsed = JSON.parse(grezzo || 'null');
    const salvatoIl = Date.parse(parsed?.salvatoIl || '');
    if (!Number.isFinite(salvatoIl)) return null;
    if (adesso - salvatoIl > SCADENZA_CACHE_PROFILO_MS) return null;
    if (salvatoIl - adesso > 5 * 60 * 1000) return null; // data futura: non fidarsi
    const profilo = parsed?.valore || null;
    if (!profilo || profilo.id !== userId) return null;
    return profilo;
  } catch {
    return null;
  }
}

export function leggiProfiloCache(userId, adesso = Date.now()) {
  if (typeof window === 'undefined' || !window.localStorage || !userId) return null;
  const chiave = `${PREFISSO}profilo:${userId}`;
  try {
    const profilo = profiloDaCache(window.localStorage.getItem(chiave), userId, adesso);
    if (!profilo) window.localStorage.removeItem(chiave);
    return profilo;
  } catch {
    return null;
  }
}
