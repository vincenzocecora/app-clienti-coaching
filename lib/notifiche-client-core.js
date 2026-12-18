// Logica pura campanella, testabile fuori dal browser.

export function chiaveInByte(base64Url) {
  const padding = '='.repeat((4 - (base64Url.length % 4)) % 4);
  const base64 = (base64Url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const grezzo = atob(base64);
  return Uint8Array.from([...grezzo].map((c) => c.charCodeAt(0)));
}

// True SOLO se la subscription esistente è certamente stata creata
// con una chiave VAPID diversa da quella corrente. Se il browser
// non espone applicationServerKey (può succedere su iOS), la
// subscription va tenuta: prima veniva disiscritta e ricreata a
// ogni sincronizzazione (mount/focus/online/ritorno in home),
// con endpoint in continuo cambiamento e finestre in cui il server
// aveva ancora l'endpoint vecchio già morto: consegna zero o
// intermittente con campanella attiva.
export function chiaveVapidDiversaCerta(applicationServerKey, chiavePubblica) {
  if (!applicationServerKey || !chiavePubblica) return false;
  try {
    const attuali = new Uint8Array(applicationServerKey);
    if (!attuali.length) return false;
    const attesi = chiaveInByte(chiavePubblica);
    return attuali.length !== attesi.length
      || attuali.some((byte, i) => byte !== attesi[i]);
  } catch {
    return false;
  }
}
