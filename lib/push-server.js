import webpush from 'web-push';

// Web Push (banner anche ad app chiusa). Servono in Vercel:
// NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT
// (es. mailto:vcecora@gmail.com). Senza chiavi il messaggio in chat
// viene comunque salvato: la push è un di più, mai un blocco.

export function chiavePubblicaVapid() {
  return process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || process.env.VAPID_PUBLIC_KEY || '';
}

function configuraWebPush() {
  const pubblica = chiavePubblicaVapid();
  const privata = process.env.VAPID_PRIVATE_KEY || '';
  const soggetto = process.env.VAPID_SUBJECT || 'mailto:vcecora@gmail.com';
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

async function inviaPushClienteInterna(admin, clienteId, { titolo, corpo, url = '/cliente', tag }) {
  if (!configuraWebPush()) return { inviate: 0, fallite: 0, configurata: false };
  const { data: subscriptions, error } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .eq('cliente_id', clienteId)
    .eq('attiva', true);
  if (error || !subscriptions?.length) return { inviate: 0, fallite: 0, configurata: true };

  const payload = JSON.stringify({ titolo, corpo, url, tag: tag || 'vincenzo-cecora-app' });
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
