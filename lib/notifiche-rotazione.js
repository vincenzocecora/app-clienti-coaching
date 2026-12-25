// Rotazione endpoint push, riallineamento (punto 21 audit21):
// logica server della rotta /api/cliente/notifiche-rotazione,
// separata per essere provabile con mock. Prova = conoscenza del
// vecchio endpoint. Aggiorna solo la riga attiva con quel
// endpoint, stesso account (cliente/coach approvato): mai crea,
// mai riassegna a un altro account, campanella intatta.
//
// Riallineamento: se il nuovo endpoint è già salvato su un'altra
// riga dello stesso account (campanella risincronizzata prima del
// service worker), quella riga diventa l'attiva con chiavi fresche
// e la vecchia riga perde endpoint/chiavi (scelta conservata):
// prima restavano chiavi vecchie e attive potenzialmente false
// sulla riga col nuovo endpoint, consegna zero in silenzio.

export async function ruotaEndpointNotifiche(admin, {
  vecchioEndpoint,
  subscription: sub,
  adesso = new Date().toISOString(),
}) {
  const { data: riga, error } = await admin
    .from('notifiche_dispositivi')
    .select('cliente_id, dispositivo_id, attive')
    .eq('endpoint', vecchioEndpoint)
    .maybeSingle();
  if (error) return { status: 500, errore: 'Rotazione non riuscita.' };
  if (!riga || riga.attive !== true) {
    return { status: 410, errore: 'Subscription non attiva.' };
  }

  const { data: profilo, error: errProfilo } = await admin
    .from('profiles')
    .select('ruolo, stato')
    .eq('id', riga.cliente_id)
    .maybeSingle();
  if (errProfilo) return { status: 500, errore: 'Rotazione non riuscita.' };
  const accountValido = profilo && profilo.stato === 'approved'
    && (profilo.ruolo === 'cliente' || profilo.ruolo === 'coach');
  if (!accountValido) {
    await admin.from('notifiche_dispositivi')
      .update({ attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso })
      .eq('endpoint', vecchioEndpoint)
      .eq('cliente_id', riga.cliente_id);
    return { status: 410, errore: 'Subscription non attiva.' };
  }

  const { data: esistente, error: errEsistente } = await admin
    .from('notifiche_dispositivi')
    .select('cliente_id, dispositivo_id')
    .eq('endpoint', sub.endpoint)
    .maybeSingle();
  if (errEsistente) return { status: 500, errore: 'Rotazione non riuscita.' };
  if (esistente && esistente.cliente_id !== riga.cliente_id) {
    return { status: 409, errore: 'Endpoint già assegnato.' };
  }
  if (esistente) {
    // Nuovo endpoint già salvato: riallinea quella riga (attiva,
    // chiavi fresche) e libera la vecchia, nello stesso account.
    const { error: errRiallinea } = await admin.from('notifiche_dispositivi')
      .update({
        attive: true,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        ultimo_errore: null,
        updated_at: adesso,
      })
      .eq('endpoint', sub.endpoint)
      .eq('cliente_id', riga.cliente_id);
    if (errRiallinea) return { status: 500, errore: 'Rotazione non riuscita.' };
    const { error: errLibera } = await admin.from('notifiche_dispositivi')
      .update({ endpoint: null, p256dh: null, auth: null, updated_at: adesso })
      .eq('endpoint', vecchioEndpoint)
      .eq('cliente_id', riga.cliente_id);
    if (errLibera) return { status: 500, errore: 'Rotazione non riuscita.' };
    return { status: 200, ok: true, giaAllineata: true };
  }

  const { data: aggiornata, error: errUpdate } = await admin
    .from('notifiche_dispositivi')
    .update({
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      ultimo_errore: null,
      updated_at: adesso,
    })
    .eq('endpoint', vecchioEndpoint)
    .eq('cliente_id', riga.cliente_id)
    .eq('attive', true)
    .select('endpoint')
    .maybeSingle();
  if (errUpdate || aggiornata?.endpoint !== sub.endpoint) {
    return { status: 500, errore: 'Rotazione non riuscita.' };
  }
  return { status: 200, ok: true };
}
