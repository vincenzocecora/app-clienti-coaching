// Test punti 14 e 21 ordine unico Vincenzo 2026-12-22.
// 14) Banner chat coach->cliente: riprova dopo 3s e dopo 10s solo
// su errore transitorio, senza duplicare messaggio/notifica sui
// dispositivi gia' raggiunti o falliti in modo permanente, poi
// molla. Percorso separato, campanella/numerino intatti.
// 21) Timer: beep riprogrammati a reload/ritorno/tocco, minuti
// 0-10 invariati; push fine recupero separata anche ad app chiusa
// (cron ogni minuto che aspetta la scadenza esatta), annullamento
// pausa/reset/cambio pre-scadenza; primo piano suona in app senza push, background push+banner;
// app e' partito, tabella dedicata RLS+GRANT, migrazione file.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

// ---------- 14: modulo riprove chat ----------
const {
  ATTESE_RIPROVA_CHAT_MS,
  esitoChatDaRiprovare,
  inviaBannerChatCoach,
} = await import('../lib/notifica-chat-coach.js');
assert.deepEqual(ATTESE_RIPROVA_CHAT_MS, [3000, 7000]);
assert.equal(esitoChatDaRiprovare({ configurata: true, falliteTransitorie: 1 }), true);
assert.equal(esitoChatDaRiprovare({ configurata: true, motivo: 'errore-lettura-subscription' }), true);
assert.equal(esitoChatDaRiprovare({ configurata: true, falliteTransitorie: 0, motivo: 'nessuna-subscription-attiva' }), false);
assert.equal(esitoChatDaRiprovare({ configurata: false, falliteTransitorie: 1 }), false);
assert.equal(esitoChatDaRiprovare(null), false);

// Finta inviaPush per dispositivi: ogni giro segnala esito per
// endpoint (come il trasporto) e rispetta escludiEndpoint.
function fintaPushChat(esitiPerGiro) {
  const chiamate = [];
  const inviaPush = async (clienti, clienteId, opzioni) => {
    chiamate.push({ clienti, clienteId, opzioni });
    const giro = esitiPerGiro[chiamate.length - 1] || {};
    let inviate = 0;
    let fallite = 0;
    let falliteTransitorie = 0;
    const stati = new Set();
    for (const [endpoint, esitoEndpoint] of Object.entries(giro.dispositivi || {})) {
      if ((opzioni.escludiEndpoint || []).includes(endpoint)) continue;
      opzioni.onEsitoEndpoint?.(endpoint, esitoEndpoint);
      if (esitoEndpoint === 'riuscito') inviate += 1;
      else {
        fallite += 1;
        if (esitoEndpoint === 'transitorio') { falliteTransitorie += 1; stati.add('500'); }
        else stati.add('410');
      }
    }
    return {
      inviate,
      fallite,
      falliteTransitorie,
      configurata: giro.configurata !== false,
      ...(stati.size ? { stati: [...stati] } : {}),
      ...(giro.motivo ? { motivo: giro.motivo } : {}),
      ...(!inviate && !giro.motivo && stati.size
        ? { motivo: `push-service-${[...stati][0]}` } : {}),
    };
  };
  return { inviaPush, chiamate };
}

async function scenarioChat(esitiPerGiro) {
  const { inviaPush, chiamate } = fintaPushChat(esitiPerGiro);
  const attese = [];
  const esito = await inviaBannerChatCoach({
    inviaPush,
    clienti: ['admin', 'utente'],
    clienteId: 'cliente-1',
    titolo: 'Nuovo messaggio dal coach',
    corpo: 'Ciao',
    url: '/cliente',
    tag: 'messaggio-1',
    numerino: 3,
    attesa: async (ms) => { attese.push(ms); },
  });
  return { esito, chiamate, attese };
}

