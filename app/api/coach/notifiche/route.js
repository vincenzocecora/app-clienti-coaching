import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { chiavePubblicaVapid, statoConfigurazionePush } from '../../../../lib/push-server';
import { subscriptionPushValida } from '../../../../lib/push-endpoint';

// POST /api/coach/notifiche — campanella del profilo coach.
// Stesso sistema del cliente, stessa tabella notifiche_dispositivi
// (cliente_id = id account coach), stessa scelta persistente
// account+dispositivo e subscription fresca con chiave server.
// Azioni: stato / attiva / scelta. Niente riquadro SI/NO: il coach
// attiva dalla campanella nel pannello quando vuole.
// Solo coach approvato, solo per se stesso, client admin dopo
// verifica token+profilo. Cliente e promemoria non sono toccati.
export const dynamic = 'force-dynamic';

const dispositivoValido = (id) => typeof id === 'string'
  && id.length >= 8 && id.length <= 100
  && /^[A-Za-z0-9._:-]+$/.test(id);

export async function POST(req) {
  const { user, admin, errore } = await utenteAutorizzato(req, { ruoli: ['coach'], stati: ['approved'] });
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
        errore: 'Chiavi notifiche del server non valide.',
        motivo: configPush.motivo,
      }, { status: 503 });
    }
    const sub = body.subscription || {};
    if (!subscriptionPushValida(sub)) {
      return NextResponse.json({ errore: 'Subscription non valida.' }, { status: 400 });
    }
    // Stesso telefono, altro account: l'endpoint si sposta a questo
    // account (unique su endpoint). Prima si libera l'eventuale riga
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
