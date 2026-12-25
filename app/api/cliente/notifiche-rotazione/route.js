import { NextResponse } from 'next/server';
import { clientAdmin, configurazioneSupabase } from '../../../../lib/api-auth';
import { endpointPushValido, subscriptionPushValida } from '../../../../lib/push-endpoint';
import { ruotaDispositivoCoachCheck20 } from '../../../../lib/notifica-coach-check-20-dispositivi';
import { ruotaEndpointNotifiche } from '../../../../lib/notifiche-rotazione';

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

  // Riallineamento riga condivisa (lib/notifiche-rotazione.js).
  const esito = await ruotaEndpointNotifiche(admin, {
    vecchioEndpoint,
    subscription: sub,
  });
  if (!esito.ok) {
    return NextResponse.json({ errore: esito.errore }, { status: esito.status });
  }
  return NextResponse.json({
    ok: true,
    ...(esito.giaAllineata ? { giaAllineata: true } : {}),
  });
}
