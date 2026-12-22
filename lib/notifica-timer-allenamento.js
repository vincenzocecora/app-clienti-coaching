// Push fine recupero timer Allenamento (punto 21 ordine unico
// Vincenzo 2026-12-22): percorso separato e rimovibile.
// - Programmazione: rotta /api/timer-allenamento/notifica scrive
//   una riga per avvio in notifica_timer_allenamento (tabella
//   dedicata, migrazione 20261222_notifica_timer_allenamento.sql).
// - Invio: cron Vercel ogni minuto /api/cron/notifica-timer-
//   allenamento chiama eseguiNotificaTimerAllenamento qui sotto.
//   Il cron prenota (claim) i timer in scadenza entro 65 secondi e
//   aspetta fino alla scadenza esatta prima di inviare: la push
//   arriva alla fine del recupero, non fino a un minuto dopo come
//   farebbe un cron che invia solo cio' che e' gia' scaduto.
// - Consegna: dispositivi campanella gia' attivi dell'account
//   (inviaPushCliente, stessa tabella notifiche_dispositivi degli
//   altri banner cliente/coach): campanella spenta = nessuna push
//   timer, come per chat e promemoria. Numerino mai toccato: il
//   payload non lo contiene.
// - Primo piano a scadenza con suono in app: ack dedicata chiude
//   la riga suonato-in-app, nessuna push/banner. Background/
//   sospesa/chiusa: nessuna ack, push+banner (chiusa non e'
//   requisito). Il cron aspetta una breve finestra ack dopo la
//   scadenza e poi decide atomicamente invio vs ack.
// - Annullamento: pausa/reset/cambio PRIMA della scadenza
//   aggiornano la riga ad annullata (la rotta annulla solo righe
//   con scadenza futura); pausa background sul finito non ferma
//   la dovuta, pausa dopo ack non la riapre.
// - Limite iOS: senza campanella attiva e permesso notifiche non
//   esiste push; con app chiusa il suono e' quello della notifica
//   di sistema, non i beep WebAudio dell'app.

export const TABELLA_NOTIFICA_TIMER = 'notifica_timer_allenamento';
export const TITOLO_PUSH_TIMER = 'Fine recupero';
export const CORPO_PUSH_TIMER = 'Il timer è scaduto: è ora della prossima serie.';
// Finestra di prenotazione del cron: poco oltre il minuto, cosi'
// un timer in scadenza subito dopo il prossimo giro e' gia'
// prenotato da questo e l'invio resta puntuale.
export const FINESTRA_PRENOTAZIONE_TIMER_MS = 65 * 1000;
// Finestra ack foreground dopo la scadenza: il cron prenota entro
// 65s, aspetta scadenza+questa finestra e rilegge/decide. In
// background la push parte quindi pochi secondi dopo la scadenza,
// ma l'ack primo piano non perde la corsa col cron puntuale.
export const FINESTRA_ACK_TIMER_MS = 4000;
// Grace: un cron saltato/ritardato invia comunque entro 2 minuti
// dalla scadenza; oltre, la riga si marca scaduta senza push
// (un avviso recupero di minuti prima confonde e basta).
export const GRAZIA_INVIO_TIMER_MS = 120 * 1000;
// Claim rimasto appeso (funzione morta durante l'attesa): dopo
// 100s la riga torna prenotabile dal giro successivo.
export const CLAIM_TIMER_SCADUTO_MS = 100 * 1000;
// Timer massimo 10 minuti (rotelle 0-10 invariati) + margine per
// orologio telefono avanti rispetto al server.
export const SCADENZA_TIMER_MAX_MS = 11 * 60 * 1000;
export const SCADENZA_TIMER_PASSATO_MAX_MS = 60 * 1000;

const COLONNE = 'id, chiave, account_id, dispositivo_id, ruolo, scadenza_at, stato, tentativi, push_esito, created_at, updated_at';
const STATI_FINALI = ['inviata', 'annullata', 'suonato-in-app', 'fallita', 'scaduta'];

const attesaPredefinita = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Validazione scadenza lato server (rotta programmazione): deve
// essere un istante vero, non oltre il timer massimo e non gia'
// passato da piu' di un minuto (programmazione arrivata tardi ma
// ancora utile: il cron invia subito dentro la grace).
export function scadenzaTimerValida(scadenzaMs, adessoMs = Date.now()) {
  return Number.isFinite(scadenzaMs)
    && scadenzaMs >= adessoMs - SCADENZA_TIMER_PASSATO_MAX_MS
    && scadenzaMs <= adessoMs + SCADENZA_TIMER_MAX_MS;
}

// Push fallita in modo transitorio (rete/429/5xx/lettura
// subscription): un'unica riprova dopo 5s dentro lo stesso giro
// cron, poi si molla. Nessuna subscription/configurazione assente
// non si riprova.
export function esitoPushTimerDaRiprovare(esito) {
  if (!esito || esito.inviate > 0 || esito.configurata === false) return false;
  if (esito.motivo === 'errore-lettura-subscription') return true;
  return (esito.stati || []).some((stato) => stato === 'rete'
    || Number(stato) === 429 || Number(stato) >= 500);
}

