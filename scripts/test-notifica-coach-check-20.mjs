// Test notifica coach 20 minuti prima del check separata:
// finestra Europe/Rome, nome/orario nel banner, anti-duplicati,
// retry fino al check, nomi manuali, migrazione/cron separati.
import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { readFileSync } from 'node:fs';
import {
  MINUTI_PRIMA_CHECK,
  chiaveNotificaCoachCheck20,
  contenutoNotificaCoachCheck20,
  eseguiNotificaCoachCheck20,
  finestraNotificaCoachCheck20,
  istanteCheckRoma,
  minutiAlCheck,
} from '../lib/notifica-coach-check-20.js';

assert.equal(MINUTI_PRIMA_CHECK, 20);

// Contenuto: nome e orario del check.
assert.deepEqual(
  contenutoNotificaCoachCheck20({ nome: '  Mario   Rossi ', ora_check: '18:00' }),
  { titolo: 'VINCENZO CECORA APP COACHING', corpo: 'Mario Rossi · 18:00 · check' },
);
assert.equal(
  chiaveNotificaCoachCheck20({
    soggetto_chiave: 'cliente:abc', data_check: '2026-12-19', ora_check: '18:00',
  }),
  'notifica-coach-check-20:cliente:abc:2026-12-19:18:00',
);

// Ora solare e legale: 17:40 Europe/Rome = 20 minuti prima delle
// 18:00 in entrambe le stagioni.
for (const [adesso, data] of [
  [new Date('2026-12-19T16:40:00Z'), '2026-12-19'], // Roma 17:40
  [new Date('2026-07-19T15:40:00Z'), '2026-07-19'], // Roma 17:40
]) {
  assert.equal(minutiAlCheck({ data_check: data, ora_check: '18:00' }, adesso), 20);
  assert.equal(istanteCheckRoma(data, '18:00').getTime() - adesso.getTime(), 20 * 60000);
}
// Check dopo mezzanotte: finestra a cavallo di due date.
assert.deepEqual(
  finestraNotificaCoachCheck20(new Date('2026-12-19T22:50:00Z')), // Roma 23:50
  { dataInizio: '2026-12-19', dataFine: '2026-12-20', oraRoma: 23, minutoRoma: 50 },
);
assert.equal(
  minutiAlCheck(
    { data_check: '2026-12-20', ora_check: '00:10' },
    new Date('2026-12-19T22:50:00Z'),
  ),
  20,
);
assert.equal(istanteCheckRoma('2026-02-31', '18:00'), null);
assert.equal(minutiAlCheck({ data_check: '2026-12-19', ora_check: '25:00' }), null);

// --- Admin finto: RPC candidati, profili coach, log dedicato ---
function creaAdmin(candidati, righeCalendario = [], opzioni = {}) {
  const log = [];
  const chiamateRpc = [];
  let prossimoId = 1;

  class Query {
    constructor(tabella) {
      this.tabella = tabella;
      this.operazione = 'select';
      this.filtri = [];
      this.patch = null;
      this.riga = null;
    }
    select() { return this; }
    insert(riga) { this.operazione = 'insert'; this.riga = riga; return this; }
    update(patch) { this.operazione = 'update'; this.patch = patch; return this; }
    eq(colonna, valore) { this.filtri.push([colonna, valore]); return this; }
    is(colonna, valore) { this.filtri.push([colonna, valore]); return this; }
    gte() { return this; }
    lte() { return this; }
    not() { return this; }
    in() { return this; }
    corrisponde(riga) {
      return this.filtri.every(([colonna, valore]) => (riga[colonna] ?? null) === valore);
    }
    esegui() {
      if (this.tabella === 'appuntamenti_calendario_coach') {
        return { data: righeCalendario, error: opzioni.erroreCalendario || null };
      }
      if (this.tabella === 'profiles') {
        // Lettura profili dei manuali diretti (select id, ruolo,
        // stato) distinta dalla lettura coach (select id).
        return this.filtri.length
          ? { data: [{ id: 'coach-1' }], error: null }
          : { data: opzioni.profiliManuali || [], error: null };
      }
      if (this.operazione === 'insert') {
        const duplicato = log.some((r) => r.chiave === this.riga.chiave
          || (r.soggetto_chiave === this.riga.soggetto_chiave
            && r.data_check === this.riga.data_check
            && r.ora_check === this.riga.ora_check));
        if (duplicato) return { data: null, error: { code: '23505' } };
        const riga = {
          id: `log-${prossimoId++}`,
          tentativi: 0,
          push_esito: null,
          push_inviata_at: null,
          created_at: '2026-12-19T16:40:00.000Z',
          updated_at: '2026-12-19T16:40:00.000Z',
          ...this.riga,
        };
        log.push(riga);
        return { data: riga, error: null };
      }
      if (this.operazione === 'update') {
        const riga = log.find((r) => this.corrisponde(r));
        if (!riga) return { data: null, error: null };
        Object.assign(riga, this.patch);
        return { data: riga, error: null };
      }
      const riga = log.find((r) => this.corrisponde(r));
      return { data: riga || null, error: null };
    }
    async single() { return this.esegui(); }
    async maybeSingle() {
      const esito = this.esegui();
      const righeTrovate = Array.isArray(esito.data) ? esito.data : [];
      return { data: righeTrovate[0] ? { ...righeTrovate[0] } : null, error: esito.error };
    }
    async maybeSingle() { return this.esegui(); }
    then(risolvi, rifiuta) {
      return Promise.resolve(this.esegui()).then(risolvi, rifiuta);
    }
  }

  return {
    log,
    chiamateRpc,
    from(tabella) { return new Query(tabella); },
    async rpc(nome, argomenti) {
      chiamateRpc.push({ nome, argomenti });
      assert.equal(nome, 'notifica_coach_check_20_candidati');
      return opzioni.erroreRpc
        ? { data: null, error: opzioni.erroreRpc }
        : { data: candidati, error: null };
    },
  };
}

