import { supabase } from './supabase';

// Percorso separato e rimovibile: dopo la creazione del profilo
// pending, chiede al server di avvisare il coach. La rotta verifica
// token, ruolo e stato sul server e deduplica con un log dedicato.
//
// Questa funzione non lancia mai eccezioni: se la notifica non
// parte (campanella coach spenta, rete, server), la registrazione
// resta comunque riuscita e il cliente prosegue verso l'attesa.
const SCADENZA_TOTALE_MS = 25000;

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

export async function avvisaCoachNuovoCliente(accessToken) {
  try {
    let token = String(accessToken || '').trim();
    if (!token) {
      const { data } = await supabase.auth.getSession();
      token = String(data?.session?.access_token || '').trim();
    }
    if (!token) return false;

    const scadenza = Date.now() + SCADENZA_TOTALE_MS;
    for (let tentativo = 0; tentativo < 4; tentativo += 1) {
      const restante = scadenza - Date.now();
      if (restante <= 0) return false;

      let risposta;
      const controller = typeof AbortController === 'undefined' ? null : new AbortController();
      const timer = controller
        ? setTimeout(() => controller.abort(), Math.min(15000, restante))
        : null;
      let erroreRete = false;
      try {
        risposta = await fetch('/api/registrazione/notifica-nuovo-cliente', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: '{}',
          signal: controller?.signal,
        });
      } catch {
        erroreRete = true;
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (erroreRete) {
        if (tentativo === 3) return false;
        await attesa(Math.min(1500, Math.max(0, scadenza - Date.now())));
        continue;
      }

      if (risposta.ok) return true;
      if (risposta.status === 409 && tentativo < 3) {
        // Un'altra chiamata sta consegnando la stessa richiesta:
        // aspetta l'esito invece di creare un doppione.
        await attesa(Math.min(3000, Math.max(0, scadenza - Date.now())));
        continue;
      }
      if (risposta.status === 503 && tentativo < 3) {
        await attesa(Math.min(1500, Math.max(0, scadenza - Date.now())));
        continue;
      }
      return false;
    }
  } catch {
    return false;
  }
  return false;
}
