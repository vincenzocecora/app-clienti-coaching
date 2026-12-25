// Dispositivi dedicati alla notifica coach 20 minuti prima del
// check (2026-12-19, rifatta per app chiusa e sloggato).
//
// Perché una tabella separata da notifiche_dispositivi: la
// campanella condivisa usa un unico endpoint per telefono e lo
// riassegna all'ultimo account che si sincronizza sullo stesso
// dispositivo. Se dopo il logout entra un altro account, la riga
// coach condivisa sparisce e il cron non ha più dove inviare.
// Qui la subscription del coach viene specchiata in
// notifica_coach_check_20_dispositivi quando attiva la campanella
// dal pannello: logout, app chiusa e cambio account non la
// toccano. Solo il cron server la legge; nessun avviso in app,
// nessun messaggio in chat, campanella e altre notifiche intatte.
//
// Audit C: l'esito dello specchio non è più silenzioso. La rotta
// campanella coach lo restituisce in un campo distinto
// (coachCheck20), il client riprova una volta e l'azione "stato"
// confronta riga principale e specchio riparando gli scostamenti
// (retry sync a ogni ingresso/ritorno visibile/online). Scelta
// attiva senza subscription cancella l'endpoint specchiato: un
// vecchio endpoint consegnabile non viene mai riattivato senza una
// subscription corrente confermata dal server.

import webpush from 'web-push';
import { inviaPushTabella } from './push-trasporto.js';
import {
  chiavePubblicaVapid,
  statoConfigurazionePush,
} from './push-server.js';

export const TABELLA_DISPOSITIVI_COACH_CHECK_20 =
  'notifica_coach_check_20_dispositivi';