const candidato = {
  soggetto_chiave: 'cliente:cliente-1',
  cliente_id: 'cliente-1',
  nome: 'Mario Rossi',
  data_check: '2026-12-19',
  ora_check: '18:00',
  fonte: 'scheda',
};
const adesso20 = new Date('2026-12-19T16:40:00Z'); // Roma 17:40

// Consegna a 20 minuti: titolo esatto, corpo nome/orario/check, /coach.
{
  const admin = creaAdmin([candidato]);
  const push = [];
  const inviaPush = async (client, coachId, opzioni) => {
    push.push({ coachId, opzioni });
    return { inviate: 1, fallite: 0, configurata: true };
  };
  const esito = await eseguiNotificaCoachCheck20({ admin, adesso: adesso20, inviaPush });
  assert.equal(esito.ok, true);
  assert.equal(esito.candidati, 1);
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.deepEqual(admin.chiamateRpc[0].argomenti, {
    data_inizio: '2026-12-19', data_fine: '2026-12-20',
  });
  assert.equal(push.length, 1);
  assert.equal(push[0].coachId, 'coach-1');
  assert.equal(push[0].opzioni.titolo, 'VINCENZO CECORA APP COACHING');
  assert.equal(push[0].opzioni.titoloEsatto, true);
  assert.equal(push[0].opzioni.corpo, 'Mario Rossi · 18:00 · check');
  assert.equal(push[0].opzioni.url, '/coach');
  assert.equal(push[0].opzioni.tag, 'notifica-coach-check-20:cliente:cliente-1:2026-12-19:18:00');
  assert.equal(push[0].opzioni.ttlSecondi, 1200);
  assert.equal(admin.log.length, 1);
  assert.equal(admin.log[0].tentativi, 1);
  assert.ok(admin.log[0].push_inviata_at);

  // Corsa successiva: nessun duplicato.
  const secondo = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:41:00Z'),
    inviaPush,
  });
  assert.equal(secondo.risultati[0].esito, 'gia-inviato');
  assert.equal(push.length, 1);
}

// Campanella spenta: retry al minuto dopo, consegna se attivata.
{
  const admin = creaAdmin([candidato]);
  let tentativiPush = 0;
  const inviaPush = async () => {
    tentativiPush += 1;
    return tentativiPush === 1
      ? { inviate: 0, fallite: 0, configurata: true, motivo: 'nessuna-subscription-attiva' }
      : { inviate: 1, fallite: 0, configurata: true };
  };
  const primo = await eseguiNotificaCoachCheck20({ admin, adesso: adesso20, inviaPush });
  assert.equal(primo.risultati[0].esito, 'non-consegnato');
  const secondo = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:41:00Z'),
    inviaPush,
  });
  assert.equal(secondo.risultati[0].esito, 'inviato');
  assert.equal(tentativiPush, 2);
  assert.equal(admin.log[0].tentativi, 2);
}

