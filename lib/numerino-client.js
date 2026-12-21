// Numerino sull'icona app installata (Badging API), unico punto
// client (audit C): pagine e campanella passano da qui, mai
// setAppBadge/clearAppBadge diretti. Il service worker resta
// separato (public/sw.js): lì il numerino arriva col payload push
// ad app chiusa e non può importare questo modulo.
// 0 rimuove il numerino. Browser senza supporto: nessuna azione,
// nessun errore.
export function impostaNumerino(conteggio) {
  try {
    if (typeof navigator === 'undefined') return;
    const n = Math.max(0, Math.floor(Number(conteggio) || 0));
    if (n > 0 && typeof navigator.setAppBadge === 'function') {
      navigator.setAppBadge(n).catch(() => {});
    } else if (typeof navigator.clearAppBadge === 'function') {
      navigator.clearAppBadge().catch(() => {});
    }
  } catch { /* non supportato */ }
}

export function azzeraNumerino() {
  impostaNumerino(0);
}
