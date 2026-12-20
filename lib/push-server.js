import { createECDH } from 'node:crypto';
import webpush from 'web-push';
import { endpointPushValido, chiavePushValida } from './push-endpoint.js';

// Web Push ricostruito da zero (2026-12-18), architettura semplice:
// UNA tabella (notifiche_dispositivi) contiene scelta account+
// dispositivo ed endpoint insieme. L'invio legge solo righe
// attive=true con endpoint presente: client admin prima, client
// coach autenticato come ripiego se la lettura admin fallisce
// (GRANT service_role mancanti: era la consegna zero silenziosa).
// Niente doppia tabella subscription/preferenze, niente unione di
// client, niente filtri incrociati: erano le cause di consegna zero
// silenziosa con campanella attiva.
//
// Env Vercel: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT. La chiave pubblica viene sempre servita al telefono
// dal server (mai dal bundle client): bundle vecchio e server non
// possono più usare chiavi diverse.

const pulisciEnv = (valore) => String(valore || '').trim().replace(/^['"]|['"]$/g, '');

// iOS aggiunge sotto il titolo "from <nome Home>": il titolo push
// deve essere contestuale, mai il nome app (doppione).
export const NOME_APP_PUSH = 'VINCENZO CECORA APP COACHING';

export function titoloPush(titolo, ripiego = 'Nuovo avviso') {
  const pulito = String(titolo || '').trim();
  if (!pulito || pulito.toLocaleLowerCase('it') === NOME_APP_PUSH.toLocaleLowerCase('it')) return ripiego;
  return pulito;
}

export function chiavePubblicaVapid() {
  return pulisciEnv(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY);
}

function decodificaBase64Url(valore) {
  try {
    const testo = pulisciEnv(valore);
    if (!testo || !/^[A-Za-z0-9\-_]+={0,2}$/.test(testo)) return null;
    return Buffer.from(testo, 'base64url');
  } catch {
    return null;
  }
}

// La pubblica deve essere quella derivata dalla privata: coppia non
// corrispondente = campanella attiva e ogni invio rifiutato 401/403.
export function coppiaVapidCorrisponde(pubblica, privata) {
  const bytePubblica = decodificaBase64Url(pubblica);
  const bytePrivata = decodificaBase64Url(privata);
  if (!bytePubblica || bytePubblica.length !== 65 || bytePubblica[0] !== 0x04) return false;
  if (!bytePrivata || bytePrivata.length !== 32) return false;
  try {
    const ecdh = createECDH('prime256v1');
    ecdh.setPrivateKey(bytePrivata);
    const derivata = ecdh.getPublicKey(null, 'uncompressed');
    return derivata.length === bytePubblica.length && derivata.equals(bytePubblica);
  } catch {
    return false;
  }
}

export function statoConfigurazionePush(env = process.env) {
  const pubblica = pulisciEnv(env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || env.VAPID_PUBLIC_KEY);
  const privata = pulisciEnv(env.VAPID_PRIVATE_KEY);
  const soggetto = pulisciEnv(env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com';
  if (!pubblica || !privata) return { configurata: false, motivo: 'vapid-mancanti' };
  const bytePubblica = decodificaBase64Url(pubblica);
  const bytePrivata = decodificaBase64Url(privata);
  if (!bytePubblica || bytePubblica.length !== 65 || bytePubblica[0] !== 0x04
    || !bytePrivata || bytePrivata.length !== 32) {
    return { configurata: false, motivo: 'vapid-non-valide' };
  }
  if (!/^mailto:[^@\s]+@[^@\s]+$/.test(soggetto) && !/^https:\/\//.test(soggetto)) {
    return { configurata: false, motivo: 'vapid-subject-non-valido' };
  }
  if (!coppiaVapidCorrisponde(pubblica, privata)) {
    return { configurata: false, motivo: 'vapid-non-corrispondenti' };
  }
  return { configurata: true, motivo: null };
}

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Invia ai dispositivi attivi dell'account (cliente o coach):
// app aperta, background,
// chiusa e logout non cambiano nulla (subscription del dispositivo).
// Endpoint morto/rifiutato (401/403/404/410) o malformato: endpoint
// cancellato dalla riga, scelta "attive" conservata. Alla prossima
// apertura la campanella vede attive senza endpoint e ricrea una
// subscription fresca con la chiave server corrente.
// Restituisce sempre { inviate, fallite, configurata, motivo? }:
// motivo è sempre presente se inviate è zero, mai silenzio.
export async function inviaPushCliente(clientiInput, clienteId, { titolo, titoloEsatto = false, corpo, url = '/cliente', tag, ttlSecondi, numerino }) {
  try {
    const stato = statoConfigurazionePush();
    if (!stato.configurata) {
      console.error('Push non configurata:', stato.motivo);
      return { inviate: 0, fallite: 0, configurata: false, motivo: stato.motivo };
    }
    const clienti = (Array.isArray(clientiInput) ? clientiInput : [clientiInput]).filter(Boolean);
    if (!clienti.length) {
      return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
    }
    webpush.setVapidDetails(
      pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com',
      chiavePubblicaVapid(),
      pulisciEnv(process.env.VAPID_PRIVATE_KEY),
    );

    // Admin prima (bypassa RLS: vuoto = davvero nessun dispositivo).
    // Se la lettura admin ERRA (GRANT service_role), ripiega sul
    // client coach: la policy coach su notifiche_dispositivi gli
    // permette lettura/aggiornamento. Un vuoto coach senza errore
    // non nasconde mai righe admin, perché admin è già passato.
    let righe = null;
    let erroreLettura = null;
    for (const client of clienti) {
      try {
        const esitoLettura = await client
          .from('notifiche_dispositivi')
          .select('cliente_id, dispositivo_id, endpoint, p256dh, auth')
          .eq('cliente_id', clienteId)
          .eq('attive', true)
          .not('endpoint', 'is', null);
        if (!esitoLettura.error) { righe = esitoLettura.data || []; erroreLettura = null; break; }
        erroreLettura = esitoLettura.error;
        console.error('Lettura dispositivi push fallita:', erroreLettura.code || '');
      } catch (e) {
        erroreLettura = e;
        console.error('Lettura dispositivi push fallita:', e?.name || 'rete');
      }
    }
    if (righe === null) {
      return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
    }
    if (!righe?.length) {
      return { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
    }

    const payload = JSON.stringify({
      titolo: titoloEsatto ? String(titolo || '').trim() : titoloPush(titolo),
      // Solo la notifica coach check 20 chiede il titolo esatto:
      // il service worker deve mostrarlo così com'è, senza
      // sostituirlo con "Nuovo avviso". Per tutte le altre push
      // il flag è assente e il comportamento resta invariato.
      ...(titoloEsatto ? { titoloEsatto: true } : {}),
      corpo: String(corpo || '').slice(0, 300),
      url,
      tag: tag || 'vincenzo-cecora-app',
      ...(Number.isInteger(numerino) && numerino >= 0 ? { numerino } : {}),
    });
    let inviate = 0;
    let fallite = 0;
    const stati = new Set();

    await Promise.all(righe.map(async (riga) => {
      const aggiorna = async (patch) => {
        for (const client of clienti) {
          try {
            const { error } = await client
              .from('notifiche_dispositivi')
              .update({ ...patch, updated_at: new Date().toISOString() })
              .eq('cliente_id', riga.cliente_id)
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
          await webpush.sendNotification(
            { endpoint: riga.endpoint, keys: { p256dh: riga.p256dh, auth: riga.auth } },
            payload,
            { TTL: Number.isFinite(ttlSecondi) ? Math.min(86400, Math.max(60, Math.round(ttlSecondi))) : 86400, urgency: 'high', timeout: 8000 },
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
        await aggiorna({ ultimo_invio_at: new Date().toISOString(), ultimo_errore: null }).catch(() => {});
        return;
      }
      fallite += 1;
      const statoHttp = Number(ultimoErrore?.statusCode || ultimoErrore?.status || 0);
      stati.add(statoHttp ? String(statoHttp) : 'rete');
      console.error('Push fallita, stato push service:', statoHttp || 'sconosciuto');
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
      console.error('Push consegna zero:', esito.motivo, 'fallite:', fallite);
    }
    return esito;
  } catch (e) {
    console.error('Push non partita:', e?.name || 'errore');
    return { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-configurazione' };
  }
}

// Nome neutro per le notifiche verso il coach: stessa funzione,
// stessa tabella, cliente_id contiene l'id dell'account destinatario.
export const inviaPushAccount = inviaPushCliente;
