// Validazione subscription Web Push condivisa da rotte e invio.
// L'endpoint arriva dal browser del cliente e il server ci fa una POST
// firmata VAPID: accettare un URL https qualsiasi trasformerebbe la
// rotta in un vettore SSRF verso host interni/terzi. Sono ammessi solo
// i push service reali dei browser supportati (Chrome/Brave/Samsung:
// FCM; Firefox: Mozilla; Safari/iOS: Apple; Edge: WNS), solo https,
// niente credenziali, niente porte non standard, niente fragment.

const HOST_ESATTI = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
  'notify.windows.com',
]);

const SUFFISSI_HOST = [
  '.push.apple.com',
  '.notify.windows.com',
];

export function endpointPushValido(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length < 20 || endpoint.length > 2000) return false;
  let url;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;
  if (url.username || url.password || url.hash) return false;
  if (url.port && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  if (!host || host.endsWith('.')) return false;
  // Niente IP letterali (privati, link-local, metadata cloud inclusi):
  // i push service veri sono sempre nomi host.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.includes(':')) return false;
  if (HOST_ESATTI.has(host)) return true;
  return SUFFISSI_HOST.some((suffisso) => host.endsWith(suffisso) && host.length > suffisso.length);
}

function decodificaBase64Url(valore) {
  if (typeof valore !== 'string' || !/^[A-Za-z0-9\-_]+={0,2}$/.test(valore)) return null;
  try {
    if (typeof Buffer !== 'undefined') return Buffer.from(valore, 'base64url');
    const base64 = valore.replace(/-/g, '+').replace(/_/g, '/');
    const grezzo = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
    return Uint8Array.from([...grezzo].map((c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

// p256dh: punto EC P-256 non compresso (65 byte, prefisso 0x04).
// auth: segreto di almeno 16 byte. Lunghezze diverse = subscription
// malformata o manomessa: il push service la rifiuterebbe comunque,
// meglio non salvarla e non tentare l'invio.
export function chiavePushValida(valore, tipo) {
  const byte = decodificaBase64Url(valore);
  if (!byte) return false;
  if (tipo === 'p256dh') return byte.length === 65 && byte[0] === 0x04;
  if (tipo === 'auth') return byte.length >= 16 && byte.length <= 64;
  return false;
}

export function subscriptionPushValida(subscription) {
  return Boolean(subscription)
    && endpointPushValido(subscription.endpoint)
    && chiavePushValida(subscription.keys?.p256dh, 'p256dh')
    && chiavePushValida(subscription.keys?.auth, 'auth');
}
