// Registrazione service worker unica (audit C): campanella e
// componente Offline usano lo stesso helper invece di due copie
// divergenti. updateViaCache 'none' + update() esplicito su
// registrazione esistente: una copia Home non deve restare con un
// service worker vecchio (senza handler push aggiornato) mentre la
// campanella risulta attiva.

export async function registrazioneServiceWorker({ richiediPush = false } = {}) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    if (richiediPush) throw new Error('Questo browser non supporta le notifiche.');
    return null;
  }
  let registrazione = await navigator.serviceWorker.getRegistration('/');
  if (!registrazione) {
    registrazione = await navigator.serviceWorker.register('/sw.js', {
      scope: '/', updateViaCache: 'none',
    });
  } else {
    registrazione.update().catch(() => { /* resta il worker attuale */ });
  }
  await navigator.serviceWorker.ready;
  registrazione = await navigator.serviceWorker.getRegistration('/') || registrazione;
  if (richiediPush && !('pushManager' in registrazione)) {
    throw new Error('Questo browser non supporta le notifiche.');
  }
  return registrazione;
}

// Aggiornamento con tetto temporale (ritorno visibile/focus dal
// componente Offline): al massimo una update() per intervallo.
export function creaAggiornatoreServiceWorker(intervalloMs = 5 * 60 * 1000) {
  let ultimoAggiornamento = 0;
  return (registrazione) => {
    if (!registrazione || Date.now() - ultimoAggiornamento < intervalloMs) return;
    ultimoAggiornamento = Date.now();
    registrazione.update().catch(() => { /* resta il worker attuale */ });
  };
}
