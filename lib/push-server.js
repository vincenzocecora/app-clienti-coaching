import { createECDH } from 'node:crypto';
import webpush from 'web-push';
import { endpointPushValido, chiavePushValida } from './push-endpoint.js';

// Web Push (banner anche ad app chiusa, in background e da sloggato:
// la subscription è del dispositivo, non della sessione). Servono in
// Vercel: NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY,
// VAPID_SUBJECT (es. mailto:vcecora@gmail.com). Senza chiavi valide il
// messaggio in chat viene comunque salvato: la push è un di più, mai
// un blocco. Ma "campanella attiva + consegna zero" non deve più
// essere silenzioso: configurazione, lettura subscription ed esito
// del push service tornano sempre come `motivo` esplicito.

const pulisciEnv = (valore) => String(valore || '').trim().replace(/^['"]|['"]$/g, '');

// Identita dell'app in Home/manifest. iOS aggiunge da solo sotto il
// titolo la riga "from <nome app salvato>": il titolo push deve quindi
// essere contestuale (es. "Nuovo messaggio dal coach"), mai il nome
// app, altrimenti l'intestazione risulta duplicata.
export const NOME_APP_PUSH = 'VINCENZO CECORA APP COACHING';

export function titoloPush(titolo, ripiego = 'Nuovo avviso') {
  const pulito = String(titolo || '').trim();
  if (!pulito || pulito.toLocaleLowerCase('it') === NOME_APP_PUSH.toLocaleLowerCase('it')) return ripiego;
  return pulito;
}

// Conservata per compatibilità/test: NON è più usata per decidere
// l'invio. Il filtro sulle preferenze poteva bloccare un endpoint
// attivo (vecchia riga "disattivate", riga dispositivo con endpoint
// nullo più recente, allineamenti di migrazione) e produrre consegna
// zero con campanella correttamente attiva. La fonte autorevole per
// l'invio è push_subscriptions.attiva: la disattivazione spegne la
// riga PRIMA di salvare la preferenza (vedi rotta notifiche), quindi
// una subscription attiva va sempre tentata.
export function endpointSpentiDaPreferenze(preferenze) {
  const visti = new Set();
  const spenti = new Set();
  for (const riga of preferenze || []) {
    const endpoint = riga?.endpoint;
    if (!endpoint || visti.has(endpoint)) continue;
    visti.add(endpoint);
    if (riga.attive !== true) spenti.add(endpoint);
  }
  return spenti;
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

// La chiave pubblica deve essere quella derivata dalla privata.
// Prima veniva controllato solo che la privata esistesse: con coppia
// non corrispondente (env incollata male, chiavi rigenerate una sola
// volta su due, pubblica di un deploy e privata di un altro) la
// campanella risultava attiva e salvata, ma APNs/FCM rifiutavano
// OGNI invio (401/403): consegna zero ad app aperta, in background,
// chiusa e da sloggato, senza nessun errore visibile.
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

// Stato configurazione push senza esporre valori: usato dall'invio e
// dalla rotta campanella, così un'attivazione con chiavi non valide
// fallisce in modo visibile invece di dare un falso "attivate".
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

function preparaWebPush() {
  const stato = statoConfigurazionePush();
  if (!stato.configurata) return stato;
  try {
    webpush.setVapidDetails(
      pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com',
      chiavePubblicaVapid(),
      pulisciEnv(process.env.VAPID_PRIVATE_KEY),
    );
  } catch {
    return { configurata: false, motivo: 'vapid-non-valide' };
  }
  return stato;
}

// Unione delle subscription lette da più client (coach autenticato +
// admin, cron solo admin), deduplicate per endpoint. Prima vinceva
// il primo client che rispondeva senza errore: se la RLS gli
// restituiva zero righe (policy/is_coach/GRANT da riallineare),
// l'admin non veniva mai interrogato e la consegna era zero in
// silenzio anche con subscription attiva sul server.
export function unisciSubscriptions(liste) {
  const perEndpoint = new Map();
  for (const lista of liste || []) {
    for (const sub of lista || []) {
      if (sub?.endpoint && !perEndpoint.has(sub.endpoint)) perEndpoint.set(sub.endpoint, sub);
    }
  }
  return [...perEndpoint.values()];
}

function chiaviSubscriptionValide(sub) {
  return chiavePushValida(sub?.p256dh, 'p256dh') && chiavePushValida(sub?.auth, 'auth');
}

async function aggiornaSubscription(clienti, id, patch) {
  for (const client of clienti) {
    try {
      // Verifica la riga aggiornata: un update filtrato da RLS non
      // dà errore ma aggiorna zero righe (coach legge le subscription
      // ma non le aggiorna: deve intervenire l'admin).
      const { data, error } = await client
        .from('push_subscriptions')
        .update(patch)
        .eq('id', id)
        .select('id');
      if (!error && data?.length) return true;
    } catch { /* prova il client successivo */ }
  }
  return false;
}

const attesa = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Invia a tutti i dispositivi attivi del cliente, indipendentemente
// da app aperta/background/chiusa e da login/logout (la subscription
// resta valida finché il cliente non disattiva la campanella o il
// push service la dichiara morta). Subscription morte (404/410) o
// con chiavi malformate vengono disattivate; errori transitori del
// push service (429/5xx/rete) vengono ritentati una volta.
// Restituisce { inviate, fallite, configurata, motivo?, stati? }
// senza mai lanciare: motivo è sempre presente se inviate è zero.
export async function inviaPushCliente(admin, clienteId, { titolo, corpo, url = '/cliente', tag }) {
  try {
    return await inviaPushClienteInterna(admin, clienteId, { titolo, corpo, url, tag });
  } catch (e) {
    // Solo tipo di errore nei log server, mai endpoint/chiavi/dati.
    console.error('Push non partita:', e?.name || 'errore', String(e?.message || '').slice(0, 160));
    return { inviate: 0, fallite: 0, configurata: false, motivo: 'errore-configurazione' };
  }
}

async function inviaPushClienteInterna(clienti, clienteId, { titolo, corpo, url = '/cliente', tag }) {
  const stato = preparaWebPush();
  if (!stato.configurata) {
    console.error('Push non configurata:', stato.motivo);
    return { inviate: 0, fallite: 0, configurata: false, motivo: stato.motivo };
  }
  const lista = (Array.isArray(clienti) ? clienti : [clienti]).filter(Boolean);
  if (!lista.length) {
    return { inviate: 0, fallite: 0, configurata: true, motivo: 'errore-lettura-subscription' };
  }

  // Tutti i client vengono interrogati e le righe unite: un vuoto da
  // RLS su un client non deve nascondere le righe visibili all'altro.
  const perEndpoint = new Map();
  let lettureRiuscite = 0;
  for (const client of lista) {
    try {
      const { data, error } = await client
        .from('push_subscriptions')
        .select('id, endpoint, p256dh, auth')
        .eq('cliente_id', clienteId)
        .eq('attiva', true);
      if (error) {
        console.error('Lettura subscription push fallita:', error.code || '', String(error.message || '').slice(0, 120));
        continue;
      }
      lettureRiuscite += 1;
      for (const sub of data || []) {
        if (!sub?.endpoint) continue;
        const voce = perEndpoint.get(sub.endpoint) || { sub, clienti: [] };
        if (!voce.clienti.includes(client)) voce.clienti.push(client);
        perEndpoint.set(sub.endpoint, voce);
      }
    } catch (e) {
      console.error('Lettura subscription push fallita:', e?.name || 'errore');
    }
  }
  const voci = [...perEndpoint.values()];
  if (!voci.length) {
    return {
      inviate: 0,
      fallite: 0,
      configurata: true,
      motivo: lettureRiuscite ? 'nessuna-subscription-attiva' : 'errore-lettura-subscription',
    };
  }

  const payload = JSON.stringify({ titolo: titoloPush(titolo), corpo, url, tag: tag || 'vincenzo-cecora-app' });
  let inviate = 0;
  let fallite = 0;
  const stati = new Set();
  await Promise.all(voci.map(async ({ sub, clienti: clientiSub }) => {
    if (!endpointPushValido(sub.endpoint) || !chiaviSubscriptionValide(sub)) {
      // Endpoint non di un push service noto o chiavi malformate:
      // mai tentare la POST (SSRF / invio destinato a fallire) e
      // spegni la riga, la campanella la ricreerà pulita.
      fallite += 1;
      stati.add('subscription-non-valida');
      await aggiornaSubscription(clientiSub, sub.id, {
        attiva: false,
        ultimo_errore: 'Subscription non valida: riattivare la campanella.',
        updated_at: new Date().toISOString(),
      });
      return;
    }
    let ultimoErrore = null;
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
          // Timeout esplicito: un push service lento non deve tenere
          // aperta la rotta messaggio coach fino al timeout del
          // client (che poi ritentava e duplicava il messaggio).
          { TTL: 86400, urgency: 'high', timeout: 8000 },
        );
        ultimoErrore = null;
        break;
      } catch (e) {
        ultimoErrore = e;
        const statoHttp = Number(e?.statusCode || e?.status || 0);
        // Riprova solo su rifiuto esplicito transitorio (429/5xx):
        // su timeout/rete il push service potrebbe aver già accettato
        // e una seconda POST rinotificherebbe lo stesso banner.
        const transitorio = statoHttp === 429 || statoHttp >= 500;
        if (!transitorio || tentativo === 1) break;
        await attesa(700);
      }
    }
    if (!ultimoErrore) {
      inviate += 1;
      // L'aggiornamento del log non deve trasformare una consegna
      // riuscita in un fallimento.
      await aggiornaSubscription(clientiSub, sub.id, {
        ultimo_invio_at: new Date().toISOString(),
        ultimo_errore: null,
        updated_at: new Date().toISOString(),
      });
      return;
    }
    fallite += 1;
    const statoHttp = Number(ultimoErrore?.statusCode || ultimoErrore?.status || 0);
    stati.add(statoHttp ? String(statoHttp) : 'rete');
    // Solo stato HTTP del push service nei log (401/403 = VAPID non
    // corrispondente alla subscription, 404/410 = subscription morta).
    console.error('Push fallita, stato push service:', statoHttp || 'sconosciuto');
    const patch = {
      ultimo_errore: String(ultimoErrore?.message || ultimoErrore).slice(0, 300),
      updated_at: new Date().toISOString(),
    };
    if (statoHttp === 404 || statoHttp === 410) patch.attiva = false;
    if (statoHttp === 401 || statoHttp === 403) {
      // Subscription creata con una chiave VAPID precedente (o copia
      // Home riaggiunta dopo rigenerazione chiavi): il browser può
      // non esporre applicationServerKey, quindi lato client sembra
      // valida ma ogni invio viene rifiutato. Spegni la riga con un
      // marcatore riconoscibile: la sincronizzazione campanella la
      // vede (richiedeRicreazione) e ricrea la subscription con la
      // chiave corrente invece di restare attiva con consegna zero.
      patch.attiva = false;
      patch.ultimo_errore = `VAPID subscription non valida (${statoHttp}): ricreare la subscription.`;
    }
    await aggiornaSubscription(clientiSub, sub.id, patch);
  }));

  const esito = { inviate, fallite, configurata: true };
  if (stati.size) esito.stati = [...stati];
  if (!inviate) {
    esito.motivo = stati.size ? `push-service-${[...stati][0]}` : 'errore-invio';
    console.error('Push consegna zero:', esito.motivo, 'fallite:', fallite);
  }
  return esito;
}
