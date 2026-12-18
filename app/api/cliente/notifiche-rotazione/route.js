import { NextResponse } from 'next/server';
import { clientAdmin, configurazioneSupabase } from '../../../../lib/api-auth';
import { endpointPushValido, subscriptionPushValida } from '../../../../lib/push-endpoint';

// POST /api/cliente/notifiche-rotazione
// { vecchioEndpoint, subscription: { endpoint, keys: { p256dh, auth } } }
//
// Chiamata dal service worker su pushsubscriptionchange, anche ad app
// chiusa e da sloggato: il browser ha ruotato la subscription e il
// server deve smettere di inviare al vecchio endpoint morto (altrimenti
// consegna zero finché l'app non viene riaperta). Non c'è sessione nel
// service worker: la prova è la conoscenza del vecchio endpoint,
// segreto noto solo a quel telefono e al server. Regole strette:
// - aggiorna SOLO una riga esistente e attiva con quel vecchio
//   endpoint, conservando cliente_id (mai crea, mai riassegna);
// - se il nuovo endpoint appartiene già a un altro cliente, rifiuta
//   (la riassegnazione tra account richiede la campanella autenticata);
// - allinea l'endpoint nelle preferenze dello stesso cliente.
export const dynamic = 'force-dynamic';

const endpointValido = endpointPushValido;

export async function POST(req) {
  if (!configurazioneSupabase()) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante sul server.' }, { status: 500 });
  }
  const admin = clientAdmin();
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante sul server.' }, { status: 500 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const vecchioEndpoint = body?.vecchioEndpoint;
  const sub = body?.subscription || {};
  if (!endpointValido(vecchioEndpoint) || !subscriptionPushValida(sub)
    || vecchioEndpoint === sub.endpoint) {
    return NextResponse.json({ errore: 'Rotazione non valida.' }, { status: 400 });
  }

  const { data: riga, error: errLettura } = await admin
    .from('push_subscriptions')
    .select('id, cliente_id, attiva')
    .eq('endpoint', vecchioEndpoint)
    .maybeSingle();
  if (errLettura) {
    console.error('Rotazione subscription, lettura fallita:', errLettura.code || '');
    return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  }
  if (!riga || riga.attiva !== true) {
    // Vecchio endpoint sconosciuto o già disattivato dal cliente:
    // niente riattivazione silenziosa.
    return NextResponse.json({ errore: 'Subscription non attiva.' }, { status: 410 });
  }
  // Cliente non più approvato (disattivato/cestinato dopo
  // l'attivazione): la rotazione non deve mantenere viva una
  // subscription che non deve ricevere banner.
  const { data: profilo, error: errProfilo } = await admin
    .from('profiles')
    .select('ruolo, stato')
    .eq('id', riga.cliente_id)
    .maybeSingle();
  if (errProfilo) return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  if (!profilo || profilo.ruolo !== 'cliente' || profilo.stato !== 'approved') {
    await admin.from('push_subscriptions')
      .update({ attiva: false, updated_at: new Date().toISOString() })
      .eq('id', riga.id);
    return NextResponse.json({ errore: 'Subscription non attiva.' }, { status: 410 });
  }

  const { data: esistente, error: errEsistente } = await admin
    .from('push_subscriptions')
    .select('id, cliente_id')
    .eq('endpoint', sub.endpoint)
    .maybeSingle();
  if (errEsistente) {
    return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  }
  if (esistente && esistente.cliente_id !== riga.cliente_id) {
    return NextResponse.json({ errore: 'Endpoint già assegnato.' }, { status: 409 });
  }
  if (esistente && esistente.id !== riga.id) {
    // Stesso cliente, riga nuova già salvata dalla campanella: la
    // vecchia va spenta per non inviare più all'endpoint morto.
    await admin.from('push_subscriptions')
      .update({ attiva: false, updated_at: new Date().toISOString() })
      .eq('id', riga.id);
    return NextResponse.json({ ok: true, giaAllineata: true });
  }

  const adesso = new Date().toISOString();
  const { data: aggiornata, error: errUpdate } = await admin
    .from('push_subscriptions')
    .update({
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      attiva: true,
      ultimo_errore: null,
      ultimo_visto_at: adesso,
      updated_at: adesso,
    })
    .eq('id', riga.id)
    .eq('endpoint', vecchioEndpoint)
    .select('id, cliente_id, endpoint, attiva')
    .maybeSingle();
  if (errUpdate || !aggiornata?.attiva || aggiornata.endpoint !== sub.endpoint) {
    console.error('Rotazione subscription, update fallito:', errUpdate?.code || '');
    return NextResponse.json({ errore: 'Rotazione non riuscita.' }, { status: 500 });
  }

  // Preferenze account+dispositivo: stesso cliente, vecchio endpoint
  // -> nuovo, così nessuna riga resta puntata all'endpoint morto.
  try {
    await admin.from('preferenze_notifiche')
      .update({ endpoint: sub.endpoint, updated_at: adesso })
      .eq('cliente_id', riga.cliente_id)
      .eq('endpoint', vecchioEndpoint);
  } catch { /* tabella non migrata: la subscription è allineata */ }

  return NextResponse.json({ ok: true });
}
