import { fetchAutenticata } from './sessione-api.js';

// Operazione campanella scelta dal cliente ma non ancora confermata
// dal server (rete assente, timeout, logout/chiusura app subito dopo
// il tocco). Prima la scelta viveva solo in memoria di pagina: una
// disattivazione offline restava "disattivate" sul telefono ma attiva
// sul server, e i banner continuavano ad arrivare da sloggato/app
// chiusa finché il cliente non rientrava online. Ora l'operazione è
// persistente per account (localStorage, NON cancellata al logout,
// come preferenza e id dispositivo) e viene riprovata a ritorno
// online, rientro in home e prima del logout. Per la disattivazione
// la campanella disiscrive subito la subscription del browser, così
// i banner si fermano anche se il server non è ancora allineato.

const chiaveOperazione = (userId) => `notifiche-operazione-pendente:${userId}`;

export function leggiOperazionePendente(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const dati = JSON.parse(window.localStorage.getItem(chiaveOperazione(userId)) || 'null');
    if (!dati || typeof dati.attive !== 'boolean') return null;
    if (typeof dati.dispositivoId !== 'string' || dati.dispositivoId.length < 8) return null;
    return {
      attive: dati.attive,
      endpoint: typeof dati.endpoint === 'string' ? dati.endpoint : '',
      dispositivoId: dati.dispositivoId,
      aggiornatoIl: Number(dati.aggiornatoIl) || 0,
    };
  } catch {
    return null;
  }
}

export function salvaOperazionePendente(userId, operazione) {
  if (!userId || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(chiaveOperazione(userId), JSON.stringify({
      attive: operazione.attive === true,
      endpoint: operazione.endpoint || '',
      dispositivoId: operazione.dispositivoId,
      aggiornatoIl: operazione.aggiornatoIl || Date.now(),
    }));
  } catch { /* storage non disponibile: resta la preferenza locale */ }
}

// Cancella solo se è ancora la stessa operazione: una scelta più
// recente fatta nel frattempo non deve essere rimossa dal successo
// di quella precedente.
export function cancellaOperazionePendente(userId, aggiornatoIl = null) {
  if (!userId || typeof window === 'undefined') return;
  try {
    if (aggiornatoIl != null) {
      const attuale = leggiOperazionePendente(userId);
      if (!attuale || attuale.aggiornatoIl !== aggiornatoIl) return;
    }
    window.localStorage.removeItem(chiaveOperazione(userId));
  } catch { /* storage non disponibile */ }
}

// Allinea il server alla scelta pendente senza subscription:
// - disattivate: spegne la riga dell'endpoint noto + preferenza;
// - attive: salva solo l'intento persistente (la subscription vera
//   la ricrea/risalva la sincronizzazione campanella in home).
// Restituisce true solo a conferma server; in caso contrario
// l'operazione resta pendente per il prossimo tentativo.
export async function inviaOperazionePendente(userId) {
  const operazione = leggiOperazionePendente(userId);
  if (!operazione) return true;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;
  try {
    const risposta = await fetchAutenticata('/api/cliente/notifiche', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(operazione.attive
        ? {
          azione: 'preferenza',
          dispositivoId: operazione.dispositivoId,
          attive: true,
          endpoint: operazione.endpoint || '',
          userAgent: navigator.userAgent,
        }
        : {
          azione: 'disattiva',
          dispositivoId: operazione.dispositivoId,
          endpoint: operazione.endpoint || '',
          userAgent: navigator.userAgent,
        }),
    }, { userId, riprovaServer: true });
    if (!risposta.ok) return false;
    cancellaOperazionePendente(userId, operazione.aggiornatoIl);
    return true;
  } catch {
    return false;
  }
}
