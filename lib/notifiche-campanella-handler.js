// Handler condiviso delle rotte campanella (audit C): stessa
// meccanica stato/attiva/scelta per cliente e coach, endpoint e
// ruolo separati nelle due rotte che lo chiamano
// (app/api/cliente/notifiche, app/api/coach/notifiche).
// Una sola tabella: notifiche_dispositivi (cliente_id,
// dispositivo_id, attive, endpoint, p256dh, auth). Scelta ed
// endpoint stanno insieme: impossibile che una vecchia preferenza
// blocchi un endpoint attivo.
//
// Opzioni per ruolo, mai mescolate:
// - ruolo: 'cliente' | 'coach' (solo approvato, solo per se stesso)
// - richiestaIniziale: riquadro SI/NO una volta (solo cliente)
// - messaggioChiaviNonValide: testo errore configurazione push
// - dopoAttiva/dopoScelta/dopoCap/statoExtra: callback separati
//   (specchio coach check 20 solo nella rotta coach); l'oggetto
//   restituito viene unito alla risposta come campo distinto,
//   così un fallimento dello specchio è visibile e riprovabile
//   senza ribaltare la campanella già salvata.
//
// Azioni:
// { azione:'stato', dispositivoId }
//   -> { scelta, endpointPresente, endpointCorrente, ricrea,
//        chiavePubblica, pushConfigurata, motivoPush, ...statoExtra }
// { azione:'attiva', dispositivoId, subscription, userAgent }
//   -> attive=true + endpoint salvato (riassegna se era di altro
//      account), tetto 10 dispositivi attivi, ...dopoAttiva/dopoCap
// { azione:'scelta', dispositivoId, attive, userAgent }
//   -> solo scelta persistente; senza subscription corrente
//      l'endpoint si cancella sempre (attiva o disattivata): un
//      vecchio endpoint consegnabile non viene mai riattivato da
//      un intento senza permesso/subscription su questo dispositivo.
// { azione:'richiesta-iniziale'|'risposta-richiesta', token }
//   -> solo se richiestaIniziale (cliente), lease RPC esistenti.
//
// Operazioni con client admin dopo verifica token+profilo: un solo
// percorso, niente ripieghi utente/admin che divergevano.

import { NextResponse } from 'next/server';
import { utenteAutorizzato } from './api-auth.js';
import { chiavePubblicaVapid, statoConfigurazionePush } from './push-server.js';
import { subscriptionPushValida } from './push-endpoint.js';
import { uuidValido } from './uuid.js';

export const dispositivoNotificheValido = (id) => typeof id === 'string'
  && id.length >= 8 && id.length <= 100
  && /^[A-Za-z0-9._:-]+$/.test(id);

// Mai messaggi Postgres grezzi al telefono: codice solo nei log
// server, risposta generica riprovabile.
const erroreDb = (error) => {
  console.error('Notifiche DB fallita:', error?.code || '');
  return NextResponse.json({ errore: 'Operazione notifiche non riuscita. Riprova.' }, { status: 503 });
};

