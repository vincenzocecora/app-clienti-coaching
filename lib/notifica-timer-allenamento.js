// Push fine recupero timer Allenamento: percorso separato e
// rimovibile, ricostruito 2026-12-22 dopo ritardi background
// 40-50s. Causa vecchia architettura: cron ogni minuto che
// prenotava solo scadenze entro 65s; un timer breve avviato dopo
// il giro cron aspettava il minuto successivo, piu' finestra ack.
//
// Nuova architettura, invio primario puntuale:
// - programma scrive una riga dedicata per avvio;
// - subito dopo il client apre una seconda POST autenticata
//   'attendi' fire-and-forget: la funzione server resta in attesa
//   fino a scadenza+finestra ack breve, controllando lo stato
//   della riga (annullamento/ack) senza bloccare pause/ack, che
//   viaggiano su richieste separate;
// - a scadenza+2s decide atomicamente programmata/invio ->
//   inviata PRIMA della push: ack foreground o annullamento gia'
//   arrivati vincono e nessuna push parte; se vince l'invio, ack
//   tardiva aggiorna zero righe. Waiter duplicati (reload, riprove)
//   sono idempotenti: uno solo vince la transizione;
// - cron ogni minuto SOLO recupero: righe gia' dovute non inviate
//   (waiter morto/client mai partito), entro grace 2 minuti. Non
//   prenota piu' scadenze future, quindi non detta i tempi normali.
// Consegna ai dispositivi campanella gia' attivi dell'account;
// campanella/numerino/altri percorsi non sono toccati.

export const TABELLA_NOTIFICA_TIMER = 'notifica_timer_allenamento';
export const TITOLO_PUSH_TIMER = 'Fine recupero';
export const CORPO_PUSH_TIMER = 'Il timer è scaduto: è ora della prossima serie.';
// Finestra ack foreground dopo la scadenza: background riceve
// push+banner circa 2s dopo la scadenza (+ trasporto push), ack
// primo piano ha tempo di arrivare senza ritardo percepibile.
export const FINESTRA_ACK_TIMER_MS = 2000;
// Grace recupero cron: oltre 2 minuti dalla scadenza niente push
// stantia, riga marcata scaduta.
export const GRAZIA_INVIO_TIMER_MS = 120 * 1000;
// Timer massimo 10 minuti + margine orologio telefono avanti.
export const SCADENZA_TIMER_MAX_MS = 11 * 60 * 1000;
export const SCADENZA_TIMER_PASSATO_MAX_MS = 60 * 1000;
// Polling waiter: rado lontano dalla scadenza, fitto vicino.
export const POLLING_WAITER_LONTANO_MS = 5000;
export const POLLING_WAITER_VICINO_MS = 1000;

const COLONNE = 'id, chiave, account_id, dispositivo_id, ruolo, scadenza_at, stato, tentativi, push_esito, created_at, updated_at';
const STATI_FINALI = ['inviata', 'annullata', 'suonato-in-app', 'fallita', 'scaduta'];
const STATI_ATTIVI = ['programmata', 'invio'];

const attesaPredefinita = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

export function scadenzaTimerValida(scadenzaMs, adessoMs = Date.now()) {
  return Number.isFinite(scadenzaMs)
    && scadenzaMs >= adessoMs - SCADENZA_TIMER_PASSATO_MAX_MS
    && scadenzaMs <= adessoMs + SCADENZA_TIMER_MAX_MS;
}

// Push transitoria: una riprova dopo 2s, poi si molla. Nessuna
// subscription/configurazione assente non si riprova.
export function esitoPushTimerDaRiprovare(esito) {
  if (!esito || esito.inviate > 0 || esito.configurata === false) return false;
  if (esito.motivo === 'errore-lettura-subscription') return true;
  return (esito.stati || []).some((stato) => stato === 'rete'
    || Number(stato) === 429 || Number(stato) >= 500);
}

