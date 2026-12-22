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
//
// Opzioni opt-in usate SOLO dal percorso chat coach->cliente
// (lib/notifica-chat-coach.js, punto 14 ordine unico 2026-12-22):
// tentativiInterni, timeoutMs, escludiEndpoint, onEsitoEndpoint e
// dettaglioTransitori. Senza queste opzioni il comportamento è
// esattamente quello di sempre per ogni altro tipo di notifica:
// due tentativi interni a 700ms, timeout 8s, esito senza dettaglio.

import { endpointPushValido, chiavePushValida } from './push-endpoint.js';

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Errore push transitorio: rete/timeout (nessuno stato HTTP), 429
// o 5xx del push service. Tutto il resto (400/401/403/404/410,
// subscription non valida) è permanente per quel dispositivo.
export function errorePushTransitorio(statoHttp) {
  const stato = Number(statoHttp || 0);
  return stato === 0 || stato === 429 || stato >= 500;
}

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
  tentativiInterni = 2,
  timeoutMs = 8000,
  escludiEndpoint = null,
  onEsitoEndpoint = null,
  dettaglioTransitori = false,
}) {
  const esclusi = escludiEndpoint ? new Set(escludiEndpoint) : null;
  const segnalaEsito = (endpoint, esitoEndpoint) => {
    if (!onEsitoEndpoint) return;
    try { onEsitoEndpoint(endpoint, esitoEndpoint); } catch { /* callback del chiamante */ }
  };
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
  if (esclusi) righe = righe.filter((riga) => !esclusi.has(riga.endpoint));
  if (!righe.length) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  }

  let inviate = 0;
  let fallite = 0;
  let falliteTransitorie = 0;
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
      segnalaEsito(riga.endpoint, 'permanente');
      await aggiorna({
        endpoint: null, p256dh: null, auth: null,
        ultimo_errore: 'Subscription non valida: ricreare alla prossima apertura.',
      }).catch(() => {});
      return;
    }

    let ultimoErrore = null;
    const tentativi = Math.max(1, Math.round(Number(tentativiInterni) || 1));
    for (let tentativo = 0; tentativo < tentativi; tentativo += 1) {
      try {
        await invia(
          { endpoint: riga.endpoint, keys: { p256dh: riga.p256dh, auth: riga.auth } },
          payload,
          { TTL: ttlPushSecondi(ttlSecondi, ttlPredefinito), urgency: 'high', timeout: timeoutMs },
        );
        ultimoErrore = null;
        break;
      } catch (e) {
        ultimoErrore = e;
        const statoHttp = Number(e?.statusCode || e?.status || 0);
        if (!errorePushTransitorio(statoHttp) || tentativo === tentativi - 1) break;
        await attesa(attesaRetryMs);
      }
    }

    if (!ultimoErrore) {
      inviate += 1;
      segnalaEsito(riga.endpoint, 'riuscito');
      await aggiorna({ ultimo_invio_at: new Date().toISOString(), ultimo_errore: null }).catch(() => {});
      return;
    }
    fallite += 1;
    const statoHttp = Number(ultimoErrore?.statusCode || ultimoErrore?.status || 0);
    const transitorio = errorePushTransitorio(statoHttp);
    if (transitorio) falliteTransitorie += 1;
    segnalaEsito(riga.endpoint, transitorio ? 'transitorio' : 'permanente');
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
  if (dettaglioTransitori) esito.falliteTransitorie = falliteTransitorie;
  if (stati.size) esito.stati = [...stati];
  if (!inviate) {
    esito.motivo = stati.size ? `push-service-${[...stati][0]}` : 'errore-invio';
    console.error(`${etichettaLog}: consegna zero:`, esito.motivo, 'fallite:', fallite);
  }
  return esito;
}
