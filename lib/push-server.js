import { createECDH } from 'node:crypto';
import webpush from 'web-push';
import { inviaPushTabella } from './push-trasporto.js';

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

// Wrapper campanella condivisa sul trasporto comune
// (lib/push-trasporto.js): tabella notifiche_dispositivi, colonna
// cliente_id, TTL predefinito 24h, payload con titolo contestuale
// e numerino. Il coach check 20 ha il suo wrapper separato sulla
// sua tabella: percorsi e log restano distinti.
export async function inviaPushCliente(clientiInput, clienteId, {
  titolo, titoloEsatto = false, corpo, url = '/cliente', tag, ttlSecondi, numerino,
  // Solo percorso chat coach->cliente (punto 14): riprove 3s/10s
  // sui soli dispositivi falliti in modo transitorio. Assenti per
  // ogni altro tipo: trasporto invariato.
  tentativiInterni, timeoutMs, escludiEndpoint, onEsitoEndpoint, dettaglioTransitori,
}) {
  try {
    const stato = statoConfigurazionePush();
    if (!stato.configurata) {
      console.error('Push non configurata:', stato.motivo);
      return { inviate: 0, fallite: 0, configurata: false, motivo: stato.motivo };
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
    webpush.setVapidDetails(
      pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com',
      chiavePubblicaVapid(),
      pulisciEnv(process.env.VAPID_PRIVATE_KEY),
    );
    return await inviaPushTabella({
      clienti: clientiInput,
      tabella: 'notifiche_dispositivi',
      colonnaAccount: 'cliente_id',
      accountId: clienteId,
      payload,
      ttlSecondi,
      ttlPredefinito: 86400,
      etichettaLog: 'Push',
      tentativiInterni,
      timeoutMs,
      escludiEndpoint,
      onEsitoEndpoint,
      dettaglioTransitori,
      invia: (subscription, corpoPayload, opzioni) =>
        webpush.sendNotification(subscription, corpoPayload, opzioni),
    });
  } catch (e) {
    console.error('Push non partita:', e?.name || 'errore');
    return { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-configurazione' };
  }
}

// Nome neutro per le notifiche verso il coach: stessa funzione,
// stessa tabella, cliente_id contiene l'id dell'account destinatario.
export const inviaPushAccount = inviaPushCliente;
