import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { chiavePubblicaVapid, statoConfigurazionePush } from '../../../../lib/push-server';
import { subscriptionPushValida } from '../../../../lib/push-endpoint';

// POST /api/cliente/notifiche — sistema ricostruito da zero.
// Una sola tabella: notifiche_dispositivi (cliente_id, dispositivo_id,
// attive, endpoint, p256dh, auth). Scelta ed endpoint stanno insieme:
// impossibile che una vecchia preferenza blocchi un endpoint attivo.
//
// Azioni:
// { azione:'stato', dispositivoId }
//   -> { scelta: true|false|null, endpointPresente, ricrea,
//        chiavePubblica, pushConfigurata, motivoPush }
// { azione:'attiva', dispositivoId, subscription, userAgent }
//   -> attive=true + endpoint salvato (riassegna se era di altro account)
// { azione:'scelta', dispositivoId, attive, userAgent }
//   -> solo scelta persistente; attive=false cancella anche endpoint
// { azione:'richiesta-iniziale'|'risposta-richiesta', token }
//   -> riquadro SI/NO una volta (lease RPC esistenti)
//
// Solo cliente approvato, solo per se stesso. Operazioni con client
// admin dopo verifica token+profilo: un solo percorso, niente
// ripieghi utente/admin che divergevano.
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const dispositivoValido = (id) => typeof id === 'string'
  && id.length >= 8 && id.length <= 100
  && /^[A-Za-z0-9._:-]+$/.test(id);

