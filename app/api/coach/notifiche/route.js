import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { chiavePubblicaVapid, statoConfigurazionePush } from '../../../../lib/push-server';
import { subscriptionPushValida } from '../../../../lib/push-endpoint';
import { specchiaDispositivoCoachCheck20 } from '../../../../lib/notifica-coach-check-20-dispositivi';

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

// Mai messaggi Postgres grezzi al telefono: codice solo nei log
// server, risposta generica riprovabile.
const erroreDb = (error) => {
  console.error('Notifiche DB fallita:', error?.code || '');
  return NextResponse.json({ errore: 'Operazione notifiche non riuscita. Riprova.' }, { status: 503 });
};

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
    if (error) return erroreDb(error);
    return NextResponse.json({
      ok: true,
      scelta: data ? data.attive === true : null,
      endpointPresente: Boolean(data?.endpoint),
      endpointCorrente: data?.endpoint || null,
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
    // Libera solo un'eventuale riga di altro account con lo stesso
    // endpoint; la riga propria resta finche' l'upsert non riesce.
    const { error: errLibera } = await admin.from('notifiche_dispositivi')
      .delete()
      .eq('endpoint', sub.endpoint)
      .neq('cliente_id', user.id);
    if (errLibera) return erroreDb(errLibera);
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
      }, { onConflict: 'cliente_id,dispositivo_id' })
      .select('cliente_id, dispositivo_id, attive, endpoint')
      .single();
    if (error) return erroreDb(error);
    if (!data?.attive || data.cliente_id !== user.id || data.endpoint !== sub.endpoint) {
      return NextResponse.json({ errore: 'Salvataggio notifiche non confermato dal server.' }, { status: 503 });
    }
    // Tetto 10 dispositivi attivi: i più vecchi spenti del tutto.
    const { data: attivi, error: errAttivi } = await admin
      .from('notifiche_dispositivi')
      .select('dispositivo_id, endpoint')
      .eq('cliente_id', user.id)
      .eq('attive', true)
      .not('endpoint', 'is', null)
      .order('updated_at', { ascending: false });
    if (errAttivi) return erroreDb(errAttivi);
    const altri = (attivi || []).filter((riga) => riga.endpoint !== sub.endpoint);
    for (const riga of altri.slice(9)) {
      const { error: errSpegni } = await admin.from('notifiche_dispositivi')
        .update({ attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso })
        .eq('cliente_id', user.id)
        .eq('dispositivo_id', riga.dispositivo_id);
      if (errSpegni) return erroreDb(errSpegni);
    }
    // Specchio dedicato notifica check 20: resta valido ad app
    // chiusa e da sloggato anche se un altro account sullo stesso
    // telefono riassegna l'endpoint nella tabella condivisa.
    await specchiaDispositivoCoachCheck20(admin, {
      coachId: user.id,
      dispositivoId,
      attive: true,
      subscription: sub,
      userAgent: body.userAgent,
      adesso,
    });
    return NextResponse.json({ ok: true, attiva: true, salvata: true, chiavePubblica });
  }

  if (body.azione === 'scelta') {
    if (typeof body.attive !== 'boolean') {
      return NextResponse.json({ errore: 'Scelta non valida.' }, { status: 400 });
    }
    // Scelta persistente senza endpoint: intento "attive" senza
    // permesso/subscription, oppure "disattivate" (endpoint sempre
    // cancellato: nessun banner possibile da questa riga).
    const rigaScelta = {
      cliente_id: user.id,
      dispositivo_id: dispositivoId,
      attive: body.attive,
      user_agent: String(body.userAgent || '').slice(0, 300) || null,
      updated_at: adesso,
      ...(body.attive ? {} : { endpoint: null, p256dh: null, auth: null }),
    };
    const { error } = await admin
      .from('notifiche_dispositivi')
      .upsert(rigaScelta, { onConflict: 'cliente_id,dispositivo_id' })
      .select('cliente_id')
      .single();
    if (error) return erroreDb(error);
    // Scelta specchiata anche nel modulo separato: spegnere la
    // campanella coach spegne pure l'avviso check 20.
    await specchiaDispositivoCoachCheck20(admin, {
      coachId: user.id,
      dispositivoId,
      attive: body.attive,
      userAgent: body.userAgent,
      adesso,
    });
    return NextResponse.json({ ok: true, scelta: body.attive, chiavePubblica });
  }

  return NextResponse.json({ errore: 'Azione non valida.' }, { status: 400 });
}