const pulisciEnv = (valore) =>
  String(valore || '').trim().replace(/^['"]|['"]$/g, '');

// Specchia scelta/subscription coach nella tabella dedicata con
// esito distinto: { specchiato, motivo? }. Chiamata solo dalla
// rotta campanella coach autenticata. Best-effort rispetto alla
// campanella (un errore qui non ribalta l'attivazione già salvata
// nella tabella condivisa), ma mai silenzioso: la rotta lo espone
// nella risposta e lo stato successivo lo ripara.
export async function specchiaDispositivoCoachCheck20Dettaglio(admin, {
  coachId,
  dispositivoId,
  attive,
  subscription = null,
  userAgent = null,
  adesso = new Date().toISOString(),
}) {
  try {
    if (!admin || !coachId || !dispositivoId) {
      return { specchiato: false, motivo: 'parametri-mancanti' };
    }
    if (subscription?.endpoint) {
      // Stesso endpoint già specchiato per un altro coach/device:
      // libera la vecchia riga, l'endpoint è unico anche qui.
      const { error: errLibera } = await admin
        .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
        .delete()
        .eq('endpoint', subscription.endpoint)
        .or(`coach_id.neq.${coachId},dispositivo_id.neq.${dispositivoId}`);
      if (errLibera) throw errLibera;
    }
    const riga = {
      coach_id: coachId,
      dispositivo_id: dispositivoId,
      attive: attive === true,
      user_agent: String(userAgent || '').slice(0, 300) || null,
      updated_at: adesso,
      // Senza subscription corrente l'endpoint specchiato si
      // cancella sempre, anche con scelta attiva: intento senza
      // permesso/subscription non deve riattivare un vecchio
      // endpoint ancora consegnabile.
      ...(subscription
        ? {
          endpoint: subscription.endpoint,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          ultimo_errore: null,
        }
        : { endpoint: null, p256dh: null, auth: null }),
    };
    const { error } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .upsert(riga, { onConflict: 'coach_id,dispositivo_id' })
      .select('coach_id')
      .single();
    if (error) throw error;
    return { specchiato: true };
  } catch (e) {
    console.error(
      'Notifica coach check 20: specchio dispositivo fallito:',
      e?.code || e?.name || 'errore',
    );
    return { specchiato: false, motivo: 'specchio-fallito' };
  }
}

// Compatibilità per i chiamanti esistenti: solo booleano.
export async function specchiaDispositivoCoachCheck20(admin, opzioni) {
  const esito = await specchiaDispositivoCoachCheck20Dettaglio(admin, opzioni);
  return esito.specchiato;
}

// Tetto 10 dispositivi specchiato: i dispositivi spenti dal cap
// nella tabella condivisa si spengono anche qui, altrimenti il
// cron continuerebbe a inviare a dispositivi oltre il tetto.
// Restituisce { spenti, specchiati } per la risposta distinta.
export async function specchiaCapDispositiviCoachCheck20(admin, {
  coachId,
  dispositiviSpenti = [],
  adesso = new Date().toISOString(),
}) {
  let specchiati = 0;
  for (const dispositivoId of dispositiviSpenti) {
    const esito = await specchiaDispositivoCoachCheck20Dettaglio(admin, {
      coachId, dispositivoId, attive: false, adesso,
    });
    if (esito.specchiato) specchiati += 1;
  }
  return { spenti: dispositiviSpenti.length, specchiati };
}

// Stato visibile e riparabile dello specchio, chiamato dall'azione
// "stato" della rotta campanella coach a ogni sincronizzazione:
// confronta la riga principale (notifiche_dispositivi) con lo
// specchio e, se divergono, rispecchia dalla riga principale.
// Riga principale assente: nessuna riparazione (lo specchio deve
// sopravvivere a logout/cambio account sullo stesso telefono; sarà
// la sincronizzazione campanella a ricreare la riga principale).
export async function statoSpecchioCoachCheck20(admin, {
  coachId,
  dispositivoId,
  rigaPrincipale = null,
  userAgent = null,
  adesso = new Date().toISOString(),
}) {
  const base = {
    specchiato: false,
    sincronizzato: false,
    riparato: false,
    riparabile: false,
    attive: null,
    endpointPresente: false,
  };
  if (!admin || !coachId || !dispositivoId) {
    return { ...base, motivo: 'parametri-mancanti' };
  }
  let specchio = null;
  try {
    const { data, error } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .select('attive, endpoint, p256dh, auth')
      .eq('coach_id', coachId)
      .eq('dispositivo_id', dispositivoId)
      .maybeSingle();
    if (error) throw error;
    specchio = data || null;
  } catch (e) {
    console.error(
      'Notifica coach check 20: lettura specchio fallita:',
      e?.code || e?.name || 'errore',
    );
    return { ...base, riparabile: true, motivo: 'lettura-specchio-fallita' };
  }
  const statoSpecchio = {
    ...base,
    specchiato: Boolean(specchio),
    attive: specchio ? specchio.attive === true : null,
    endpointPresente: Boolean(specchio?.endpoint),
  };
  if (!rigaPrincipale) {
    return { ...statoSpecchio, motivo: 'riga-principale-assente' };
  }

  const attivePrincipale = rigaPrincipale.attive === true;
  const endpointPrincipale = attivePrincipale ? (rigaPrincipale.endpoint || null) : null;
  const sincronizzato = Boolean(specchio)
    && (specchio.attive === true) === attivePrincipale
    && (specchio.endpoint || null) === endpointPrincipale
    && (!endpointPrincipale
      || (specchio.p256dh === rigaPrincipale.p256dh
        && specchio.auth === rigaPrincipale.auth));
  if (sincronizzato) return { ...statoSpecchio, sincronizzato: true };

  // Divergenza: ripara rispecchiando la riga principale. Attiva
  // senza endpoint: specchio attivo senza endpoint (mai vecchio
  // endpoint consegnabile riattivato).
  const subscription = endpointPrincipale
    ? {
      endpoint: endpointPrincipale,
      keys: { p256dh: rigaPrincipale.p256dh, auth: rigaPrincipale.auth },
    }
    : null;
  const esito = await specchiaDispositivoCoachCheck20Dettaglio(admin, {
    coachId,
    dispositivoId,
    attive: attivePrincipale,
    subscription,
    userAgent,
    adesso,
  });
  return {
    ...statoSpecchio,
    specchiato: esito.specchiato || statoSpecchio.specchiato,
    sincronizzato: esito.specchiato,
    riparato: esito.specchiato,
    riparabile: !esito.specchiato,
    attive: esito.specchiato ? attivePrincipale : statoSpecchio.attive,
    endpointPresente: esito.specchiato
      ? Boolean(endpointPrincipale)
      : statoSpecchio.endpointPresente,
    ...(esito.specchiato ? {} : { motivo: esito.motivo || 'specchio-fallito' }),
  };
}

// Rotazione subscription dal service worker, anche app chiusa o
// sloggato: aggiorna anche la riga dedicata con lo stesso vecchio
// endpoint. Best-effort come sopra.
export async function ruotaDispositivoCoachCheck20(admin, {
  vecchioEndpoint,
  subscription,
  adesso = new Date().toISOString(),
}) {
  try {
    if (!admin || !vecchioEndpoint || !subscription?.endpoint) return false;
    // Riallineamento (punto 21): nuovo endpoint già specchiato su
    // un'altra riga coach: chiavi fresche + attiva lì, vecchia
    // riga liberata. Senza, l'update sul vecchio endpoint falliva
    // su unique(endpoint) e lo specchio restava sul morto.
    const { data: esistente, error: errEsistente } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .select('coach_id, dispositivo_id')
      .eq('endpoint', subscription.endpoint)
      .maybeSingle();
    if (errEsistente) throw errEsistente;
    if (esistente) {
      const { error: errRiallinea } = await admin
        .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
        .update({
          attive: true,
          p256dh: subscription.keys.p256dh,
          auth: subscription.keys.auth,
          ultimo_errore: null,
          updated_at: adesso,
        })
        .eq('endpoint', subscription.endpoint)
        .eq('coach_id', esistente.coach_id);
      if (errRiallinea) throw errRiallinea;
      const { error: errLibera } = await admin
        .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
        .update({ endpoint: null, p256dh: null, auth: null, updated_at: adesso })
        .eq('endpoint', vecchioEndpoint)
        .eq('coach_id', esistente.coach_id);
      if (errLibera) throw errLibera;
      return true;
    }
    const { error } = await admin
      .from(TABELLA_DISPOSITIVI_COACH_CHECK_20)
      .update({
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
        ultimo_errore: null,
        updated_at: adesso,
      })
      .eq('endpoint', vecchioEndpoint)
      .eq('attive', true);
    if (error) throw error;
    return true;
  } catch (e) {
    console.error(
      'Notifica coach check 20: rotazione dispositivo fallita:',
      e?.code || e?.name || 'errore',
    );
    return false;
  }
}

// Invio push dedicato, wrapper separato sul trasporto comune:
// legge SOLO la tabella separata del modulo, titolo esatto, TTL
// predefinito 20 minuti. Nessuna sessione, nessun pannello aperto,
// nessuna dipendenza dalla riga campanella condivisa: app chiusa e
// logout non cambiano nulla finché la campanella coach era attiva.
// invia e' iniettabile dai test; in produzione e' web-push.
export async function inviaPushCoachCheck20(admin, coachId, {
  titolo,
  corpo,
  url = '/coach',
  tag,
  ttlSecondi,
} = {}, invia = null) {
  const stato = statoConfigurazionePush();
  if (!stato.configurata) {
    console.error('Notifica coach check 20: push non configurata:', stato.motivo);
    return { inviate: 0, fallite: 0, configurata: false, motivo: stato.motivo };
  }
  const payload = JSON.stringify({
    titolo: String(titolo || '').trim(),
    titoloEsatto: true,
    corpo: String(corpo || '').slice(0, 300),
    url,
    tag: tag || 'notifica-coach-check-20',
  });
  const inviaReale = invia || (async (subscription, corpoPayload, opzioni) => {
    webpush.setVapidDetails(
      pulisciEnv(process.env.VAPID_SUBJECT) || 'mailto:vcecora@gmail.com',
      chiavePubblicaVapid(),
      pulisciEnv(process.env.VAPID_PRIVATE_KEY),
    );
    return webpush.sendNotification(subscription, corpoPayload, opzioni);
  });
  return inviaPushTabella({
    clienti: admin,
    tabella: TABELLA_DISPOSITIVI_COACH_CHECK_20,
    colonnaAccount: 'coach_id',
    accountId: coachId,
    payload,
    ttlSecondi,
    ttlPredefinito: 1200,
    etichettaLog: 'Notifica coach check 20',
    invia: inviaReale,
  });
}