export async function eseguiNotificaTimerAllenamento({
  admin,
  inviaPush,
  adesso = () => Date.now(),
  attesa = attesaPredefinita,
  limite = 50,
}) {
  const risultati = [];
  const oraIso = () => new Date(adesso()).toISOString();

  // Righe troppo vecchie mai inviate: scadute, niente push tardiva.
  const { error: errScadute } = await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .update({ stato: 'scaduta', updated_at: oraIso() })
    .in('stato', ['programmata', 'invio'])
    .lt('scadenza_at', new Date(adesso() - GRAZIA_INVIO_TIMER_MS).toISOString());
  if (errScadute) throw new Error(`notifica timer scadute: ${errScadute.code || 'db'}`);

  // Claim appesi di un giro morto durante l'attesa: riprenotabili.
  const { error: errClaim } = await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .update({ stato: 'programmata', updated_at: oraIso() })
    .eq('stato', 'invio')
    .lt('updated_at', new Date(adesso() - CLAIM_TIMER_SCADUTO_MS).toISOString())
    .gte('scadenza_at', new Date(adesso() - GRAZIA_INVIO_TIMER_MS).toISOString());
  if (errClaim) throw new Error(`notifica timer claim: ${errClaim.code || 'db'}`);

  // Pulizia righe finali vecchie: la tabella resta piccola.
  await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .delete()
    .in('stato', STATI_FINALI)
    .lt('updated_at', new Date(adesso() - 7 * 24 * 60 * 60 * 1000).toISOString());

  const { data: candidate, error: errCandidate } = await admin
    .from(TABELLA_NOTIFICA_TIMER)
    .select(COLONNE)
    .eq('stato', 'programmata')
    .lte('scadenza_at', new Date(adesso() + FINESTRA_PRENOTAZIONE_TIMER_MS).toISOString())
    .gte('scadenza_at', new Date(adesso() - GRAZIA_INVIO_TIMER_MS).toISOString())
    .order('scadenza_at', { ascending: true })
    .limit(limite);
  if (errCandidate) throw new Error(`notifica timer candidate: ${errCandidate.code || 'db'}`);

  // Claim atomico riga per riga: due giri cron sovrapposti non
  // inviano due volte la stessa scadenza.
  const prenotate = [];
  for (const riga of candidate || []) {
    const { data: presa, error } = await admin
      .from(TABELLA_NOTIFICA_TIMER)
      .update({
        stato: 'invio',
        tentativi: (Number(riga.tentativi) || 0) + 1,
        updated_at: oraIso(),
      })
      .eq('id', riga.id)
      .eq('stato', 'programmata')
      .select(COLONNE)
      .maybeSingle();
    if (error) throw new Error(`notifica timer prenotazione: ${error.code || 'db'}`);
    if (presa) prenotate.push(presa);
  }

  const inviaRiga = async (riga) => {
    const opzioni = {
      titolo: TITOLO_PUSH_TIMER,
      corpo: CORPO_PUSH_TIMER,
      url: riga.ruolo === 'coach' ? '/coach' : '/cliente',
      tag: `timer-allenamento-${riga.id}`,
      ttlSecondi: 180,
    };
    // Decisione atomica ack vs invio: dopo finestra ack, cron
    // transiziona invio -> inviata PRIMA di chiamare push. Se ack
    // foreground (o annullamento) ha gia' chiuso la riga, aggiorna
    // zero righe e nessuna push parte; se cron vince, ack tardiva
    // aggiorna zero righe. Niente finestra tra rilettura e invio.
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      const { data: decisa, error } = await admin
        .from(TABELLA_NOTIFICA_TIMER)
        .update({ stato: 'inviata', updated_at: oraIso() })
        .eq('id', riga.id)
        .eq('stato', 'invio')
        .select(COLONNE)
        .maybeSingle();
      if (error) throw new Error(`notifica timer decisione invio: ${error.code || 'db'}`);
      if (!decisa) {
        const { data: corrente } = await admin
          .from(TABELLA_NOTIFICA_TIMER)
          .select('id, stato')
          .eq('id', riga.id)
          .maybeSingle();
        return { id: riga.id, esito: corrente?.stato || 'assente' };
      }
      const push = await inviaPush(admin, riga.account_id, opzioni);
      const inviata = Number(push?.inviate) > 0;
      if (!inviata && tentativo === 0 && esitoPushTimerDaRiprovare(push)) {
        // Riapre a invio per la riprova: ack foreground arrivata
        // nel frattempo puo' ancora fermare la seconda chiamata.
        await admin
          .from(TABELLA_NOTIFICA_TIMER)
          .update({ stato: 'invio', push_esito: push || null, updated_at: oraIso() })
          .eq('id', riga.id)
          .eq('stato', 'inviata');
        await attesa(5000);
        continue;
      }
      await admin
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
  };

  // Attesa fino a scadenza+finestra ack, invii dovuti in parallelo.
  const inAttesa = [...prenotate].sort(
    (a, b) => new Date(a.scadenza_at) - new Date(b.scadenza_at),
  );
  while (inAttesa.length) {
    const prossimaMs = new Date(inAttesa[0].scadenza_at).getTime() + FINESTRA_ACK_TIMER_MS;
    const mancanoMs = prossimaMs - adesso();
    if (mancanoMs > 0) await attesa(mancanoMs);
    const dovute = [];
    while (inAttesa.length && new Date(inAttesa[0].scadenza_at).getTime() + FINESTRA_ACK_TIMER_MS <= adesso()) {
      dovute.push(inAttesa.shift());
    }
    risultati.push(...await Promise.all(dovute.map(inviaRiga)));
  }

  return { ok: true, candidate: (candidate || []).length, prenotate: prenotate.length, risultati };
}