// Successo al primo colpo: nessuna attesa, opzioni percorso chat.
{
  const { esito, chiamate, attese } = await scenarioChat([
    { dispositivi: { 'https://push/a': 'riuscito' } },
  ]);
  assert.deepEqual(attese, []);
  assert.equal(chiamate.length, 1);
  assert.equal(esito.inviate, 1);
  assert.equal(esito.fallite, 0);
  assert.equal(esito.tentativi, 1);
  assert.equal('motivo' in esito, false);
  const opzioni = chiamate[0].opzioni;
  assert.equal(opzioni.tentativiInterni, 1);
  assert.equal(opzioni.timeoutMs, 5000);
  assert.equal(opzioni.dettaglioTransitori, true);
  assert.equal(opzioni.tag, 'messaggio-1');
  assert.equal(opzioni.numerino, 3);
  assert.deepEqual(chiamate[0].clienti, ['admin', 'utente']);
}

// Transitorio poi successo: riprova dopo 3s, stesso tag/numerino.
{
  const { esito, chiamate, attese } = await scenarioChat([
    { dispositivi: { 'https://push/a': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'riuscito' } },
  ]);
  assert.deepEqual(attese, [3000]);
  assert.equal(chiamate.length, 2);
  assert.equal(esito.inviate, 1);
  assert.equal(esito.fallite, 0);
  assert.equal(esito.tentativi, 2);
  assert.equal(chiamate[1].opzioni.tag, 'messaggio-1');
  assert.equal(chiamate[1].opzioni.numerino, 3);
}

// Transitorio tre volte: riprove a 3s e 10s dal primo fallimento,
// poi molla con motivo ed esito registrato dalla rotta.
{
  const { esito, chiamate, attese } = await scenarioChat([
    { dispositivi: { 'https://push/a': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'riuscito' } },
  ]);
  assert.deepEqual(attese, [3000, 7000]);
  assert.equal(chiamate.length, 3);
  assert.equal(esito.inviate, 0);
  assert.equal(esito.fallite, 1);
  assert.equal(esito.tentativi, 3);
  assert.equal(esito.motivo, 'push-service-500');
}

// Parziale: A raggiunto, B transitorio. La riprova esclude A:
// niente banner duplicato sul dispositivo gia' raggiunto.
{
  const { esito, chiamate, attese } = await scenarioChat([
    { dispositivi: { 'https://push/a': 'riuscito', 'https://push/b': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'riuscito', 'https://push/b': 'riuscito' } },
  ]);
  assert.deepEqual(attese, [3000]);
  assert.deepEqual(chiamate[1].opzioni.escludiEndpoint, ['https://push/a']);
  assert.equal(esito.inviate, 2);
  assert.equal(esito.fallite, 0);
}

// Permanente + transitorio: il permanente non si riprova, il
// transitorio si; esito finale conta entrambi una volta sola.
{
  const { esito, chiamate } = await scenarioChat([
    { dispositivi: { 'https://push/a': 'permanente', 'https://push/b': 'transitorio' } },
    { dispositivi: { 'https://push/a': 'riuscito', 'https://push/b': 'transitorio' } },
    { dispositivi: { 'https://push/b': 'transitorio' } },
  ]);
  assert.equal(chiamate.length, 3);
  assert.deepEqual(chiamate[1].opzioni.escludiEndpoint, ['https://push/a']);
  assert.equal(esito.inviate, 0);
  assert.equal(esito.fallite, 2);
}

// Permanenti/configurazione/nessuna subscription: nessuna riprova.
for (const giro of [
  { dispositivi: { 'https://push/a': 'permanente' } },
  { motivo: 'nessuna-subscription-attiva' },
  { configurata: false, motivo: 'vapid-mancanti' },
]) {
  const { esito, chiamate, attese } = await scenarioChat([giro, giro]);
  assert.equal(chiamate.length, 1);
  assert.deepEqual(attese, []);
  assert.equal(esito.tentativi, 1);
}

