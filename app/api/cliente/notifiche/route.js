import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { chiavePubblicaVapid, statoConfigurazionePush } from '../../../../lib/push-server';
import { endpointPushValido, subscriptionPushValida } from '../../../../lib/push-endpoint';

// POST /api/cliente/notifiche
// { azione: 'stato', dispositivoId, endpoint }
//   -> { attiva, preferenza, subscriptionPropria, chiavePubblica }
// { azione: 'attiva', dispositivoId, subscription, userAgent }
//   -> salva/riassegna il dispositivo + preferenza "attive"
// { azione: 'disattiva', dispositivoId, endpoint }
//   -> preferenza "disattivate" persistente + subscription inattiva
// { azione: 'preferenza', dispositivoId, attive, endpoint }
//   -> salva solo la scelta account+dispositivo (migrazione della
//      scelta locale, intento "attive" senza permesso/subscription)
// { azione: 'richiesta-iniziale', token } -> lease 10 minuti sul
//   riquadro SI/NO del primo accesso / riapprovazione: { mostra }
// { azione: 'risposta-richiesta', token } -> consuma il flag in
//   modo atomico alla risposta SI/NO: { consumata }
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
// RPC atomica per il consumo. La preferenza attive/disattivate è
// persistente sul server per account+dispositivo
// (preferenze_notifiche, migrazione
// 20261218_preferenza_notifiche_persistente.sql): logout/rientro e
// perdita di localStorage non la azzerano. Se la tabella non è
// ancora migrata, la rotta degrada alla sola subscription +
// preferenza locale del telefono, senza bloccare la campanella.

// Solo endpoint dei push service reali e chiavi nelle lunghezze
// esatte (lib/push-endpoint): un URL https qualsiasi renderebbe
// l'invio server una POST verso host arbitrari (SSRF).
const endpointValido = endpointPushValido;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

// Prova l'operazione con il client utente e, solo se fallisce, con
// l'admin. Restituisce il primo esito senza errore, altrimenti
// l'ultimo errore incontrato.
async function conRipiegoAdmin(utente, admin, operazione) {
  const primo = await operazione(utente);
  if (!primo.error || !admin) return primo;
  const secondo = await operazione(admin);
  return secondo.error ? secondo : secondo;
}

function dispositivoValido(dispositivoId) {
  return typeof dispositivoId === 'string'
    && dispositivoId.length >= 8 && dispositivoId.length <= 100
    && /^[A-Za-z0-9._:-]+$/.test(dispositivoId);
}

// Tabella preferenze non ancora migrata: non è un errore bloccante,
// si degrada a subscription + preferenza locale.
function tabellaPreferenzeAssente(error) {
  const testo = `${error?.code || ''} ${error?.message || ''}`;
  return /42P01|PGRST205|preferenze_notifiche/i.test(testo)
    && /does not exist|not find|schema cache|42P01|PGRST205/i.test(testo);
}

// Legge la preferenza persistente account+dispositivo.
// Restituisce { preferenza: true|false|null, assente: boolean }:
// null = nessuna scelta salvata (mai attivato/disattivato qui).
async function leggiPreferenza(utente, admin, userId, dispositivoId, endpoint) {
  if (!dispositivoValido(dispositivoId) && !endpointValido(endpoint)) {
    return { preferenza: null, aggiornataIl: null, assente: false };
  }
  const cerca = async (client) => {
    if (dispositivoValido(dispositivoId)) {
      const perDispositivo = await client
        .from('preferenze_notifiche')
        .select('attive, updated_at')
        .eq('cliente_id', userId)
        .eq('dispositivo_id', dispositivoId)
        .maybeSingle();
      if (perDispositivo.error || perDispositivo.data) return perDispositivo;
    }
    if (endpointValido(endpoint)) {
      // Adozione: scelta salvata prima dell'id dispositivo stabile
      // (o migrazione iniziale da subscription esistente).
      return client
        .from('preferenze_notifiche')
        .select('attive, updated_at')
        .eq('cliente_id', userId)
        .eq('endpoint', endpoint)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
    }
    return { data: null, error: null };
  };
  const { data, error } = await conRipiegoAdmin(utente, admin, cerca);
  if (error) {
    if (tabellaPreferenzeAssente(error)) return { preferenza: null, aggiornataIl: null, assente: true };
    throw new Error(error.message);
  }
  return {
    preferenza: data ? data.attive === true : null,
    aggiornataIl: data?.updated_at || null,
    assente: false,
  };
}