// Inserito/spostato già dentro i 20 minuti (19, 10 e 1 minuto
// prima) o prima corsa utile dopo un cron saltato: l'avviso parte
// subito alla prima corsa, comunque prima del check, e la corsa
// successiva non duplica. Era il caso del nome manuale di prova
// inserito dentro la finestra: nessun avviso mai.
for (const adesso of [
  new Date('2026-12-19T16:41:00Z'), // Roma 17:41, check 18:00
  new Date('2026-12-19T16:50:00Z'), // Roma 17:50
  new Date('2026-12-19T16:59:00Z'), // Roma 17:59
]) {
  const admin = creaAdmin([candidato]);
  let push = 0;
  const inviaPush = async () => { push += 1; return { inviate: 1, fallite: 0, configurata: true }; };
  const esito = await eseguiNotificaCoachCheck20({ admin, adesso, inviaPush });
  assert.equal(esito.candidati, 1);
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.equal(push, 1);
  assert.equal(admin.log.length, 1);
  const secondo = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date(adesso.getTime() + 60000),
    inviaPush,
  });
  // A check iniziato (17:59 + 1 minuto) nessun candidato; prima
  // del check il log anti-duplicati blocca il secondo banner.
  if (adesso.getTime() < new Date('2026-12-19T16:59:00Z').getTime()) {
    assert.equal(secondo.risultati[0].esito, 'gia-inviato');
  } else {
    assert.equal(secondo.candidati, 0);
  }
  assert.equal(push, 1);
}

// Fuori finestra: 21 minuti prima e check già iniziato = niente.
for (const adesso of [new Date('2026-12-19T16:39:00Z'), new Date('2026-12-19T17:00:00Z')]) {
  const admin = creaAdmin([candidato]);
  let push = 0;
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso,
    inviaPush: async () => { push += 1; return { inviate: 1 }; },
  });
  assert.equal(esito.candidati, 0);
  assert.equal(push, 0);
  assert.equal(admin.log.length, 0);
}

// Nome manuale solo-calendario (non presente tra attivi/
// disattivati): stesso avviso, cliente_id nullo, anche inserito
// già dentro i 20 minuti.
{
  const manuale = {
    soggetto_chiave: 'manuale:appuntamento-1',
    cliente_id: null,
    nome: 'Luca Verdi',
    data_check: '2026-12-19',
    ora_check: '18:00',
    fonte: 'manuale',
  };
  const admin = creaAdmin([manuale]);
  const titoli = [];
  const corpi = [];
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:50:00Z'), // Roma 17:50, check 18:00
    inviaPush: async (client, coachId, opzioni) => {
      titoli.push(opzioni.titolo);
      corpi.push(opzioni.corpo);
      return { inviate: 1, fallite: 0, configurata: true };
    },
  });
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.deepEqual(titoli, ['VINCENZO CECORA APP COACHING']);
  assert.deepEqual(corpi, ['Luca Verdi · 18:00 · check']);
  assert.equal(admin.log[0].cliente_id, null);
  assert.equal(admin.log[0].nome, 'Luca Verdi');
}


// Ripiego diretto manuali: RPC a zero (vecchia/lenta/errore) ma
// riga manuale "Prova test" 20:00 nel calendario: alle 19:40
// Europe/Rome entra in finestra e il banner parte. Era il caso
// segnalato: appuntamento presente, candidati sempre 0.
for (const opzioni of [{}, { erroreRpc: { code: 'PGRST202' } }]) {
  const admin = creaAdmin([], [{
    id: 'appuntamento-prova', cliente_id: null,
    nome_calendario: 'Prova test', data_check: '2026-12-19', ora_check: '20:00',
  }], opzioni);
  const corpi = [];
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T18:40:00Z'), // Roma 19:40
    inviaPush: async (client, coachId, o) => { corpi.push(o.corpo); return { inviate: 1 }; },
  });
  assert.equal(esito.candidatiRpc, 0);
  assert.equal(esito.candidatiManualiDiretti, 1);
  assert.equal(esito.candidati, 1);
  assert.equal(esito.risultati[0].esito, 'inviato');
  assert.deepEqual(corpi, ['Prova test · 20:00 · check']);
  assert.equal(admin.log[0].soggetto_chiave, 'manuale:appuntamento-prova');
  assert.equal(admin.log[0].cliente_id, null);
}
// Dedupe: stessa riga da RPC e da lettura diretta = un solo
// candidato, un solo banner. Formati data/ora con timestamp e
// secondi normalizzati.
{
  const riga = {
    id: 'appuntamento-1', cliente_id: null, nome_calendario: 'Luca Verdi',
    data_check: '2026-12-19', ora_check: '18:00',
  };
  const admin = creaAdmin([{
    soggetto_chiave: 'manuale:appuntamento-1', cliente_id: null,
    nome: 'Luca Verdi', data_check: '2026-12-19T00:00:00.000Z',
    ora_check: '18:00:00', fonte: 'manuale',
  }], [riga]);
  let push = 0;
  const esito = await eseguiNotificaCoachCheck20({
    admin,
    adesso: new Date('2026-12-19T16:50:00Z'),
    inviaPush: async () => { push += 1; return { inviate: 1 }; },
  });
  assert.equal(esito.candidatiGrezzi, 1);
  assert.equal(esito.candidati, 1);
  assert.equal(push, 1);
}