export async function POST(req) {
  const { user, admin, utente, errore } = await utenteAutorizzato(req, { ruoli: ['cliente'], stati: ['approved'] });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  }

  let body;
  try { body = await req.json(); } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const chiavePubblica = chiavePubblicaVapid();
  const configPush = statoConfigurazionePush();

  // Riquadro SI/NO primo accesso / riapprovazione: lease 10 minuti,
  // consumo atomico solo alla risposta. Una volta e basta.
  if (body?.azione === 'richiesta-iniziale' || body?.azione === 'risposta-richiesta') {
    const token = String(body.token || '');
    if (!UUID.test(token)) {
      return NextResponse.json({ errore: 'Token richiesta non valido.' }, { status: 400 });
    }
    const rpc = body.azione === 'richiesta-iniziale'
      ? await utente.rpc('prendi_richiesta_notifiche', { token_input: token })
      : await utente.rpc('rispondi_richiesta_notifiche', { token_input: token });
    if (rpc.error) {
      console.error('Richiesta notifiche RPC fallita:', rpc.error.code || '');
      return NextResponse.json(
        { errore: 'Richiesta notifiche non disponibile. Riprova.', motivo: 'richiesta-non-configurata' },
        { status: 503 },
      );
    }
    return NextResponse.json({
      ok: true,
      mostra: body.azione === 'richiesta-iniziale' && rpc.data === true,
      consumata: body.azione === 'risposta-richiesta' && rpc.data === true,
      chiavePubblica,
    });
  }

  if (!dispositivoValido(body?.dispositivoId)) {
    return NextResponse.json({ errore: 'Dispositivo non valido.' }, { status: 400 });
  }
  const dispositivoId = body.dispositivoId;
  const adesso = new Date().toISOString();

  if (body.azione === 'stato') {
    const { data, error } = await admin
      .from('notifiche_dispositivi')
      .select('attive, endpoint, ultimo_errore')
      .eq('cliente_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .maybeSingle();
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({
      ok: true,
      scelta: data ? data.attive === true : null,
      endpointPresente: Boolean(data?.endpoint),
      // Attive ma endpoint cancellato dopo rifiuto push service:
      // il telefono deve disiscrivere la vecchia subscription e
      // crearne una fresca con la chiave server corrente.
      ricrea: Boolean(data?.attive && !data?.endpoint && data?.ultimo_errore),
      chiavePubblica,
      pushConfigurata: configPush.configurata,
      motivoPush: configPush.motivo,
    });
  }

  if (body.azione === 'attiva') {
    if (!configPush.configurata) {
      console.error('Attivazione notifiche bloccata, configurazione push:', configPush.motivo);
      return NextResponse.json({
        errore: 'Chiavi notifiche del server non valide: avvisa il coach.',
        motivo: configPush.motivo,
      }, { status: 503 });
    }
    const sub = body.subscription || {};
    if (!subscriptionPushValida(sub)) {
      return NextResponse.json({ errore: 'Subscription non valida.' }, { status: 400 });
    }
    // Stesso telefono, altro account: l'endpoint si sposta a questo
    // cliente (unique su endpoint). Prima si libera l'eventuale riga
    // di questo account+dispositivo con endpoint diverso.
    await admin.from('notifiche_dispositivi')
      .delete()
      .eq('cliente_id', user.id)
      .eq('dispositivo_id', dispositivoId);
    const { data, error } = await admin
      .from('notifiche_dispositivi')
      .upsert({
        cliente_id: user.id,
        dispositivo_id: dispositivoId,
        attive: true,
        endpoint: sub.endpoint,
        p256dh: sub.keys.p256dh,
        auth: sub.keys.auth,
        user_agent: String(body.userAgent || '').slice(0, 300) || null,
        ultimo_errore: null,
        updated_at: adesso,
      }, { onConflict: 'endpoint' })
      .select('cliente_id, dispositivo_id, attive, endpoint')
      .single();
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    if (!data?.attive || data.cliente_id !== user.id || data.endpoint !== sub.endpoint) {
      return NextResponse.json({ errore: 'Salvataggio notifiche non confermato dal server.' }, { status: 500 });
    }
    // Tetto 10 dispositivi attivi: i più vecchi spenti del tutto.
    const { data: attivi } = await admin
      .from('notifiche_dispositivi')
      .select('dispositivo_id, endpoint')
      .eq('cliente_id', user.id)
      .eq('attive', true)
      .order('updated_at', { ascending: false });
    for (const riga of (attivi || []).slice(10)) {
      if (riga.endpoint === sub.endpoint) continue;
      await admin.from('notifiche_dispositivi')
        .update({ attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso })
        .eq('cliente_id', user.id)
        .eq('dispositivo_id', riga.dispositivo_id);
    }
    return NextResponse.json({ ok: true, attiva: true, salvata: true, chiavePubblica });
  }

  if (body.azione === 'scelta') {
    if (typeof body.attive !== 'boolean') {
      return NextResponse.json({ errore: 'Scelta non valida.' }, { status: 400 });
    }
    // Scelta persistente senza endpoint: intento "attive" senza
    // permesso/subscription, oppure "disattivate" (endpoint sempre
    // cancellato: nessun banner possibile da questa riga).
    const patch = body.attive
      ? { attive: true, updated_at: adesso }
      : { attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso };
    const { data: esistente, error: errLettura } = await admin
      .from('notifiche_dispositivi')
      .select('cliente_id')
      .eq('cliente_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .maybeSingle();
    if (errLettura) return NextResponse.json({ errore: errLettura.message }, { status: 500 });
    const operazione = esistente
      ? admin.from('notifiche_dispositivi').update(patch)
        .eq('cliente_id', user.id).eq('dispositivo_id', dispositivoId)
      : admin.from('notifiche_dispositivi').insert({
        cliente_id: user.id,
        dispositivo_id: dispositivoId,
        attive: body.attive,
        endpoint: null, p256dh: null, auth: null,
        user_agent: String(body.userAgent || '').slice(0, 300) || null,
        updated_at: adesso,
      });
    const { error } = await operazione.select('cliente_id').single();
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, scelta: body.attive, chiavePubblica });
  }

  return NextResponse.json({ errore: 'Azione non valida.' }, { status: 400 });
}