// Salva la preferenza persistente e la rilegge: "salvata" solo se la
// riga sul server coincide davvero. Tabella assente -> salvata=false
// senza errore (degrado a preferenza locale).
async function salvaPreferenza(utente, admin, userId, dispositivoId, attive, endpoint, userAgent) {
  if (!dispositivoValido(dispositivoId)) return { salvata: false, assente: false };
  const adesso = new Date().toISOString();
  const riga = {
    cliente_id: userId,
    dispositivo_id: dispositivoId,
    attive,
    endpoint: endpointValido(endpoint) ? endpoint : null,
    user_agent: String(userAgent || '').slice(0, 300) || null,
    updated_at: adesso,
  };
  const { data, error } = await conRipiegoAdmin(utente, admin, (client) => client
    .from('preferenze_notifiche')
    .upsert(riga, { onConflict: 'cliente_id,dispositivo_id' })
    .select('cliente_id, dispositivo_id, attive')
    .single());
  if (error) {
    if (tabellaPreferenzeAssente(error)) return { salvata: false, assente: true };
    throw new Error(error.message);
  }
  // Allinea anche eventuali vecchie righe dello stesso endpoint
  // (allineamento migrazione / id dispositivo precedente): una
  // vecchia "disattivate" non deve restare a bloccare i banner dopo
  // la riattivazione. Best effort: l'invio usa comunque la riga piu
  // recente per endpoint.
  if (endpointValido(endpoint)) {
    try {
      await conRipiegoAdmin(utente, admin, (client) => client
        .from('preferenze_notifiche')
        .update({ attive, updated_at: adesso })
        .eq('cliente_id', userId)
        .eq('endpoint', endpoint));
    } catch { /* la riga principale e salvata */ }
  }
  return {
    salvata: data?.cliente_id === userId
      && data?.dispositivo_id === dispositivoId
      && data?.attive === attive,
    assente: false,
  };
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
    // Riquadro SI/NO con lease, non consumo prima della comparsa:
    // prima il flag veniva consumato prima di mostrare il riquadro e
    // se la pagina si chiudeva/ricaricava in quell'istante la domanda
    // era persa per sempre senza essere mai stata vista. Ora:
    // - 'richiesta-iniziale' prende una lease di 10 minuti con un
    //   token generato dal telefono (sessionStorage): refresh nella
    //   stessa sessione riusa il token e rivede lo stesso riquadro,
    //   un'altra scheda non lo vede in parallelo, chiusura senza
    //   risposta lo ripropone solo dopo la scadenza della lease;
    // - 'risposta-richiesta' consuma il flag in modo atomico solo
    //   alla risposta SI/NO con lo stesso token: da lì in poi non
    //   ricompare mai più, qualunque esito abbia l'attivazione.
    // Se le RPC della migrazione controllo-360 non ci sono ancora,
    // si risponde 503 senza consumare nulla: il riquadro resta per
    // il prossimo accesso invece di andare perso.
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

  if (body?.azione === 'stato') {
    // Preferenza persistente account+dispositivo + stato reale della
    // subscription di questo endpoint. subscriptionPropria distingue
    // "riga mia inattiva" (scelta disattivate da adottare) da
    // "endpoint di un altro account sullo stesso telefono" (non
    // toccare: la sua preferenza resta sua, si riassegna solo se
    // questo account ha scelto "attive").
    let preferenza = null;
    let preferenzaAggiornataIl = null;
    try {
      ({ preferenza, aggiornataIl: preferenzaAggiornataIl } = await leggiPreferenza(
        utente, admin, user.id, body.dispositivoId, body.endpoint,
      ));
    } catch (e) {
      return NextResponse.json({ errore: e.message }, { status: 500 });
    }
    const configPush = statoConfigurazionePush();
    if (!endpointValido(body.endpoint)) {
      return NextResponse.json({
        attiva: false, preferenza, preferenzaAggiornataIl, subscriptionPropria: false, chiavePubblica,
        pushConfigurata: configPush.configurata, motivoPush: configPush.motivo,
      });
    }
    const { data, error } = await conRipiegoAdmin(utente, admin, (client) => client
      .from('push_subscriptions')
      .select('id, attiva, ultimo_errore')
      .eq('cliente_id', user.id)
      .eq('endpoint', body.endpoint)
      .maybeSingle());
    if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    return NextResponse.json({
      attiva: Boolean(data?.attiva),
      // Subscription spenta dal server dopo un rifiuto 401/403 del
      // push service (chiave VAPID vecchia): la campanella deve
      // disiscriverla e ricrearla con la chiave corrente.
      richiedeRicreazione: Boolean(data && !data.attiva
        && String(data.ultimo_errore || '').startsWith('VAPID subscription non valida')),
      preferenza,
      preferenzaAggiornataIl,
      subscriptionPropria: Boolean(data),
      chiavePubblica,
      pushConfigurata: configPush.configurata,
      motivoPush: configPush.motivo,
    });
  }

  if (body?.azione === 'attiva') {
    // Coppia VAPID validata per intero (formato + corrispondenza
    // pubblica/privata): prima bastava che la privata esistesse e
    // la campanella risultava attiva con consegna zero, perché il
    // push service rifiutava ogni invio firmato con la chiave
    // sbagliata. Ora l'attivazione fallisce in modo visibile.
    const configPush = statoConfigurazionePush();
    if (!configPush.configurata) {
      console.error('Attivazione notifiche bloccata, configurazione push:', configPush.motivo);
      return NextResponse.json({
        errore: 'Chiavi notifiche del server non valide: avvisa il coach.',
        motivo: configPush.motivo,
      }, { status: 503 });
    }
    if (!dispositivoValido(body.dispositivoId)) {
      return NextResponse.json({ errore: 'Dispositivo non valido.' }, { status: 400 });
    }
    // Chiave pubblica usata dal telefono per subscribe(): se il
    // bundle client è di un deploy precedente con chiavi diverse,
    // salvare la subscription darebbe campanella attiva e consegna
    // zero (401/403 a ogni invio). Meglio un errore visibile.
    const chiaveUsata = String(body.chiavePubblicaUsata || '').trim().replace(/^['"]|['"]$/g, '');
    if (chiaveUsata && chiaveUsata !== chiavePubblica) {
      console.error('Attivazione notifiche bloccata: chiave pubblica client non allineata.');
      return NextResponse.json({
        errore: 'Chiavi notifiche non allineate: chiudi e riapri l\'app, poi riprova.',
        motivo: 'vapid-client-non-allineata',
      }, { status: 409 });
    }
    const sub = body.subscription || {};
    if (!subscriptionPushValida(sub)) {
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
    // Preferenza persistente "attive" per account+dispositivo, così
    // logout/rientro la ritrovano anche senza localStorage. Se la
    // tabella non è ancora migrata, la subscription salvata basta
    // per dichiarare "attivate" (preferenza locale sul telefono).
    let preferenzaSalvata = false;
    try {
      ({ salvata: preferenzaSalvata } = await salvaPreferenza(
        utente, admin, user.id, body.dispositivoId, true, sub.endpoint, body.userAgent,
      ));
    } catch (e) {
      return NextResponse.json({ errore: e.message }, { status: 500 });
    }
    // Tetto dispositivi attivi per cliente: oltre 10 endpoint attivi
    // i più vecchi vengono spenti (copie Home abbandonate, telefoni
    // cambiati), così un account compromesso/manomesso non accumula
    // subscription illimitate e i banner non vanno a dispositivi morti.
    try {
      const { data: attive } = await conRipiegoAdmin(utente, admin, (client) => client
        .from('push_subscriptions')
        .select('id, endpoint, updated_at')
        .eq('cliente_id', user.id)
        .eq('attiva', true)
        .order('updated_at', { ascending: false }));
      const daSpegnere = (attive || []).slice(10).filter((r) => r.endpoint !== sub.endpoint);
      for (const riga of daSpegnere) {
        await conRipiegoAdmin(utente, admin, (client) => client
          .from('push_subscriptions')
          .update({ attiva: false, updated_at: new Date().toISOString() })
          .eq('id', riga.id)
          .eq('cliente_id', user.id));
      }
    } catch { /* tetto best effort: la subscription corrente è salvata */ }
    return NextResponse.json({
      ok: true, attiva: true, salvata: true, preferenza: true, preferenzaSalvata, chiavePubblica,
    });
  }

  if (body?.azione === 'disattiva') {
    if (!dispositivoValido(body.dispositivoId)) {
      return NextResponse.json({ errore: 'Dispositivo non valido.' }, { status: 400 });
    }
    // Prima la subscription diventa inattiva (niente banner), poi la
    // preferenza "disattivate" resta persistente account+dispositivo
    // anche senza endpoint/subscription (NO al pop-up, browser non
    // supportato, subscription già rimossa): logout/rientro e
    // refresh non la riaccendono e il pop-up non ricompare.
    if (endpointValido(body.endpoint)) {
      const { error } = await conRipiegoAdmin(utente, admin, (client) => client
        .from('push_subscriptions')
        .update({ attiva: false, updated_at: new Date().toISOString() })
        .eq('cliente_id', user.id)
        .eq('endpoint', body.endpoint));
      if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    }
    let preferenzaSalvata = false;
    try {
      ({ salvata: preferenzaSalvata } = await salvaPreferenza(
        utente, admin, user.id, body.dispositivoId, false, body.endpoint, body.userAgent,
      ));
    } catch (e) {
      return NextResponse.json({ errore: e.message }, { status: 500 });
    }
    return NextResponse.json({
      ok: true, attiva: false, preferenza: false, preferenzaSalvata, chiavePubblica,
    });
  }

  if (body?.azione === 'preferenza') {
    if (typeof body.attive !== 'boolean' || !dispositivoValido(body.dispositivoId)) {
      return NextResponse.json({ errore: 'Preferenza non valida.' }, { status: 400 });
    }
    // Solo la scelta persistente, senza toccare la subscription:
    // serve a migrare sul server la scelta già ricordata sul
    // telefono e a conservare l'intento "attive" quando permesso o
    // subscription non sono ancora disponibili. L'icona normale
    // resta legata alla subscription salvata (azione 'attiva').
    // Se la scelta è "disattivate" e l'endpoint è proprio, la
    // subscription viene comunque spenta per non mandare banner.
    if (body.attive === false && endpointValido(body.endpoint)) {
      const { error } = await conRipiegoAdmin(utente, admin, (client) => client
        .from('push_subscriptions')
        .update({ attiva: false, updated_at: new Date().toISOString() })
        .eq('cliente_id', user.id)
        .eq('endpoint', body.endpoint));
      if (error) return NextResponse.json({ errore: error.message }, { status: 500 });
    }
    let preferenzaSalvata = false;
    try {
      ({ salvata: preferenzaSalvata } = await salvaPreferenza(
        utente, admin, user.id, body.dispositivoId, body.attive, body.endpoint, body.userAgent,
      ));
    } catch (e) {
      return NextResponse.json({ errore: e.message }, { status: 500 });
    }
    return NextResponse.json({
      ok: true, preferenza: body.attive, preferenzaSalvata, chiavePubblica,
    });
  }

  return NextResponse.json({ errore: 'Azione non valida.' }, { status: 400 });
}
