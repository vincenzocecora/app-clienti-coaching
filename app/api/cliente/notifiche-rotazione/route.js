import { NextResponse } from 'next/server';
import { clientAdmin, configurazioneSupabase } from '../../../../lib/api-auth';
import { endpointPushValido, subscriptionPushValida } from '../../../../lib/push-endpoint';
import { ruotaDispositivoCoachCheck20 } from '../../../../lib/notifica-coach-check-20-dispositivi';

// POST /api/cliente/notifiche-rotazione { vecchioEndpoint, subscription }
// Service worker su pushsubscriptionchange, anche app chiusa/logout.
// Prova = conoscenza del vecchio endpoint. Aggiorna solo la riga
// attiva con quel endpoint, stesso account (cliente approvato o
// coach approvato): mai crea, mai riassegna.
export const dynamic = 'force-dynamic';

export async function POST(req) {
  if (!configurazioneSupabase()) {
    return NextResponse.json({ errore: 'Configurazione mancante.' }, { status: 500 });
  }
  const admin = clientAdmin();
  if (!admin) return NextResponse.json({ errore: 'Configurazione mancante.' }, { status: 500 });

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const vecchioEndpoint = body?.vecchioEndpoint;
  const sub = body?.subscription || {};
  if (!endpointPushValido(vecchioEndpoint) || !subscriptionPushValida(sub)
    || vecchioEndpoint === sub.endpoint) {
    return NextResponse.json({ errore: 'Rotazione non valida.' }, { status: 400 });
  }

  // Modulo separato check 20: la riga dedicata coach segue la
  // rotazione anche se nella tabella condivisa l'endpoint è già
  // stato riassegnato a un altro account sullo stesso telefono.
  await ruotaDispositivoCoachCheck20(admin, {
    vecchioEndpoint,
    subscription: sub,
  });

  const { data: riga, error } = await admin
    .from('notifiche_dispositivi')
    .select('cliente_id, dispositivo_id, attive')
    .eq('endpoint', vecchioEndpoint)
    .maybeSingle();
  if (error) return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  if (!riga || riga.attive !== true) {
    return NextResponse.json({ errore: 'Subscription non attiva.' }, { status: 410 });
  }

  const { data: profilo, error: errProfilo } = await admin
    .from('profiles')
    .select('ruolo, stato')
    .eq('id', riga.cliente_id)
    .maybeSingle();
  if (errProfilo) return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  const adesso = new Date().toISOString();
  const accountValido = profilo && profilo.stato === 'approved'
    && (profilo.ruolo === 'cliente' || profilo.ruolo === 'coach');
  if (!accountValido) {
    await admin.from('notifiche_dispositivi')
      .update({ attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso })
      .eq('endpoint', vecchioEndpoint);
    return NextResponse.json({ errore: 'Subscription non attiva.' }, { status: 410 });
  }

  const { data: esistente, error: errEsistente } = await admin
    .from('notifiche_dispositivi')
    .select('cliente_id, dispositivo_id')
    .eq('endpoint', sub.endpoint)
    .maybeSingle();
  if (errEsistente) return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  if (esistente && esistente.cliente_id !== riga.cliente_id) {
    return NextResponse.json({ errore: 'Endpoint già assegnato.' }, { status: 409 });
  }
  if (esistente) {
    // Nuovo endpoint già salvato dalla campanella: via il vecchio.
    await admin.from('notifiche_dispositivi')
      .update({ endpoint: null, p256dh: null, auth: null, updated_at: adesso })
      .eq('endpoint', vecchioEndpoint);
    return NextResponse.json({ ok: true, giaAllineata: true });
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
    .eq('attive', true)
    .select('endpoint')
    .maybeSingle();
  if (errUpdate || aggiornata?.endpoint !== sub.endpoint) {
    return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