// Lettura subscription fallita: transitoria, riprova.
{
  const { esito, chiamate, attese } = await scenarioChat([
    { motivo: 'errore-lettura-subscription' },
    { dispositivi: { 'https://push/a': 'riuscito' } },
  ]);
  assert.deepEqual(attese, [3000]);
  assert.equal(chiamate.length, 2);
  assert.equal(esito.inviate, 1);
}

// ---------- 14: trasporto opt-in, default invariati ----------
const { inviaPushTabella, errorePushTransitorio } = await import('../lib/push-trasporto.js');
assert.equal(errorePushTransitorio(0), true);
assert.equal(errorePushTransitorio(429), true);
assert.equal(errorePushTransitorio(503), true);
assert.equal(errorePushTransitorio(410), false);
assert.equal(errorePushTransitorio(400), false);

const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
const auth = Buffer.alloc(16, 3).toString('base64url');
function adminDispositivi(righe) {
  return {
    from() {
      const query = {
        op: 'select', patch: null,
        select() { return this; },
        update(patch) { this.op = 'update'; this.patch = patch; return this; },
        eq() { return this; },
        not() { return this; },
        then(risolvi) {
          risolvi({ data: this.op === 'select' ? righe : null, error: null });
        },
      };
      return query;
    },
  };
}
{
  const righe = ['a', 'b'].map((nome) => ({
    cliente_id: 'c1', dispositivo_id: `d-${nome}`, attive: true,
    endpoint: `https://web.push.apple.com/${nome}`, p256dh, auth,
  }));
  const invii = [];
  const esitiEndpoint = [];
  let giroB = 0;
  const invia = async (subscription) => {
    invii.push(subscription.endpoint);
    if (subscription.endpoint.endsWith('/b')) {
      giroB += 1;
      if (giroB === 1) { const e = new Error('x'); e.statusCode = 500; throw e; }
    }
  };
  const primo = await inviaPushTabella({
    clienti: adminDispositivi(righe),
    tabella: 'notifiche_dispositivi',
    colonnaAccount: 'cliente_id',
    accountId: 'c1',
    payload: '{}',
    invia,
    tentativiInterni: 1,
    timeoutMs: 5000,
    dettaglioTransitori: true,
    onEsitoEndpoint: (endpoint, esitoEndpoint) => esitiEndpoint.push([endpoint, esitoEndpoint]),
  });
  assert.equal(primo.inviate, 1);
  assert.equal(primo.fallite, 1);
  assert.equal(primo.falliteTransitorie, 1);
  assert.equal(invii.length, 2);
  const secondo = await inviaPushTabella({
    clienti: adminDispositivi(righe),
    tabella: 'notifiche_dispositivi',
    colonnaAccount: 'cliente_id',
    accountId: 'c1',
    payload: '{}',
    invia,
    tentativiInterni: 1,
    dettaglioTransitori: true,
    escludiEndpoint: ['https://web.push.apple.com/a'],
  });
  assert.equal(secondo.inviate, 1);
  assert.equal(invii.filter((e) => e.endsWith('/a')).length, 1);
  assert.deepEqual(esitiEndpoint.sort(), [
    ['https://web.push.apple.com/a', 'riuscito'],
    ['https://web.push.apple.com/b', 'transitorio'],
  ]);
  // Senza opzioni chat: nessun dettaglio transitori nell'esito.
  const standard = await inviaPushTabella({
    clienti: adminDispositivi(righe),
    tabella: 'notifiche_dispositivi',
    colonnaAccount: 'cliente_id',
    accountId: 'c1',
    payload: '{}',
    invia: async () => {},
  });
  assert.deepEqual(standard, { inviate: 2, fallite: 0, configurata: true });
}