export async function gestisciCampanellaNotifiche(req, {
  ruolo,
  richiestaIniziale = false,
  messaggioChiaviNonValide = 'Chiavi notifiche del server non valide.',
  dopoAttiva = null,
  dopoScelta = null,
  dopoCap = null,
  statoExtra = null,
} = {}) {
  const { user, admin, utente, errore } = await utenteAutorizzato(
    req, { ruoli: [ruolo], stati: ['approved'] },
  );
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

  // Riquadro SI/NO primo accesso / riapprovazione (solo cliente):
  // lease 10 minuti, consumo atomico solo alla risposta. Una volta
  // e basta.
  if (richiestaIniziale
    && (body?.azione === 'richiesta-iniziale' || body?.azione === 'risposta-richiesta')) {
    const token = String(body.token || '');
    if (!uuidValido(token)) {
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

  if (!dispositivoNotificheValido(body?.dispositivoId)) {
    return NextResponse.json({ errore: 'Dispositivo non valido.' }, { status: 400 });
  }
  const dispositivoId = body.dispositivoId;
  const adesso = new Date().toISOString();
  const contesto = { admin, user, dispositivoId, body, adesso };

  if (body.azione === 'stato') {
    const { data, error } = await admin
      .from('notifiche_dispositivi')
      .select('attive, endpoint, p256dh, auth, ultimo_errore')
      .eq('cliente_id', user.id)
      .eq('dispositivo_id', dispositivoId)
      .maybeSingle();
    if (error) return erroreDb(error);
    // Extra di ruolo (stato specchio coach check 20 con eventuale
    // riparazione): campo distinto, mai chiavi/endpoint esposti.
    const extra = statoExtra
      ? await statoExtra({ ...contesto, rigaPrincipale: data || null })
      : null;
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
      ...(extra || {}),
    });
  }

  if (body.azione === 'attiva') {
    if (!configPush.configurata) {
      console.error('Attivazione notifiche bloccata, configurazione push:', configPush.motivo);
      return NextResponse.json({
        errore: messaggioChiaviNonValide,
        motivo: configPush.motivo,
      }, { status: 503 });
    }
    const sub = body.subscription || {};
    if (!subscriptionPushValida(sub)) {
      return NextResponse.json({ errore: 'Subscription non valida.' }, { status: 400 });
    }
    // Stesso telefono, altro account: l'endpoint si sposta a questo
    // account (unique su endpoint). Libera solo un'eventuale riga
    // di altro account con lo stesso endpoint; la riga propria
    // resta finche' l'upsert non riesce: la subscription
    // funzionante non viene cancellata prima della sostituzione
    // confermata dal server.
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
    const dispositiviSpenti = [];
    for (const riga of altri.slice(9)) {
      const { error: errSpegni } = await admin.from('notifiche_dispositivi')
        .update({ attive: false, endpoint: null, p256dh: null, auth: null, updated_at: adesso })
        .eq('cliente_id', user.id)
        .eq('dispositivo_id', riga.dispositivo_id);
      if (errSpegni) return erroreDb(errSpegni);
      dispositiviSpenti.push(riga.dispositivo_id);
    }
    const extraAttiva = dopoAttiva
      ? await dopoAttiva({ ...contesto, subscription: sub })
      : null;
    const extraCap = dopoCap && dispositiviSpenti.length
      ? await dopoCap({ ...contesto, dispositiviSpenti })
      : null;
    return NextResponse.json({
      ok: true,
      attiva: true,
      salvata: true,
      chiavePubblica,
      ...(extraAttiva || {}),
      ...(extraCap || {}),
    });
  }

  if (body.azione === 'scelta') {
    if (typeof body.attive !== 'boolean') {
      return NextResponse.json({ errore: 'Scelta non valida.' }, { status: 400 });
    }
    // Scelta persistente senza subscription corrente: intento
    // "attive" senza permesso/subscription, oppure "disattivate".
    // In entrambi i casi l'endpoint si cancella: nessuna consegna
    // possibile da questa riga e nessun vecchio endpoint
    // consegnabile riattivato. Alla prossima attivazione con
    // permesso la subscription viene salvata fresca/confermata.
    const rigaScelta = {
      cliente_id: user.id,
      dispositivo_id: dispositivoId,
      attive: body.attive,
      endpoint: null,
      p256dh: null,
      auth: null,
      user_agent: String(body.userAgent || '').slice(0, 300) || null,
      updated_at: adesso,
    };
    const { error } = await admin
      .from('notifiche_dispositivi')
      .upsert(rigaScelta, { onConflict: 'cliente_id,dispositivo_id' })
      .select('cliente_id')
      .single();
    if (error) return erroreDb(error);
    const extra = dopoScelta
      ? await dopoScelta({ ...contesto, attive: body.attive })
      : null;
    return NextResponse.json({
      ok: true, scelta: body.attive, chiavePubblica, ...(extra || {}),
    });
  }

  return NextResponse.json({ errore: 'Azione non valida.' }, { status: 400 });
}
