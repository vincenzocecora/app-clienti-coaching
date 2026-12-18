import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { chiavePubblicaVapid } from '../../../../lib/push-server';

// POST /api/cliente/notifiche
// { azione: 'stato', endpoint }  -> { attiva, chiavePubblica }
// { azione: 'attiva', subscription, userAgent } -> salva/riassegna il dispositivo
// { azione: 'disattiva', endpoint } -> disattiva il dispositivo
// { azione: 'richiesta-iniziale' } -> consuma in modo atomico il
//   riquadro SI/NO del primo accesso / riapprovazione: { mostra }
// { azione: 'risposta-richiesta' } -> compatibilità vecchi client:
//   segna risposta al riquadro SI/NO (profiles.richiedi_notifiche)
// Solo cliente approvato, solo per se stesso. L'endpoint è unico: se lo
// stesso telefono passa a un altro account, la subscription si sposta.
//
// Le operazioni sulla propria subscription passano PRIMA dal client
// dell'utente autenticato (policy "cliente gestisce proprie
// subscription" + GRANT authenticated della migrazione): funzionano
// anche se al ruolo service_role manca il GRANT di tabella (service
// role bypassa la RLS, non i GRANT — causa del "Verifica account
// non riuscita." con campanella sbarrata). Il client admin resta
// ripiego per riassegnare un endpoint già di un altro account e per
// consumare il flag del riquadro; la migrazione
// 20261218_notifiche_grant_service_role.sql aggiunge i GRANT e una
// RPC atomica per il consumo.

function endpointValido(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 2000) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:';
  } catch {
    return false;
  }
}

function chiaveValida(valore) {
  return typeof valore === 'string' && valore.length >= 20 && valore.length <= 300
    && /^[A-Za-z0-9\-_=]+$/.test(valore);
}

// Prova l'operazione con il client utente e, solo se fallisce, con
// l'admin. Restituisce il primo esito senza errore, altrimenti
// l'ultimo errore incontrato.
async function conRipiegoAdmin(utente, admin, operazione) {
  const primo = await operazione(utente);
  if (!primo.error || !admin) return primo;
  const secondo = await operazione(admin);
  return secondo.error ? secondo : secondo;
}

export async function POST(req) {
  const { user, admin, utente, errore } = await utenteAutorizzato(req, { ruoli: ['cliente'], stati: ['approved'] });
  if (errore) return errore;

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const chiavePubblica = chiavePubblicaVapid();

  if (body?.azione === 'richiesta-iniziale' || body?.azione === 'risposta-richiesta') {
    // Consumo atomico PRIMA di mostrare il riquadro: l'update riesce
    // solo se il flag è ancora true, quindi una sola richiesta (primo
    // accesso assoluto, oppure primo dopo riattivazione dal coach)
    // riceve mostra=true. Refresh, accessi successivi, doppie schede
    // o risposte SI/NO non riuscite sul server non possono farlo
    // ricomparire: il flag è già false da quando è stato mostrato.
    // Se questa chiamata fallisce prima dell'update, il riquadro non
    // viene mostrato e resta disponibile per il prossimo accesso.
    // RPC security definer (migrazione grant): consuma solo il flag
    // dell'utente autenticato, senza dipendere dai GRANT di tabella
    // del service_role. Se la RPC non esiste ancora, ripiego admin.
    const rpc = await utente.rpc('consuma_richiesta_notifiche');
    if (!rpc.error) {
      return NextResponse.json({
        ok: true,
        mostra: rpc.data === true,
        richiediNotifiche: false,
        chiavePubblica,
      });
    }
    const { data, error } = await admin
      .from('profiles')
      .update({ richiedi_notifiche: false })
      .eq('id', user.id)
      .eq('ruolo', 'cliente')
      .eq('stato', 'approved')
      .eq('richiedi_notifiche', true)
      .select('id')
      .maybeSingle();
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, mostra: Boolean(data), richiediNotifiche: false, chiavePubblica });
  }

  if (body?.azione === 'stato') {
    if (!endpointValido(body.endpoint)) {
      return NextResponse.json({ attiva: false, chiavePubblica });
    }
    const { data, error } = await conRipiegoAdmin(utente, admin, (client) => client
      .from('push_subscriptions')
      .select('id, attiva')
      .eq('cliente_id', user.id)
      .eq('endpoint', body.endpoint)
      .maybeSingle());
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({ attiva: Boolean(data?.attiva), chiavePubblica });
  }

  if (body?.azione === 'attiva') {
    if (!chiavePubblica || !String(process.env.VAPID_PRIVATE_KEY || '').trim()) {
      return NextResponse.json({ errore: 'Notifiche non ancora configurate sul server.' }, { status: 503 });
    }
    const sub = body.subscription || {};
    if (!endpointValido(sub.endpoint) || !chiaveValida(sub.keys?.p256dh) || !chiaveValida(sub.keys?.auth)) {
      return NextResponse.json({ errore: 'Subscription non valida.' }, { status: 400 });
    }
    const adesso = new Date().toISOString();
    const riga = {
      cliente_id: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
      user_agent: String(body.userAgent || '').slice(0, 300) || null,
      attiva: true,
      ultimo_errore: null,
      updated_at: adesso,
      ultimo_visto_at: adesso,
    };
    // Client utente: salva la propria subscription con RLS. Se
    // l'endpoint appartiene ancora a un altro account sullo stesso
    // telefono, l'upsert utente viene rifiutato dalla policy e il
    // ripiego admin riassegna la riga a questo cliente.
    const { data: salvata, error } = await conRipiegoAdmin(utente, admin, (client) => client
      .from('push_subscriptions')
      .upsert(riga, { onConflict: 'endpoint' })
      .select('id, cliente_id, endpoint, attiva')
      .single());
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    // "Attivate" solo con la riga davvero salvata sul server per questo
    // cliente e questo dispositivo: se la verifica non torna, il client
    // deve lasciare la campanella sbarrata.
    if (!salvata?.attiva || salvata.cliente_id !== user.id || salvata.endpoint !== sub.endpoint) {
      return NextResponse.json({ errore: 'Salvataggio notifiche non confermato dal server.' }, { status: 500 });
    }
    return NextResponse.json({ ok: true, attiva: true, salvata: true, chiavePubblica });
  }

  if (body?.azione === 'disattiva') {
    if (!endpointValido(body.endpoint)) {
      return NextResponse.json({ ok: true, attiva: false, chiavePubblica });
    }
    const { error } = await conRipiegoAdmin(utente, admin, (client) => client
      .from('push_subscriptions')
      .update({ attiva: false, updated_at: new Date().toISOString() })
      .eq('cliente_id', user.id)
      .eq('endpoint', body.endpoint));
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, attiva: false, chiavePubblica });
  }

  return NextResponse.json({ errore: 'Azione non valida.' }, { status: 400 });
}