// --- Dispositivi dedicati: app chiusa e sloggato ---
// La subscription coach specchiata resta nella tabella separata
// anche se la riga condivisa viene riassegnata a un altro account:
// il cron invia da lì, senza sessione e senza pannello aperto.
{
  const ecdh = createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.alloc(32, 9));
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY =
    ecdh.getPublicKey(null, 'uncompressed').toString('base64url');
  process.env.VAPID_PRIVATE_KEY = Buffer.alloc(32, 9).toString('base64url');
  process.env.VAPID_SUBJECT = 'mailto:vcecora@gmail.com';
  const {
    inviaPushCoachCheck20,
    ruotaDispositivoCoachCheck20,
    specchiaDispositivoCoachCheck20,
  } = await import('../lib/notifica-coach-check-20-dispositivi.js');

  const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
  const auth = Buffer.alloc(16, 3).toString('base64url');
  const subscription = {
    endpoint: 'https://web.push.apple.com/coach-check-20',
    keys: { p256dh, auth },
  };
  const righe = [];
  class QueryDedicata {
    constructor() { this.op = 'select'; this.filtri = []; this.patch = null; this.riga = null; }
    select() { return this; }
    delete() { this.op = 'delete'; return this; }
    update(patch) { this.op = 'update'; this.patch = patch; return this; }
    upsert(riga) { this.op = 'upsert'; this.riga = riga; return this; }
    eq(c, v) { this.filtri.push(['eq', c, v]); return this; }
    neq(c, v) { this.filtri.push(['neq', c, v]); return this; }
    or(espressione) {
      const alternative = espressione.split(',').map((parte) => {
        const [c, , v] = parte.split('.');
        return [c, v];
      });
      this.filtri.push(['or-neq', alternative]);
      return this;
    }
    not() { return this; }
    corrisponde(r) {
      return this.filtri.every(([tipo, c, v]) => {
        if (tipo === 'or-neq') return c.some(([colonna, valore]) => r[colonna] !== valore);
        return tipo === 'eq' ? r[c] === v : r[c] !== v;
      });
    }
    esegui() {
      if (this.op === 'delete') {
        for (let i = righe.length - 1; i >= 0; i -= 1) {
          if (this.corrisponde(righe[i])) righe.splice(i, 1);
        }
        return { data: null, error: null };
      }
      if (this.op === 'upsert') {
        const i = righe.findIndex((r) => r.coach_id === this.riga.coach_id
          && r.dispositivo_id === this.riga.dispositivo_id);
        if (i >= 0) righe[i] = { ...righe[i], ...this.riga };
        else righe.push({ ...this.riga });
        return { data: { coach_id: this.riga.coach_id }, error: null };
      }
      if (this.op === 'update') {
        righe.filter((r) => this.corrisponde(r))
          .forEach((r) => Object.assign(r, this.patch));
        return { data: null, error: null };
      }
      return { data: righe.filter((r) => this.corrisponde(r)), error: null };
    }
    async single() { return this.esegui(); }
    async maybeSingle() {
      const esito = this.esegui();
      const righeTrovate = Array.isArray(esito.data) ? esito.data : [];
      return { data: righeTrovate[0] ? { ...righeTrovate[0] } : null, error: esito.error };
    }
    then(risolvi, rifiuta) { return Promise.resolve(this.esegui()).then(risolvi, rifiuta); }
  }
  const adminDedicato = {
    from(tabella) {
      assert.equal(tabella, 'notifica_coach_check_20_dispositivi');
      return new QueryDedicata();
    },
  };

  assert.equal(await specchiaDispositivoCoachCheck20(adminDedicato, {
    coachId: 'coach-1', dispositivoId: 'iphone-coach', attive: true,
    subscription, userAgent: 'iPhone',
  }), true);
  assert.equal(righe.length, 1);
  assert.equal(righe[0].attive, true);
  assert.equal(righe[0].endpoint, subscription.endpoint);

  // Invio server-only dalla riga dedicata: payload titolo esatto,
  // TTL fino al check, nessuna lettura della tabella condivisa.
  const invii = [];
  const esitoInvio = await inviaPushCoachCheck20(adminDedicato, 'coach-1', {
    titolo: 'VINCENZO CECORA APP COACHING',
    corpo: 'Prova test · 20:30 · check',
    url: '/coach',
    tag: 'notifica-coach-check-20:manuale:x:2026-12-19:20:30',
    ttlSecondi: 1200,
  }, async (sub, payload, opzioni) => {
    invii.push({ sub, payload: JSON.parse(payload), opzioni });
  });
  assert.deepEqual(esitoInvio, { inviate: 1, fallite: 0, configurata: true });
  assert.equal(invii[0].sub.endpoint, subscription.endpoint);
  assert.equal(invii[0].payload.titolo, 'VINCENZO CECORA APP COACHING');
  assert.equal(invii[0].payload.titoloEsatto, true);
  assert.equal(invii[0].payload.corpo, 'Prova test · 20:30 · check');
  assert.equal(invii[0].opzioni.TTL, 1200);
  assert.equal(invii[0].opzioni.urgency, 'high');
  assert.ok(righe[0].ultimo_invio_at);

  // Rotazione ad app chiusa/sloggato aggiorna la riga dedicata.
  const nuovaSubscription = {
    endpoint: 'https://web.push.apple.com/coach-check-20-nuova',
    keys: { p256dh, auth },
  };
  assert.equal(await ruotaDispositivoCoachCheck20(adminDedicato, {
    vecchioEndpoint: subscription.endpoint,
    subscription: nuovaSubscription,
  }), true);
  assert.equal(righe[0].endpoint, nuovaSubscription.endpoint);

  // Riallineamento (punto 21): nuovo endpoint già specchiato su
  // altra riga con chiavi vecchie -> attiva con chiavi fresche,
  // vecchia riga liberata, nessun errore unique.
  righe.push({
    coach_id: 'coach-1', dispositivo_id: 'altro-device', attive: false,
    endpoint: 'https://web.push.apple.com/coach-check-20-altra',
    p256dh: 'vecchia', auth: 'vecchia',
  });
  assert.equal(await ruotaDispositivoCoachCheck20(adminDedicato, {
    vecchioEndpoint: nuovaSubscription.endpoint,
    subscription: {
      endpoint: 'https://web.push.apple.com/coach-check-20-altra',
      keys: { p256dh, auth },
    },
  }), true);
  assert.deepEqual([righe[1].attive, righe[1].p256dh], [true, p256dh]);
  assert.equal(righe[0].endpoint, null);
  righe.splice(1, 1); // ripristina lo scenario a una riga

  // Campanella coach spenta: specchio spento, nessun invio.
  await specchiaDispositivoCoachCheck20(adminDedicato, {
    coachId: 'coach-1', dispositivoId: 'iphone-coach', attive: false,
  });
  assert.equal(righe[0].attive, false);
  assert.equal(righe[0].endpoint, null);
  const esitoSpento = await inviaPushCoachCheck20(adminDedicato, 'coach-1', {
    titolo: 'VINCENZO CECORA APP COACHING', corpo: 'x · 20:30 · check',
  }, async () => { throw new Error('non deve inviare'); });
  assert.equal(esitoSpento.inviate, 0);
  assert.equal(esitoSpento.motivo, 'nessuna-subscription-attiva');
}