function opzioniPush(riga) {
  return {
    titolo: TITOLO_PUSH_TIMER,
    corpo: CORPO_PUSH_TIMER,
    url: riga.ruolo === 'coach' ? '/coach' : '/cliente',
    tag: `timer-allenamento-${riga.id}`,
    ttlSecondi: 180,
  };
}

// Decisione atomica ack/annulla vs invio + push. Chiamata dal
// waiter a scadenza+finestra ack e dal cron recupero per righe
// dovute: la transizione a 'inviata' prima della chiamata push
// rende waiter duplicati e cron concorrenti idempotenti.
export async function decidiEInviaNotificaTimer({
  client, clientiPush, inviaPush, riga,
  adesso = () => Date.now(), attesa = attesaPredefinita,
}) {
  const oraIso = () => new Date(adesso()).toISOString();
  for (let tentativo = 0; tentativo < 2; tentativo += 1) {
    const { data: decisa, error } = await client
      .from(TABELLA_NOTIFICA_TIMER)
      .update({
        stato: 'inviata',
        tentativi: (Number(riga.tentativi) || 0) + tentativo + 1,
        updated_at: oraIso(),
      })
      .eq('id', riga.id)
      .in('stato', STATI_ATTIVI)
      .select(COLONNE)
      .maybeSingle();
    if (error) throw new Error(`notifica timer decisione invio: ${error.code || 'db'}`);
    if (!decisa) {
      const { data: corrente } = await client
        .from(TABELLA_NOTIFICA_TIMER)
        .select('id, stato')
        .eq('id', riga.id)
        .maybeSingle();
      return { id: riga.id, esito: corrente?.stato || 'assente' };
    }
    const push = await inviaPush(clientiPush, decisa.account_id, opzioniPush(decisa));
    const inviata = Number(push?.inviate) > 0;
    if (!inviata && tentativo === 0 && esitoPushTimerDaRiprovare(push)) {
      // Riapre a invio per la riprova: ack foreground arrivata nel
      // frattempo puo' ancora fermare la seconda chiamata.
      const { data: riaperta } = await client
        .from(TABELLA_NOTIFICA_TIMER)
        .update({ stato: 'invio', push_esito: push || null, updated_at: oraIso() })
        .eq('id', riga.id)
        .eq('stato', 'inviata')
        .select(COLONNE)
        .maybeSingle();
      if (!riaperta) return { id: riga.id, esito: 'inviata', push };
      riga = riaperta;
      await attesa(2000);
      continue;
    }
    await client
      .from(TABELLA_NOTIFICA_TIMER)
      .update({
        stato: inviata ? 'inviata' : 'fallita',
        push_esito: push || null,
        push_inviata_at: inviata ? oraIso() : null,
        updated_at: oraIso(),
      })
      .eq('id', riga.id)
      .eq('stato', 'inviata');
    return { id: riga.id, esito: inviata ? 'inviata' : 'fallita', push };
  }
  return { id: riga.id, esito: 'fallita' };
}

async function leggiRiga(client, { chiave, accountId, dispositivoId }) {
  const { data, error } = await client
    .from(TABELLA_NOTIFICA_TIMER)
    .select(COLONNE)
    .eq('chiave', chiave)
    .eq('account_id', accountId)
    .eq('dispositivo_id', dispositivoId)
    .maybeSingle();
  if (error) throw new Error(`notifica timer lettura waiter: ${error.code || 'db'}`);
  return data || null;
}

