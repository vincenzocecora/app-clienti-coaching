import { fetchAutenticata } from './sessione-api.js';

// Avvisa il coach (banner push) dopo che messaggio/peso/feedback
// macro sono già salvati sul server. La rotta verifica proprietà ed
// esistenza dell'evento e deduplica con un log: chiamarla più
// volte per lo stesso evento non duplica il banner.
//
// Restituisce true se non serve riprovare (banner consegnato,
// campanella coach spenta, oppure evento ormai eliminato: 404/403
// definitivi), false se è un errore transitorio e il chiamante
// deve accodare un nuovo tentativo offline.
export async function avvisaCoach(payload, userId) {
  for (let tentativo = 0; tentativo < 4; tentativo += 1) {
    let risposta;
    try {
      risposta = await fetchAutenticata('/api/cliente/notifica-coach', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }, { userId, riprovaServer: true, timeoutMs: 15000 });
    } catch (e) {
      // Sessione di un altro account: la voce non è più nostra,
      // scartarla invece di bloccare la coda offline.
      if (/altro account/i.test(e?.message || '')) return true;
      return false;
    }
    if (risposta.ok) return true;
    if (risposta.status === 404 || risposta.status === 403) return true;
    if (risposta.status === 409 && tentativo < 3) {
      // Un'altra chiamata sta consegnando lo stesso evento:
      // aspetta e rileggi l'esito invece di accodare un doppione.
      await new Promise((risolvi) => setTimeout(risolvi, 3000));
      continue;
    }
    return false;
  }
  return false;
}
