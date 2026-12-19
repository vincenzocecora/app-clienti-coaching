// Dispositivi dedicati alla notifica coach 20 minuti prima del
// check (2026-12-19, rifatta per app chiusa e sloggato).
//
// Perché una tabella separata da notifiche_dispositivi: la
// campanella condivisa usa un unico endpoint per telefono e lo
// riassegna all'ultimo account che si sincronizza sullo stesso
// dispositivo. Se dopo il logout entra un altro account, la riga
// coach condivisa sparisce e il cron non ha più dove inviare.
// Qui la subscription del coach viene specchiata in
// notifica_coach_check_20_dispositivi quando attiva la campanella
// dal pannello: logout, app chiusa e cambio account non la
// toccano. Solo il cron server la legge; nessun avviso in app,
// nessun messaggio in chat, campanella e altre notifiche intatte.

import webpush from 'web-push';
import { endpointPushValido, chiavePushValida } from './push-endpoint.js';
import {
  chiavePubblicaVapid,
  statoConfigurazionePush,
} from './push-server.js';

export const TABELLA_DISPOSITIVI_COACH_CHECK_20 =
  'notifica_coach_check_20_dispositivi';

const pulisciEnv = (valore) =>
  String(valore || '').trim().replace(/^['"]|['"]$/g, '');
const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Specchia scelta/subscription coach nella tabella dedicata.
// Chiamata solo dalla rotta campanella coach autenticata.
// Best-effort rispetto alla campanella: un errore qui viene
// registrato nei log server ma non ribalta l'attivazione già
// salvata; la migrazione va comunque eseguita prima del deploy.
export async function specchiaDispositivoCoachCheck20(admin, {
  coachId,
  dispositivoId,
  attive,
  subscription = null,
  userAgent = null,
  adesso = new Date().toISOString(),
}) {
  try {
    if (!admin || !coachId || !dispositivoId) return false;
    if (subscription?.endpoint) {
      // Stesso endpoint già specchiato per un altro coach/device:
      // libera la vecchia riga, l'endpoint è unico anche qui.
      const { error: errLibera } = await admin
        .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
        .delete()
        .eq('endpoint', subscription.endpoint)
        .or(`coach_id.neq.${coachId},dispositivo_id.neq.${dispositivoId}`);
      if (errLibera) throw errLibera;
    }
    const riga = {
      coach_id: coachId,
      dispositivo_id: dispositivoId,
      attive: attive === true,
      user_agent: String(userAgent || '').slice(0, 300) || null,
      updated_at: adesso,
      ...(subscription
        ? {
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          ultimo_errore: null,
        }
        : attive
          ? {}
          : { endpoint: null, p256dh: null, auth: null }),
    };
    const { error } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .upsert(riga, { onConflict: 'coach_id,dispositivo_id' })
      .select('coach_id')
      .single();
    if (error) throw error;
    return true;
  } catch (e) {
    console.error(
      'Notifica coach check 20: specchio dispositivo fallito:',
      e?.code || e?.name || 'errore',
    );
    return false;
  }
}

// Rotazione subscription dal service worker, anche app chiusa o
// sloggato: aggiorna anche la riga dedicata con lo stesso vecchio
// endpoint. Best-effort come sopra.
export async function ruotaDispositivoCoachCheck20(admin, {
  vecchioEndpoint,
  subscription,
  adesso = new Date().toISOString(),
}) {
  try {
    if (!admin || !vecchioEndpoint || !subscription?.endpoint) return false;
    const { error } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .update({
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        ultimo_errore: null,
        updated_at: adesso,
      })
      .eq('endpoint', vecchioEndpoint)
      .eq('attive', true);
    if (error) throw error;
    return true;
  } catch (e) {
    console.error(
      'Notifica coach check 20: rotazione dispositivo fallita:',
      e?.code || e?.name || 'errore',
    );
    return false;
  }
}

// Invio push dedicato: legge SOLO la tabella separata del modulo.
// Nessuna sessione, nessun pannello aperto, nessuna dipendenza
// dalla riga campanella condivisa: app chiusa e logout non
// cambiano nulla finché la campanella coach era attiva.
// invia e' iniettabile dai test; in produzione e' web-push.
export async function inviaPushCoachCheck20(admin, coachId, {
  titolo,
  corpo,
  url = '/coach',
  tag,
  ttlSecondi,
} = {}, invia = null) {
  const stato = statoConfigurazionePush();
  if (!stato.configurata) {
    console.error('Notifica coach check 20: push non configurata:', stato.motivo);
    return { inviate: 0, fallite: 0, configurata: false, motivo: stato.motivo };
  }
  if (!admin || !coachId) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
  }

  const { data: righe, error } = await admin
    .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
    .select('coach_id, dispositivo_id, endpoint, p256dh, auth')
    .eq('coach_id', coachId)
    .eq('attive', true)
    .not('endpoint', 'is', null);
  if (error) {
    console.error('Notifica coach check 20: lettura dispositivi dedicati fallita:', error.code || '');
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
  }
  if (!righe?.length) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
  }

  const inviaReale = invia || (async (subscription, payload, opzioni) => {
    webpush.setVapidDetails(
      pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com',
      chiavePubblicaVapid(),
      pulisciEnv(process.env.VAPID_PRIVATE_KEY),
    );
    return webpush.sendNotification(subscription, payload, opzioni);
  });

  const payload = JSON.stringify({
    titolo: String(titolo || '').trim(),
    titoloEsatto: true,
    corpo: String(corpo || '').slice(0, 300),
    url,
    tag: tag || 'notifica-coach-check-20',
  });

  let inviate = 0;
  let fallite = 0;
  const stati = new Set();

  await Promise.all(righe.map(async (riga) => {
    const aggiorna = async (patch) => {
      try {
        await admin
          .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
          .update({ ...patch, updated_at: new Date().toISOString() })
          .eq('coach_id', riga.coach_id)
          .eq('dispositivo_id', riga.dispositivo_id)
          .eq('endpoint', riga.endpoint);
      } catch { /* esito push già deciso */ }
    };

    if (!endpointPushValido(riga.endpoint)
      || !chiavePushValida(riga.p256dh, 'p256dh')
      || !chiavePushValida(riga.auth, 'auth')) {
      fallite += 1;
      stati.add('subscription-non-valida');
      await aggiorna({
        endpoint: null, p256dh: null, auth: null,
        ultimo_errore: 'Subscription non valida: ricreare alla prossima apertura.',
      });
      return;
    }

    let ultimoErrore = null;
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      try {
        await inviaReale(
          { endpoint: riga.endpoint, keys: { p256dh: riga.p256dh, auth: riga.auth } },
          payload,
          {
            TTL: Number.isFinite(ttlSecondi)
              ? Math.min(86400, Math.max(60, Math.round(ttlSecondi)))
              : 1200,
            urgency: 'high',
            timeout: 8000,
          },
        );
        ultimoErrore = null;
        break;
      } catch (e) {
        ultimoErrore = e;
        const statoHttp = Number(e?.statusCode || e?.status || 0);
        if (!(statoHttp === 0 || statoHttp === 429 || statoHttp >= 500) || tentativo === 1) break;
        await attesa(700);
      }
    }

    if (!ultimoErrore) {
      inviate += 1;
      await aggiorna({ ultimo_invio_at: new Date().toISOString(), ultimo_errore: null });
      return;
    }
    fallite += 1;
    const statoHttp = Number(ultimoErrore?.statusCode || ultimoErrore?.status || 0);
    stati.add(statoHttp ? String(statoHttp) : 'rete');
    console.error('Notifica coach check 20: push fallita, stato push service:', statoHttp || 'sconosciuto');
    const patch = { ultimo_errore: `Push service ${statoHttp || 'rete'}` };
    if ([401, 403, 404, 410].includes(statoHttp)) {
      patch.endpoint = null;
      patch.p256dh = null;
      patch.auth = null;
    }
    await aggiorna(patch);
  }));

  const esito = { inviate, fallite, configurata: true };
  if (stati.size) esito.stati = [...stati];
  if (!inviate) {
    esito.motivo = stati.size ? `push-service-${[...stati][0]}` : 'errore-invio';
    console.error('Notifica coach check 20: consegna zero:', esito.motivo, 'fallite:', fallite);
  }
  return esito;
}