// Waiter primario: resta in attesa nella richiesta 'attendi' fino
// a scadenza+finestra ack. Esce subito se la riga viene annullata
// (pausa/reset/cambio) o ackata (suono in primo piano). Non
// prenota la riga: se questa funzione muore, la riga resta
// programmata e il cron recupero la invia entro grace.
export async function attendiNotificaTimer({
  client, clientiPush, inviaPush, chiave, accountId, dispositivoId,
  adesso = () => Date.now(), attesa = attesaPredefinita,
}) {
  for (;;) {
    const riga = await leggiRiga(client, { chiave, accountId, dispositivoId });
    if (!riga) return { esito: 'assente' };
    if (!STATI_ATTIVI.includes(riga.stato)) return { id: riga.id, esito: riga.stato };
    const scadenzaMs = new Date(riga.scadenza_at).getTime();
    const decisioneMs = scadenzaMs + FINESTRA_ACK_TIMER_MS;
    const mancanoMs = decisioneMs - adesso();
    if (mancanoMs <= 0) {
      if (adesso() - scadenzaMs > GRAZIA_INVIO_TIMER_MS) {
        const { data: scaduta } = await client
          .from(TABELLA_NOTIFICA_TIMER)
          .update({ stato: 'scaduta', updated_at: new Date(adesso()).toISOString() })
          .eq('id', riga.id)
          .in('stato', STATI_ATTIVI)
          .select(COLONNE)
          .maybeSingle();
        return { id: riga.id, esito: scaduta ? 'scaduta' : 'gia-decisa' };
      }
      return decidiEInviaNotificaTimer({
        client, clientiPush, inviaPush, riga, adesso, attesa,
      });
    }
    // Scadenza troppo lontana per una sola funzione (max timer
    // 10min + margine): non tenere occupata la richiesta, il
    // client puo' riaprire il waiter e il cron resta recupero.
    if (mancanoMs > SCADENZA_TIMER_MAX_MS + FINESTRA_ACK_TIMER_MS) {
      return { id: riga.id, esito: 'troppo-lontana' };
    }
    const polling = mancanoMs > 15000
      ? POLLING_WAITER_LONTANO_MS : POLLING_WAITER_VICINO_MS;
    await attesa(Math.min(polling, mancanoMs));
  }
}

// Cron recupero (ogni minuto): solo righe gia' dovute entro grace
// che il waiter non ha inviato. Mai scadenze future: i tempi
// normali li detta il waiter, non il giro del cron.
export async function recuperaNotificheTimer({
  admin, inviaPush,
  adesso = () => Date.now(), attesa = attesaPredefinita, limite = 50,
}) {
  const oraIso = () => new Date(adesso()).toISOString();

  const { error: errScadute } = await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .update({ stato: 'scaduta', updated_at: oraIso() })
    .in('stato', STATI_ATTIVI)
    .lt('scadenza_at', new Date(adesso() - GRAZIA_INVIO_TIMER_MS).toISOString());
  if (errScadute) throw new Error(`notifica timer scadute: ${errScadute.code || 'db'}`);

  await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .delete()
    .in('stato', STATI_FINALI)
    .lt('updated_at', new Date(adesso() - 7 * 24 * 60 * 60 * 1000).toISOString());

  const { data: candidate, error: errCandidate } = await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .select(COLONNE)
    .in('stato', STATI_ATTIVI)
    .lte('scadenza_at', new Date(adesso()).toISOString())
    .gte('scadenza_at', new Date(adesso() - GRAZIA_INVIO_TIMER_MS).toISOString())
    .order('scadenza_at', { ascending: true })
    .limit(limite);
  if (errCandidate) throw new Error(`notifica timer candidate recupero: ${errCandidate.code || 'db'}`);

  const risultati = [];
  for (const riga of candidate || []) {
    // Rispetta la finestra ack anche in recupero: un cron che
    // capita a scadenza+0,5s non deve battere l'ack foreground.
    const decisioneMs = new Date(riga.scadenza_at).getTime() + FINESTRA_ACK_TIMER_MS;
    const mancanoMs = decisioneMs - adesso();
    if (mancanoMs > 0) await attesa(mancanoMs);
    risultati.push(await decidiEInviaNotificaTimer({
      client: admin, clientiPush: admin, inviaPush, riga, adesso, attesa,
    }));
  }
  return { ok: true, candidate: (candidate || []).length, risultati };
}