// Rotta chat: modulo separato, chiave idempotenza e numerino una
// volta sola, campanella/numerino senza riferimenti ai nuovi moduli.
{
  const rotta = leggi('app/api/coach/messaggio/route.js');
  assert.match(rotta, /inviaBannerChatCoach/);
  assert.match(rotta, /inviaPush: inviaPushCliente/);
  assert.match(rotta, /clienti: \[admin, utente\]/);
  assert.equal((rotta.match(/conteggioNumerinoCliente/g) || []).length, 2); // import + chiamata
  assert.match(rotta, /chiave_idempotenza/);
  assert.match(rotta, /tag: `messaggio-\$\{messaggio\.id\}`/);
  for (const file of [
    'components/CampanellaNotifiche.js',
    'lib/numerino-cliente.js',
    'lib/numerino-coach.js',
    'public/sw.js',
  ]) {
    const sorgente = leggi(file);
    assert.equal(sorgente.includes('notifica-chat-coach'), false, file);
    assert.equal(sorgente.includes('notifica-timer'), false, file);
  }
}

// ---------- 21: suono reload e stato ----------
const { normalizzaTimerSalvato } = await import('../lib/timer-allenamento.js');
const adesso = 1_700_000_000_000;
assert.equal(normalizzaTimerSalvato({ minuti: 99, secondi: 0 }, adesso).minuti, 10);
assert.equal(normalizzaTimerSalvato({ stato: 'finito' }, adesso).suonatoInApp, false);
assert.equal(
  normalizzaTimerSalvato({ stato: 'pausa', suonatoInApp: true, scadenzaFinito: adesso }, adesso).suonatoInApp,
  true,
);
{
  const lib = leggi('lib/timer-allenamento.js');
  assert.match(lib, /function riprogrammaBeepCountdown/);
  assert.match(lib, /Reload durante il countdown: beep riprogrammati subito/);
  assert.match(lib, /addEventListener\('pointerdown', gesto/);
  assert.match(lib, /addEventListener\('keydown', gesto\)/);
  assert.match(lib, /ctx\.resume\(\)\.then/);
  assert.match(lib, /visibilityState !== 'visible'|visibilityState === 'visible'/);
  assert.match(lib, /suonatoInApp: finitoInPrimoPiano && suonato/);
  assert.match(lib, /Math\.min\(10, Math\.max\(0/);
  const componente = leggi('components/TimerAllenamento.js');
  assert.match(componente, /avviaSincronizzazioneNotificaTimer/);
  assert.match(componente, /valori=\{\[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10\]\}/);
}

// ---------- 21: azione desiderata client ----------
const { azioneDesiderataTimer } = await import('../lib/notifica-timer-allenamento-client.js');
const memoria = { chiave: 'k1', scadenza: adesso + 60000, confermata: true };
assert.deepEqual(
  azioneDesiderataTimer({ stato: 'in-corso', scadenza: adesso + 60000 }, null, adesso),
  { azione: 'programma', scadenza: adesso + 60000 },
);
assert.equal(
  azioneDesiderataTimer({ stato: 'in-corso', scadenza: adesso + 60000 }, memoria, adesso),
  null,
);
assert.deepEqual(
  azioneDesiderataTimer({ stato: 'pausa' }, memoria, adesso),
  { azione: 'annulla', scadenza: memoria.scadenza },
);
assert.deepEqual(
  azioneDesiderataTimer({ stato: 'fermo' }, memoria, adesso),
  { azione: 'annulla', scadenza: memoria.scadenza },
);
// Finito background: nessuna ack, push+banner resta.
assert.equal(
  azioneDesiderataTimer({ stato: 'finito', suonatoInApp: false }, memoria, adesso),
  null,
);
// Finito primo piano con suono in app: ack dedicata, niente push.
assert.deepEqual(
  azioneDesiderataTimer(
    { stato: 'finito', suonatoInApp: true, scadenzaFinito: memoria.scadenza },
    memoria, adesso,
  ),
  { azione: 'suonato', chiave: 'k1', scadenza: memoria.scadenza },
);
// Pausa sul finito dopo ack maturata: ack prioritaria, non annulla.
assert.deepEqual(
  azioneDesiderataTimer(
    { stato: 'pausa', suonatoInApp: true, scadenzaFinito: memoria.scadenza },
    memoria, adesso,
  ),
  { azione: 'suonato', chiave: 'k1', scadenza: memoria.scadenza },
);
// Ack gia' confermata + pausa: nessuna azione, push non riparte.
assert.equal(
  azioneDesiderataTimer(
    { stato: 'pausa', suonatoInApp: true, scadenzaFinito: memoria.scadenza },
    { ...memoria, ackConfermata: true }, adesso,
  ),
  null,
);
// Ack pendente precedente + nuovo avvio: ack prima di programma.
assert.deepEqual(
  azioneDesiderataTimer(
    { stato: 'in-corso', scadenza: adesso + 90000 },
    { chiave: 'k2', scadenza: adesso + 90000, confermata: false, ackPendente: { chiave: 'k1', scadenza: memoria.scadenza } },
    adesso,
  ),
  { azione: 'suonato', chiave: 'k1', scadenza: memoria.scadenza },
);
// Finito e mai confermata, scadenza appena passata:
// programma ancora (waiter/cron invia dentro la grace).
assert.deepEqual(
  azioneDesiderataTimer(
    { stato: 'finito' },
    { chiave: 'k1', scadenza: adesso - 5000, confermata: false },
    adesso,
  ),
  { azione: 'programma', scadenza: adesso - 5000 },
);
assert.equal(azioneDesiderataTimer({ stato: 'fermo' }, null, adesso), null);

// ---------- 21: waiter primario + cron recupero, DB finto ----------
const {
  attendiNotificaTimer,
  recuperaNotificheTimer,
  FINESTRA_ACK_TIMER_MS,
  scadenzaTimerValida,
  esitoPushTimerDaRiprovare,
  TITOLO_PUSH_TIMER,
  CORPO_PUSH_TIMER,
} = await import('../lib/notifica-timer-allenamento.js');
assert.equal(scadenzaTimerValida(adesso + 60000, adesso), true);
assert.equal(scadenzaTimerValida(adesso + 10 * 60000, adesso), true);
assert.equal(scadenzaTimerValida(adesso + 12 * 60000, adesso), false);
assert.equal(scadenzaTimerValida(adesso - 30000, adesso), true);
assert.equal(scadenzaTimerValida(adesso - 120000, adesso), false);
assert.equal(scadenzaTimerValida(NaN, adesso), false);
assert.equal(esitoPushTimerDaRiprovare({ inviate: 0, configurata: true, stati: ['500'] }), true);
assert.equal(esitoPushTimerDaRiprovare({ inviate: 0, configurata: true, motivo: 'errore-lettura-subscription' }), true);
assert.equal(esitoPushTimerDaRiprovare({ inviate: 0, configurata: true, motivo: 'nessuna-subscription-attiva' }), false);
assert.equal(esitoPushTimerDaRiprovare({ inviate: 1, configurata: true, stati: ['500'] }), false);

function adminTimerFinto(righe) {
  class Query {
    constructor() {
      this.op = 'select'; this.filtri = []; this.patch = null;
      this.ordinamento = null; this.limite = null;
    }
    select() { return this; }
    update(patch) { this.op = 'update'; this.patch = patch; return this; }
    delete() { this.op = 'delete'; return this; }
    eq(c, v) { this.filtri.push(['eq', c, v]); return this; }
    in(c, v) { this.filtri.push(['in', c, v]); return this; }
    lt(c, v) { this.filtri.push(['lt', c, v]); return this; }
    lte(c, v) { this.filtri.push(['lte', c, v]); return this; }
    gte(c, v) { this.filtri.push(['gte', c, v]); return this; }
    order(c, { ascending = true } = {}) { this.ordinamento = [c, ascending]; return this; }
    limit(n) { this.limite = n; return this; }
    corrisponde(r) {
      return this.filtri.every(([tipo, c, v]) => {
        if (tipo === 'eq') return r[c] === v;
        if (tipo === 'in') return v.includes(r[c]);
        if (tipo === 'lt') return r[c] < v;
        if (tipo === 'lte') return r[c] <= v;
        if (tipo === 'gte') return r[c] >= v;
        return true;
      });
    }
    esegui() {
      const trovate = righe.filter((r) => this.corrisponde(r));
      if (this.op === 'update') {
        trovate.forEach((r) => Object.assign(r, this.patch));
        return { data: trovate.map((r) => ({ ...r })), error: null };
      }
      if (this.op === 'delete') {
        for (let i = righe.length - 1; i >= 0; i -= 1) {
          if (this.corrisponde(righe[i])) righe.splice(i, 1);
        }
        return { data: null, error: null };
      }
      let data = trovate.map((r) => ({ ...r }));
      if (this.ordinamento) {
        const [c, asc] = this.ordinamento;
        data.sort((a, b) => (a[c] < b[c] ? -1 : 1) * (asc ? 1 : -1));
      }
      if (this.limite) data = data.slice(0, this.limite);
      return { data, error: null };
    }
    maybeSingle() {
      const esito = this.esegui();
      return Promise.resolve({ data: esito.data?.[0] || null, error: null });
    }
    then(risolvi, rifiuta) {
      return Promise.resolve(this.esegui()).then(risolvi, rifiuta);
    }
  }
  return { from: () => new Query() };
}

function rigaTimer(patch = {}) {
  return {
    id: 'riga-1',
    chiave: 'chiave-1',
    account_id: 'account-1',
    dispositivo_id: 'disp-1',
    ruolo: 'cliente',
    scadenza_at: new Date(adesso + 30000).toISOString(),
    stato: 'programmata',
    tentativi: 0,
    push_esito: null,
    push_inviata_at: null,
    created_at: new Date(adesso).toISOString(),
    updated_at: new Date(adesso).toISOString(),
    ...patch,
  };
}

assert.equal(FINESTRA_ACK_TIMER_MS, 2000);
// Scadenza tra 30s background: waiter avviato alla programmazione
// invia a scadenza+2s, senza aspettare il giro cron del minuto.
{
  const righe = [rigaTimer()];
  let orologio = adesso;
  const invii = [];
  const esito = await attendiNotificaTimer({
    client: adminTimerFinto(righe), clientiPush: null,
    chiave: 'chiave-1', accountId: 'account-1', dispositivoId: 'disp-1',
    adesso: () => orologio,
    attesa: async (ms) => { orologio += ms; },
    inviaPush: async (clienti, accountId, opzioni) => {
      invii.push({ accountId, opzioni, quando: orologio });
      return { inviate: 1, fallite: 0, configurata: true };
    },
  });
  assert.equal(esito.esito, 'inviata');
  assert.equal(invii.length, 1);
  assert.equal(invii[0].quando, adesso + 32000);
  assert.equal(invii[0].accountId, 'account-1');
  assert.equal(invii[0].opzioni.titolo, TITOLO_PUSH_TIMER);
  assert.equal(invii[0].opzioni.corpo, CORPO_PUSH_TIMER);
  assert.equal(invii[0].opzioni.url, '/cliente');
  assert.equal(invii[0].opzioni.tag, 'timer-allenamento-riga-1');
  assert.equal(invii[0].opzioni.ttlSecondi, 180);
  assert.equal('numerino' in invii[0].opzioni, false);
  assert.equal(righe[0].stato, 'inviata');
  assert.equal(righe[0].tentativi, 1);
  assert.ok(righe[0].push_inviata_at);
}

// Annullamento pre-scadenza o ack foreground durante attesa
// waiter: nessuna push, waiter esce sullo stato finale.
for (const statoFinale of ['annullata', 'suonato-in-app']) {
  const righe = [rigaTimer()];
  let orologio = adesso;
  let invii = 0;
  const esito = await attendiNotificaTimer({
    client: adminTimerFinto(righe), clientiPush: null,
    chiave: 'chiave-1', accountId: 'account-1', dispositivoId: 'disp-1',
    adesso: () => orologio,
    attesa: async (ms) => { orologio += ms; righe[0].stato = statoFinale; },
    inviaPush: async () => { invii += 1; return { inviate: 1, fallite: 0, configurata: true }; },
  });
  assert.equal(invii, 0, statoFinale);
  assert.equal(esito.esito, statoFinale);
  assert.equal(righe[0].stato, statoFinale);
}

// Waiter duplicati stessa scadenza: una sola push, decisione
// atomica programmata/invio -> inviata prima della chiamata.
{
  const righe = [rigaTimer({ scadenza_at: new Date(adesso).toISOString() })];
  let orologio = adesso;
  let invii = 0;
  const opzioniWaiter = () => ({
    client: adminTimerFinto(righe), clientiPush: null,
    chiave: 'chiave-1', accountId: 'account-1', dispositivoId: 'disp-1',
    adesso: () => orologio,
    attesa: async (ms) => { orologio += ms; },
    inviaPush: async () => { invii += 1; return { inviate: 1, fallite: 0, configurata: true }; },
  });
  const esiti = await Promise.all([
    attendiNotificaTimer(opzioniWaiter()),
    attendiNotificaTimer(opzioniWaiter()),
  ]);
  assert.equal(invii, 1);
  assert.deepEqual(esiti.map((e) => e.esito).sort(), ['inviata', 'inviata']);
}

// Cron recupero: scadenza futura NON prenotata (tempi normali al
// waiter). Vecchia oltre grace: scaduta. Dovuta waiter morto:
// inviata in recupero.
{
  const righe = [
    rigaTimer({ id: 'lontana', scadenza_at: new Date(adesso + 5 * 60000).toISOString() }),
    rigaTimer({ id: 'vecchia', scadenza_at: new Date(adesso - 10 * 60000).toISOString() }),
    rigaTimer({
      id: 'appesa', stato: 'invio', tentativi: 1,
      scadenza_at: new Date(adesso - 10000).toISOString(),
      updated_at: new Date(adesso - 5 * 60000).toISOString(),
    }),
  ];
  let invii = 0;
  const esito = await recuperaNotificheTimer({
    admin: adminTimerFinto(righe),
    adesso: () => adesso,
    attesa: async () => {},
    inviaPush: async () => { invii += 1; return { inviate: 1, fallite: 0, configurata: true }; },
  });
  assert.equal(esito.candidate, 1);
  assert.equal(invii, 1);
  assert.equal(righe.find((r) => r.id === 'lontana').stato, 'programmata');
  assert.equal(righe.find((r) => r.id === 'vecchia').stato, 'scaduta');
  assert.equal(righe.find((r) => r.id === 'appesa').stato, 'inviata');
}

// Push transitoria waiter: una riprova dopo 2s. Nessuna
// subscription: fallita senza riprova. Coach: url /coach.
{
  const righe = [rigaTimer({
    ruolo: 'coach', scadenza_at: new Date(adesso).toISOString(),
  })];
  let orologio = adesso;
  const attese = [];
  const urls = [];
  let tentativiPush = 0;
  await attendiNotificaTimer({
    client: adminTimerFinto(righe), clientiPush: null,
    chiave: 'chiave-1', accountId: 'account-1', dispositivoId: 'disp-1',
    adesso: () => orologio,
    attesa: async (ms) => { attese.push(ms); orologio += ms; },
    inviaPush: async (clienti, accountId, opzioni) => {
      urls.push(opzioni.url);
      tentativiPush += 1;
      return tentativiPush === 1
        ? { inviate: 0, fallite: 1, configurata: true, stati: ['500'], motivo: 'push-service-500' }
        : { inviate: 1, fallite: 0, configurata: true };
    },
  });
  assert.deepEqual(attese, [1000, 1000, 2000]); // polling vicino + riprova
  assert.deepEqual(urls, ['/coach', '/coach']);
  assert.equal(righe[0].stato, 'inviata');

  const righe2 = [rigaTimer({ scadenza_at: new Date(adesso).toISOString() })];
  let invii2 = 0;
  let orologio2 = adesso;
  await attendiNotificaTimer({
    client: adminTimerFinto(righe2), clientiPush: null,
    chiave: 'chiave-1', accountId: 'account-1', dispositivoId: 'disp-1',
    adesso: () => orologio2,
    attesa: async (ms) => { assert.equal(ms, 1000); orologio2 += ms; },
    inviaPush: async () => {
      invii2 += 1;
      return { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' };
    },
  });
  assert.equal(invii2, 1);
  assert.equal(righe2[0].stato, 'fallita');
  assert.equal(righe2[0].push_esito.motivo, 'nessuna-subscription-attiva');
}

// ---------- 21: migrazione, schema, rotte, cron ----------
{
  const migrazione = leggi('supabase/migrations-storiche/20261222_notifica_timer_allenamento.sql');
  assert.match(migrazione, /create table if not exists public\.notifica_timer_allenamento/);
  assert.match(migrazione, /alter table public\.notifica_timer_allenamento enable row level security/);
  assert.match(migrazione, /account_id = auth\.uid\(\)/);
  assert.match(migrazione, /grant select, insert, update, delete\s+on public\.notifica_timer_allenamento to authenticated/);
  assert.match(migrazione, /grant select, insert, update, delete\s+on public\.notifica_timer_allenamento to service_role/);
  assert.match(migrazione, /create unique index if not exists notifica_timer_allenamento_attiva_idx/);
  assert.match(migrazione, /suonato-in-app/);
  const schema = leggi('supabase/schema.sql');
  assert.match(schema, /create table if not exists public\.notifica_timer_allenamento/);
  assert.match(schema, /grant select, insert, update, delete on public\.notifica_timer_allenamento to authenticated/);
  const rotta = leggi('app/api/timer-allenamento/notifica/route.js');
  assert.match(rotta, /ruoli: \['cliente', 'coach'\]/);
  assert.match(rotta, /scadenzaTimerValida/);
  assert.match(rotta, /'programma', 'attendi', 'annulla', 'suonato'/);
  assert.match(rotta, /attendiNotificaTimer/);
  assert.match(rotta, /maxDuration = 720/);
  assert.match(rotta, /stato: 'suonato-in-app'/);
  assert.match(rotta, /\.gt\('scadenza_at', new Date\(\)\.toISOString\(\)\)/);
  const cron = leggi('app/api/cron/notifica-timer-allenamento/route.js');
  assert.match(cron, /cronAutorizzato/);
  assert.match(cron, /recuperaNotificheTimer/);
  assert.match(cron, /maxDuration = 60/);
  const vercel = JSON.parse(leggi('vercel.json'));
  assert.ok(vercel.crons.some((c) => c.path === '/api/cron/notifica-timer-allenamento'
    && c.schedule === '* * * * *'));
  const client = leggi('lib/notifica-timer-allenamento-client.js');
  assert.match(client, /\/api\/timer-allenamento\/notifica/);
  assert.match(client, /notifiche-dispositivo-id/);
  assert.equal(client.includes('numerino'), true); // solo commento: mai toccato
  assert.equal(client.includes('conteggioNumerino'), false);
  assert.match(client, /azione: 'suonato'/);
  assert.match(client, /azione: 'attendi'/);
  assert.match(client, /apriWaiter/);
  assert.match(client, /ackPendente/);
}

console.log('test-audit-ordine-14-21 ok');