// --- Cache cron: letture Supabase sempre fresche ---
// Next.js 14 può servire dalla Data Cache la prima risposta GET
// con la stessa query: il client dedicato del modulo deve forzare
// no-store su ogni fetch, preservando metodo/header/body.
{
  const {
    clientAdminNotificaCoachCheck20,
    fetchSenzaCacheNotificaCoachCheck20,
  } = await import('../lib/notifica-coach-check-20-admin.js');

  const chiamate = [];
  const fetchFinta = async (input, init) => {
    chiamate.push({ input, init });
    return new Response('[]', {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  };
  const fetchSenzaCache = fetchSenzaCacheNotificaCoachCheck20(fetchFinta);
  await fetchSenzaCache('https://esempio.invalid/rest/v1/x', {
    method: 'POST',
    headers: { 'x-prova': '1' },
    body: '{"a":1}',
    cache: 'force-cache',
  });
  assert.equal(chiamate[0].init.cache, 'no-store');
  assert.equal(chiamate[0].init.method, 'POST');
  assert.deepEqual(chiamate[0].init.headers, { 'x-prova': '1' });
  assert.equal(chiamate[0].init.body, '{"a":1}');

  // Stessa query GET due volte tramite il client dedicato: due
  // fetch reali, entrambe no-store (nessuna risposta riusata).
  const adminSenzaCache = clientAdminNotificaCoachCheck20(
    { url: 'https://esempio.invalid', serviceKey: 'chiave-prova' },
    fetchFinta,
  );
  assert.ok(adminSenzaCache);
  for (let i = 0; i < 2; i += 1) {
    const { data, error } = await adminSenzaCache
      .from('appuntamenti_calendario_coach')
      .select('id, nome_calendario, data_check, ora_check')
      .gte('data_check', '2026-12-19')
      .lte('data_check', '2026-12-20')
      .not('nome_calendario', 'is', null);
    assert.equal(error, null);
    assert.deepEqual(data, []);
  }
  assert.equal(chiamate.length, 3);
  assert.equal(chiamate[1].input, chiamate[2].input);
  assert.equal(chiamate[1].init.cache, 'no-store');
  assert.equal(chiamate[2].init.cache, 'no-store');
  assert.equal(clientAdminNotificaCoachCheck20(null), null);
  assert.equal(clientAdminNotificaCoachCheck20({ url: 'x' }), null);
}

// --- Integrazione separata: cron, rotta, migrazione, docs ---
const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');

const vercel = JSON.parse(leggi('vercel.json'));
assert.deepEqual(vercel.crons, [
  { path: '/api/cron/promemoria-check', schedule: '0 * * * *' },
  { path: '/api/cron/promemoria-peso', schedule: '*/15 * * * *' },
  { path: '/api/cron/notifica-coach-check-20', schedule: '* * * * *' },
  { path: '/api/cron/pulizia-frammenti-eliminati', schedule: '0 3 1 */2 *' },
  { path: '/api/cron/notifica-timer-allenamento', schedule: '* * * * *' },
]);
const rotta = leggi('app/api/cron/notifica-coach-check-20/route.js');
assert.match(rotta, /CRON_SECRET/);
assert.match(rotta, /inviaPushCoachCheck20/);
assert.match(rotta, /clientAdminNotificaCoachCheck20\(configurazioneSupabase\(\)\)/);
assert.equal(rotta.includes('clientAdmin()'), false);
assert.match(rotta, /export const fetchCache = 'force-no-store';/);
assert.match(rotta, /export const revalidate = 0;/);
assert.match(rotta, /'Cache-Control': 'no-store, max-age=0'/);
assert.equal(rotta.includes('inviaPushAccount'), false);
assert.match(rotta, /eseguiNotificaCoachCheck20/);
assert.equal(rotta.includes('messaggi'), false);

const lib = leggi('lib/notifica-coach-check-20.js');
assert.equal(lib.includes("from('messaggi')"), false);
assert.equal(lib.includes('notifiche_dispositivi'), false);
assert.match(lib, /titolo: 'VINCENZO CECORA APP COACHING'/);
assert.match(lib, /corpo: `\$\{nome\} · \$\{ora\} · check`/);
assert.match(lib, /titoloEsatto: true/);
assert.match(lib, /candidatiManualiDiretti/);
assert.match(lib, /from\('appuntamenti_calendario_coach'\)/);
assert.equal(lib.includes('inserito-meno-20'), false);
assert.equal(lib.includes('Check tra 20 minuti —'), false);
assert.equal(lib.includes('Orario check:'), false);

const migrazione = leggi('supabase/migrations-storiche/20261219_notifica_coach_check_20_separata.sql');
assert.match(migrazione, /create table if not exists public\.notifica_coach_check_20_log/);
assert.match(migrazione, /unique \(soggetto_chiave, data_check, ora_check\)/);
assert.match(migrazione, /alter table public\.notifica_coach_check_20_log enable row level security/);
assert.match(migrazione, /revoke all on public\.notifica_coach_check_20_log from public, anon, authenticated/);
assert.match(migrazione, /grant select, insert, update, delete on public\.notifica_coach_check_20_log to service_role/);
assert.match(migrazione, /grant select on public\.appuntamenti_calendario_coach to service_role/);
assert.match(migrazione, /notifica_coach_check_20_candidati/);
assert.match(migrazione, /appuntamenti_calendario_coach/);
assert.match(migrazione, /not like 'trashed%'/);
assert.match(migrazione, /grant execute on function public\.notifica_coach_check_20_candidati\(date, date\)/);
assert.equal(/(create|alter|drop) table[^;]*(notifiche_dispositivi|messaggi|promemoria_check_log|promemoria_peso_log)/i.test(migrazione), false);

const migrazioneManuale = leggi('supabase/migrations-storiche/20261219_notifica_coach_check_20_nome_manuale.sql');
assert.match(migrazioneManuale, /create or replace function public\.notifica_coach_check_20_candidati\(date, date\)|create or replace function public\.notifica_coach_check_20_candidati\(/);
assert.match(migrazioneManuale, /a\.nome_calendario is not null/);
assert.match(migrazioneManuale, /char_length\(trim\(a\.nome_calendario\)\) between 1 and 120/);
assert.equal(migrazioneManuale.includes("position(' ' in trim(a.nome_calendario))"), false);
assert.match(migrazioneManuale, /left join public\.profiles p on p\.id = a\.cliente_id/);
assert.match(migrazioneManuale, /coalesce\(p\.stato, ''\) like 'trashed%'/);
assert.match(migrazioneManuale, /substring\(ora_check from 1 for 5\)/);
assert.match(migrazioneManuale, /grant execute on function public\.notifica_coach_check_20_candidati\(date, date\)/);
assert.equal(/(create|alter|drop) table/i.test(migrazioneManuale), false);

const schema = leggi('supabase/schema.sql');
assert.match(schema, /20261219_notifica_coach_check_20_separata\.sql/);
assert.match(schema, /20261219_notifica_coach_check_20_nome_manuale\.sql/);
assert.match(schema, /create table if not exists public\.notifica_coach_check_20_log/);
assert.match(leggi('app/privacy/page.js'), /check è tra 20 minuti/);
const pushServer = leggi('lib/push-server.js');
// Il ramo titoloEsatto in push-server era senza chiamanti (il
// check 20 usa il suo wrapper dedicato, che mette titolo esatto
// e flag nel proprio payload: asserito sotto su dispositivi):
// rimosso, qui il titolo è sempre contestuale.
assert.equal(pushServer.includes('titoloEsatto ?'), false);
assert.match(pushServer, /titolo: titoloPush\(titolo\)/);
// Solo push: il flag titoloEsatto viaggia nel payload solo per
// questa notifica, così il service worker mostra il titolo esatto
// sullo schermo/barra notifiche invece di "Nuovo avviso"; le altre
// push non portano il flag e restano invariate.
const serviceWorker = leggi('public/sw.js');
assert.match(serviceWorker, /dati\.titoloEsatto === true && titoloGrezzo/);
assert.match(serviceWorker, /showNotification\(titolo/);
assert.match(serviceWorker, /silent: false/);
assert.match(lib, /SOLO una notifica push/);
assert.match(lib, /nessun avviso dentro l'app/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /Rimozione completa/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /VINCENZO CECORA APP COACHING/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /prima corsa successiva/);
assert.equal(leggi('docs/notifica-coach-check-20.md').includes('nessun avviso in ritardo'), false);
assert.match(leggi('docs/notifica-coach-check-20.md'), /Solo \*\*notifica push\*\*/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /nessun avviso dentro l'app/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /Ripiego pannello/);

// Ripiego pannello coach aperto: stessa corsa separata ogni
// 60 secondi, solo coach approvato, anti-duplicati sul server.
const rottaPannello = leggi('app/api/coach/notifica-check-20/route.js');
assert.match(rottaPannello, /utenteAutorizzato\(req, \{\s*ruoli: \['coach'\],\s*stati: \['approved'\],?\s*\}\)/);
assert.match(rottaPannello, /eseguiNotificaCoachCheck20/);
assert.match(rottaPannello, /inviaPushCoachCheck20/);
assert.match(rottaPannello, /clientAdminNotificaCoachCheck20\(config\)/);
assert.match(rottaPannello, /export const fetchCache = 'force-no-store';/);
assert.match(rottaPannello, /export const revalidate = 0;/);
assert.match(rottaPannello, /'Cache-Control': 'no-store, max-age=0'/);
assert.equal(rottaPannello.includes('inviaPushAccount'), false);
assert.equal(rottaPannello.includes("from('messaggi')"), false);
const clientRipiego = leggi('lib/notifica-coach-check-20-client.js');
assert.match(clientRipiego, /\/api\/coach\/notifica-check-20/);
const paginaCoach = leggi('app/coach/page.js');
assert.match(paginaCoach, /controllaNotificaCoachCheck20\(\);/);
assert.match(paginaCoach, /setInterval\(\(\) => \{\s*carica\(\);\s*controllaNotificaCoachCheck20\(\);/);
assert.match(rotta, /motivi/);
assert.match(pushServer, /ttlSecondi/);
assert.match(serviceWorker, /const VERSIONE = 'v12';/);
const migrazioneRiparazione = leggi('supabase/migrations-storiche/20261219_notifica_coach_check_20_riparazione.sql');
assert.match(migrazioneRiparazione, /grant select, insert, update, delete\s+on public\.notifica_coach_check_20_log to service_role/);
assert.match(migrazioneRiparazione, /grant select, update on public\.notifiche_dispositivi to service_role/);
assert.match(migrazioneRiparazione, /create or replace function public\.notifica_coach_check_20_candidati\(/);
assert.match(migrazioneRiparazione, /a\.nome_calendario is not null/);
assert.equal(/(create|alter|drop) table/i.test(migrazioneRiparazione), false);
assert.match(schema, /20261219_notifica_coach_check_20_riparazione\.sql/);
assert.match(schema, /20261219_notifica_coach_check_20_app_chiusa\.sql/);
assert.match(schema, /create table if not exists public\.notifica_coach_check_20_dispositivi/);
assert.match(schema, /grant select, insert, update, delete on public\.notifica_coach_check_20_dispositivi to service_role/);

// App chiusa/sloggato: dispositivi dedicati, specchio campanella
// coach, rotazione service worker, backfill migrazione.
const dispositivi = leggi('lib/notifica-coach-check-20-dispositivi.js');
assert.match(dispositivi, /notifica_coach_check_20_dispositivi/);
assert.equal(dispositivi.includes("from('notifiche_dispositivi')"), false);
assert.match(dispositivi, /app chiusa e sloggato/);
assert.match(dispositivi, /titoloEsatto: true/);
const rottaCampanellaCoach = leggi('app/api/coach/notifiche/route.js');
assert.match(rottaCampanellaCoach, /specchiaDispositivoCoachCheck20/);
const rottaRotazione = leggi('app/api/cliente/notifiche-rotazione/route.js');
assert.match(rottaRotazione, /ruotaDispositivoCoachCheck20/);
const migrazioneAppChiusa = leggi(
  'supabase/migrations-storiche/20261219_notifica_coach_check_20_app_chiusa.sql',
);
assert.match(migrazioneAppChiusa, /create table if not exists public\.notifica_coach_check_20_dispositivi/);
assert.match(migrazioneAppChiusa, /enable row level security/);
assert.match(migrazioneAppChiusa, /revoke all on public\.notifica_coach_check_20_dispositivi/);
assert.match(migrazioneAppChiusa, /grant select, insert, update, delete/);
assert.match(migrazioneAppChiusa, /insert into public\.notifica_coach_check_20_dispositivi/);
assert.match(migrazioneAppChiusa, /from public\.notifiche_dispositivi d/);
assert.match(migrazioneAppChiusa, /p\.ruolo = 'coach'/);
assert.match(migrazioneAppChiusa, /on conflict \(coach_id, dispositivo_id\) do update/);
assert.equal(/(create|alter|drop) table[^;]*(notifiche_dispositivi|messaggi|promemoria_check_log|promemoria_peso_log)/i.test(migrazioneAppChiusa), false);
assert.match(leggi('docs/notifica-coach-check-20.md'), /app chiusa e sloggato/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /cache: 'no-store'/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /notifica-coach-check-20-admin\.js/);
const adminDedicato = leggi('lib/notifica-coach-check-20-admin.js');
assert.match(adminDedicato, /cache: 'no-store'/);
assert.match(adminDedicato, /global: \{ fetch: fetchSenzaCacheNotificaCoachCheck20\(fetchImpl\) \}/);
assert.match(leggi('docs/notifica-coach-check-20.md'), /20261219_notifica_coach_check_20_app_chiusa\.sql/);

console.log('test-notifica-coach-check-20: ok');
