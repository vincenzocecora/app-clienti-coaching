// Numerino sull'icona app installata (Badging API): 0 lo rimuove.
// Browser senza supporto: nessuna azione, nessun errore.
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
