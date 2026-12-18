import webpush from 'web-push';

// Web Push (banner anche ad app chiusa). Servono in Vercel:
// NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
// (es. mailto:vcecora@gmail.com). Senza chiavi il messaggio in chat
// viene comunque salvato: la push è un di più, mai un blocco.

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

export function chiavePubblicaVapid() {
  return pulisciEnv(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY);
}

function configuraWebPush() {
  const pubblica = chiavePubblicaVapid();
  const privata = pulisciEnv(process.env.VAPID_PRIVATE_KEY);
  const soggetto = pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com';
  if (!pubblica || !privata) return false;
  webpush.setVapidDetails(soggetto, pubblica, privata);
  return true;
}

// Invia a tutti i dispositivi attivi del cliente. Le subscription morte
// (404/410: app rimossa, permesso revocato) vengono disattivate.
// Restituisce { inviate, fallite, configurata } senza mai lanciare.
export async function inviaPushCliente(admin, clienteId, { titolo, corpo, url = '/cliente', tag }) {
  try {
    return await inviaPushClienteInterna(admin, clienteId, { titolo, corpo, url, tag });
  } catch {
    // Chiavi VAPID errate o tabella non migrata: il messaggio in chat
    // resta valido, la push semplicemente non parte.
    return { inviate: 0, fallite: 0, configurata: false };
  }
}

async function inviaPushClienteInterna(clienti, clienteId, { titolo, corpo, url = '/cliente', tag }) {
  if (!configuraWebPush()) return { inviate: 0, fallite: 0, configurata: false };
  // Uno o più client in ordine di preferenza (coach autenticato, poi
  // admin; cron: solo admin): il primo che legge le subscription
  // vince, così un GRANT service_role mancante non blocca i banner.
  const lista = (Array.isArray(clienti) ? clienti : [clienti]).filter(Boolean);
  let admin = lista[0];
  let subscriptions = null;
  for (const client of lista) {
    const esito = await client
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('cliente_id', clienteId)
      .eq('attiva', true);
    if (!esito.error) { admin = client; subscriptions = esito.data; break; }
  }
  if (!subscriptions?.length) return { inviate: 0, fallite: 0, configurata: true };

  // Preferenza persistente account+dispositivo: se per un endpoint
  // la scelta salvata è "disattivate", niente banner anche se la
  // riga subscription fosse rimasta attiva per un salvataggio
  // parziale. Tabella non ancora migrata: si prosegue come prima.
  try {
    const { data: preferenze, error } = await admin
      .from('preferenze_notifiche')
      .select('endpoint, attive')
      .eq('cliente_id', clienteId)
      .eq('attive', false);
    if (!error && preferenze?.length) {
      const spenti = new Set(preferenze.map((r) => r.endpoint).filter(Boolean));
      subscriptions = subscriptions.filter((sub) => !spenti.has(sub.endpoint));
      if (!subscriptions.length) return { inviate: 0, fallite: 0, configurata: true };
    }
  } catch { /* preferenze non disponibili: subscription decide */ }

  const payload = JSON.stringify({ titolo: titoloPush(titolo), corpo, url, tag: tag || 'vincenzo-cecora-app' });
  let inviate = 0;
  let fallite = 0;
  await Promise.all(subscriptions.map(async (sub) => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        payload,
        { TTL: 86400, urgency: 'high' },
      );
      inviate += 1;
      await admin.from('push_subscriptions')
        .update({ ultimo_invio_at: new Date().toISOString(), ultimo_errore: null })
        .eq('id', sub.id);
    } catch (e) {
      fallite += 1;
      const stato = e?.statusCode || e?.status;
      const patch = { ultimo_errore: String(e?.message || e).slice(0, 300) };
      if (stato === 404 || stato === 410) patch.attiva = false;
      try { await admin.from('push_subscriptions').update(patch).eq('id', sub.id); } catch { /* tabella non ancora migrata */ }
    }
  }));
  return { inviate, fallite, configurata: true };
}
