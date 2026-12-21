// Trasporto push di basso livello (audit C): UNA sola meccanica di
// lettura righe attive, validazione subscription, invio con un
// retry su rete/429/5xx e aggiornamento esito sulla riga.
// Parametrizzato per tabella/colonna account/TTL/payload: i tipi di
// notifica restano separati nei wrapper che lo chiamano
// (lib/push-server.js per la campanella condivisa,
// lib/notifica-coach-check-20-dispositivi.js per il coach check 20
// push-only): tabelle, log e payload non si mescolano mai, qui
// cambia solo la meccanica comune.
//
// `invia(subscription, payload, opzioni)` è iniettabile dai test; in
// produzione i wrapper passano web-push già configurato VAPID.

import { endpointPushValido, chiavePushValida } from './push-endpoint.js';

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

export function ttlPushSecondi(ttlSecondi, predefinito) {
  return Number.isFinite(ttlSecondi)
    ? Math.min(86400, Math.max(60, Math.round(ttlSecondi)))
    : predefinito;
}

// Restituisce sempre { inviate, fallite, configurata: true, stati?,
// motivo? }: motivo è sempre presente se inviate è zero, mai silenzio.
// Endpoint morto/rifiutato (401/403/404/410) o malformato: endpoint
// cancellato dalla riga, scelta "attive" conservata. Alla prossima
// apertura la campanella vede attive senza endpoint e ricrea una
// subscription fresca con la chiave server corrente.
export async function inviaPushTabella({
  clienti: clientiInput,
  tabella,
  colonnaAccount,
  accountId,
  payload,
  ttlSecondi,
  ttlPredefinito = 86400,
  invia,
  etichettaLog = 'Push',
  attesaRetryMs = 700,
}) {
  const clienti = (Array.isArray(clientiInput) ? clientiInput : [clientiInput]).filter(Boolean);
  if (!clienti.length || !accountId) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
  }

  // Admin prima (bypassa RLS: vuoto = davvero nessun dispositivo).
  // Se la lettura admin ERRA (GRANT service_role), ripiega sul
  // client successivo passato dal wrapper: un vuoto senza errore
  // non nasconde mai righe già lette, perché si ferma al primo
  // client che risponde senza errore.
  let righe = null;
  for (const client of clienti) {
    try {
      const esitoLettura = await client
        .from(tabella)
        .select(`${colonnaAccount}, dispositivo_id, endpoint, p256dh, auth`)
        .eq(colonnaAccount, accountId)
        .eq('attive', true)
        .not('endpoint', 'is', null);
      if (!esitoLettura.error) { righe = esitoLettura.data || []; break; }
      console.error(`${etichettaLog}: lettura dispositivi push fallita:`, esitoLettura.error.code || '');
    } catch (e) {
      console.error(`${etichettaLog}: lettura dispositivi push fallita:`, e?.name || 'rete');
    }
  }
  if (righe === null) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
  }
  if (!righe.length) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  }

  let inviate = 0;
  let fallite = 0;
  const stati = new Set();

  await Promise.all(righe.map(async (riga) => {
    const aggiorna = async (patch) => {
      for (const client of clienti) {
        try {
          const { error } = await client
            .from(tabella)
            .update({ ...patch, updated_at: new Date().toISOString() })
            .eq(colonnaAccount, riga[colonnaAccount])
            .eq('dispositivo_id', riga.dispositivo_id)
            .eq('endpoint', riga.endpoint);
          if (!error) return;
        } catch { /* prova il client successivo */ }
      }
    };

    if (!endpointPushValido(riga.endpoint)
      || !chiavePushValida(riga.p256dh, 'p256dh')
      || !chiavePushValida(riga.auth, 'auth')) {
      fallite += 1;
      stati.add('subscription-non-valida');
      await aggiorna({
        endpoint: null, p256dh: null, auth: null,
        ultimo_errore: 'Subscription non valida: ricreare alla prossima apertura.',
      }).catch(() => {});
      return;
    }

    let ultimoErrore = null;
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      try {
        await invia(
          { endpoint: riga.endpoint, keys: { p256dh: riga.p256dh, auth: riga.auth } },
          payload,
          { TTL: ttlPushSecondi(ttlSecondi, ttlPredefinito), urgency: 'high', timeout: 8000 },
        );
        ultimoErrore = null;
        break;
      } catch (e) {
        ultimoErrore = e;
        const statoHttp = Number(e?.statusCode || e?.status || 0);
        if (!(statoHttp === 0 || statoHttp === 429 || statoHttp >= 500) || tentativo === 1) break;
        await attesa(attesaRetryMs);
      }
    }

    if (!ultimoErrore) {
      inviate += 1;
      await aggiorna({ ultimo_invio_at: new Date().toISOString(), ultimo_errore: null }).catch(() => {});
      return;
    }
    fallite += 1;
    const statoHttp = Number(ultimoErrore?.statusCode || ultimoErrore?.status || 0);
    stati.add(statoHttp ? String(statoHttp) : 'rete');
    console.error(`${etichettaLog}: push fallita, stato push service:`, statoHttp || 'sconosciuto');
    const patch = { ultimo_errore: `Push service ${statoHttp || 'rete'}` };
    if ([401, 403, 404, 410].includes(statoHttp)) {
      patch.endpoint = null;
      patch.p256dh = null;
      patch.auth = null;
    }
    await aggiorna(patch).catch(() => {});
  }));

  const esito = { inviate, fallite, configurata: true };
  if (stati.size) esito.stati = [...stati];
  if (!inviate) {
    esito.motivo = stati.size ? `push-service-${[...stati][0]}` : 'errore-invio';
    console.error(`${etichettaLog}: consegna zero:`, esito.motivo, 'fallite:', fallite);
  }
  return esito;
}
