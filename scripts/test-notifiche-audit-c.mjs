// Test audit C notifiche (logica pura, nessuna rete):
// - trasporto push parametrizzato tabella/TTL/payload, wrapper
//   campanella e coach check 20 separati;
// - specchio coach20: esito distinto, scelta attiva senza
//   subscription cancella endpoint vecchio, cap specchiato, stato
//   visibile e riparabile (retry sync), riga principale assente
//   non tocca lo specchio;
// - subscription client sicura: riuso stessa chiave senza
//   cancellazione, rollback se sostituzione non confermata;
// - registrazione SW helper unico, numerino client centralizzato;
// - handler campanella condiviso con endpoint/ruoli separati.
import assert from 'node:assert/strict';
import { createECDH } from 'node:crypto';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const ecdh = createECDH('prime256v1');
ecdh.setPrivateKey(Buffer.alloc(32, 9));
process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY =
  ecdh.getPublicKey(null, 'uncompressed').toString('base64url');
process.env.VAPID_PRIVATE_KEY = Buffer.alloc(32, 9).toString('base64url');
process.env.VAPID_SUBJECT = 'mailto:vcecora@gmail.com';

const p256dh = Buffer.concat([Buffer.from([4]), Buffer.alloc(64, 7)]).toString('base64url');
const auth = Buffer.alloc(16, 3).toString('base64url');
const sub = (nome) => ({
  endpoint: `https://web.push.apple.com/${nome}`,
  keys: { p256dh, auth },
});

// --- Fake Supabase generico su tabelle in memoria ---
function creaAdminFinto(tabelle, { fallisciTabella = null } = {}) {
  class Query {
    constructor(tabella) {
      this.tabella = tabella; this.op = 'select'; this.filtri = [];
      this.patch = null; this.riga = null; this.ordinamento = null;
    }
    select() { return this; }
    delete() { this.op = 'delete'; return this; }
    update(patch) { this.op = 'update'; this.patch = patch; return this; }
    upsert(riga) { this.op = 'upsert'; this.riga = riga; return this; }
    eq(c, v) { this.filtri.push(['eq', c, v]); return this; }
    neq(c, v) { this.filtri.push(['neq', c, v]); return this; }
    not(c, op, v) { this.filtri.push(['not', c, op, v]); return this; }
    or(espressione) {
      const alternative = espressione.split(',').map((parte) => {
        const [c, , v] = parte.split('.');
        return [c, v];
      });
      this.filtri.push(['or-neq', alternative]);
      return this;
    }
    order(c, { ascending = true } = {}) { this.ordinamento = [c, ascending]; return this; }
    corrisponde(r) {
      return this.filtri.every(([tipo, c, v, extra]) => {
        if (tipo === 'or-neq') return c.some(([colonna, valore]) => r[colonna] !== valore);
        if (tipo === 'not') return extra === null ? r[c] !== null && r[c] !== undefined : true;
        return tipo === 'eq' ? r[c] === v : r[c] !== v;
      });
    }
    esegui() {
      if (fallisciTabella === this.tabella) {
        return { data: null, error: { code: '42501' } };
      }
      const righe = tabelle[this.tabella] || (tabelle[this.tabella] = []);
      if (this.op === 'delete') {
        for (let i = righe.length - 1; i >= 0; i -= 1) {
          if (this.corrisponde(righe[i])) righe.splice(i, 1);
        }
        return { data: null, error: null };
      }
      if (this.op === 'upsert') {
        const chiave = this.tabella === 'notifica_coach_check_20_dispositivi'
          ? ['coach_id', 'dispositivo_id'] : ['cliente_id', 'dispositivo_id'];
        const i = righe.findIndex((r) => chiave.every((c) => r[c] === this.riga[c]));
        if (i >= 0) righe[i] = { ...righe[i], ...this.riga };
        else righe.push({ ...this.riga });
        const salvata = i >= 0 ? righe[i] : righe[righe.length - 1];
        return { data: salvata, error: null };
      }
      if (this.op === 'update') {
        righe.filter((r) => this.corrisponde(r))
          .forEach((r) => Object.assign(r, this.patch));
        return { data: null, error: null };
      }
      let trovate = righe.filter((r) => this.corrisponde(r));
      if (this.ordinamento) {
        const [c, asc] = this.ordinamento;
        trovate = [...trovate].sort((a, b) =>
          String(a[c] || '').localeCompare(String(b[c] || '')) * (asc ? 1 : -1));
      }
      return { data: trovate, error: null };
    }
    async single() {
      const esito = this.esegui();
      return { ...esito, data: Array.isArray(esito.data) ? esito.data[0] || null : esito.data };
    }
    async maybeSingle() {
      const esito = this.esegui();
      return { ...esito, data: Array.isArray(esito.data) ? esito.data[0] || null : esito.data };
    }
    then(risolvi, rifiuta) { return Promise.resolve(this.esegui()).then(risolvi, rifiuta); }
  }
  return { from: (tabella) => new Query(tabella) };
}

const {
  specchiaCapDispositiviCoachCheck20,
  specchiaDispositivoCoachCheck20Dettaglio,
  statoSpecchioCoachCheck20,
  inviaPushCoachCheck20,
} = await import('../lib/notifica-coach-check-20-dispositivi.js');
const { inviaPushTabella, ttlPushSecondi } = await import('../lib/push-trasporto.js');

// --- Trasporto: tabella/TTL/payload parametrizzati, retry 5xx ---
assert.equal(ttlPushSecondi(undefined, 1200), 1200);
assert.equal(ttlPushSecondi(30, 1200), 60);
assert.equal(ttlPushSecondi(999999, 1200), 86400);
{
  const tabelle = {
    notifiche_dispositivi: [{
      cliente_id: 'c1', dispositivo_id: 'd1', attive: true,
      endpoint: sub('a').endpoint, p256dh, auth,
    }],
  };
  let tentativi = 0;
  const opzioniViste = [];
  const esito = await inviaPushTabella({
    clienti: creaAdminFinto(tabelle),
    tabella: 'notifiche_dispositivi',
    colonnaAccount: 'cliente_id',
    accountId: 'c1',
    payload: '{"titolo":"x"}',
    ttlPredefinito: 86400,
    attesaRetryMs: 1,
    invia: async (subscription, payload, opzioni) => {
      tentativi += 1; opzioniViste.push(opzioni);
      assert.equal(payload, '{"titolo":"x"}');
      if (tentativi === 1) { const e = new Error('x'); e.statusCode = 500; throw e; }
    },
  });
  assert.deepEqual(esito, { inviate: 1, fallite: 0, configurata: true });
  assert.equal(tentativi, 2);
  assert.equal(opzioniViste[0].TTL, 86400);
  assert.ok(tabelle.notifiche_dispositivi[0].ultimo_invio_at);
}

// --- Specchio: esito distinto, scelta attiva senza subscription
// cancella il vecchio endpoint consegnabile ---
{
  const tabelle = { notifica_coach_check_20_dispositivi: [] };
  const admin = creaAdminFinto(tabelle);
  assert.deepEqual(await specchiaDispositivoCoachCheck20Dettaglio(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', attive: true, subscription: sub('vecchia'),
  }), { specchiato: true });
  assert.equal(tabelle.notifica_coach_check_20_dispositivi[0].endpoint, sub('vecchia').endpoint);

  // Scelta attiva senza subscription: endpoint cancellato, non riattivato.
  assert.deepEqual(await specchiaDispositivoCoachCheck20Dettaglio(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', attive: true,
  }), { specchiato: true });
  const riga = tabelle.notifica_coach_check_20_dispositivi[0];
  assert.equal(riga.attive, true);
  assert.equal(riga.endpoint, null);
  assert.equal(riga.p256dh, null);

  // Fallimento specchio: esito distinto, mai silenzio.
  const adminRotto = creaAdminFinto(tabelle, { fallisciTabella: 'notifica_coach_check_20_dispositivi' });
  assert.deepEqual(await specchiaDispositivoCoachCheck20Dettaglio(adminRotto, {
    coachId: 'coach-1', dispositivoId: 'iphone', attive: true, subscription: sub('nuova'),
  }), { specchiato: false, motivo: 'specchio-fallito' });
}

// --- Cap 10 specchiato ---
{
  const tabelle = {
    notifica_coach_check_20_dispositivi: ['d-vecchio-1', 'd-vecchio-2'].map((d) => ({
      coach_id: 'coach-1', dispositivo_id: d, attive: true,
      endpoint: sub(d).endpoint, p256dh, auth,
    })),
  };
  const esito = await specchiaCapDispositiviCoachCheck20(creaAdminFinto(tabelle), {
    coachId: 'coach-1', dispositiviSpenti: ['d-vecchio-1', 'd-vecchio-2'],
  });
  assert.deepEqual(esito, { spenti: 2, specchiati: 2 });
  for (const riga of tabelle.notifica_coach_check_20_dispositivi) {
    assert.equal(riga.attive, false);
    assert.equal(riga.endpoint, null);
  }
}

// --- Stato specchio visibile e riparabile ---
{
  const tabelle = { notifica_coach_check_20_dispositivi: [] };
  const admin = creaAdminFinto(tabelle);
  const principale = {
    attive: true, endpoint: sub('principale').endpoint, p256dh, auth,
  };
  // Specchio assente, principale attiva: riparato dallo stato.
  let stato = await statoSpecchioCoachCheck20(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', rigaPrincipale: principale,
  });
  assert.equal(stato.sincronizzato, true);
  assert.equal(stato.riparato, true);
  assert.equal(tabelle.notifica_coach_check_20_dispositivi[0].endpoint, principale.endpoint);

  // Già sincronizzato: nessuna riparazione.
  stato = await statoSpecchioCoachCheck20(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', rigaPrincipale: principale,
  });
  assert.equal(stato.sincronizzato, true);
  assert.equal(stato.riparato, false);

  // Principale attiva senza endpoint: specchio non deve tenere
  // il vecchio endpoint consegnabile.
  stato = await statoSpecchioCoachCheck20(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone',
    rigaPrincipale: { attive: true, endpoint: null, p256dh: null, auth: null },
  });
  assert.equal(stato.sincronizzato, true);
  assert.equal(stato.endpointPresente, false);
  assert.equal(tabelle.notifica_coach_check_20_dispositivi[0].endpoint, null);
  assert.equal(tabelle.notifica_coach_check_20_dispositivi[0].attive, true);

  // Riga principale assente: specchio intatto (sopravvive a
  // logout/cambio account), stato visibile ma non riparato.
  await specchiaDispositivoCoachCheck20Dettaglio(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', attive: true, subscription: sub('sopravvive'),
  });
  stato = await statoSpecchioCoachCheck20(admin, {
    coachId: 'coach-1', dispositivoId: 'iphone', rigaPrincipale: null,
  });
  assert.equal(stato.motivo, 'riga-principale-assente');
  assert.equal(stato.riparato, false);
  assert.equal(tabelle.notifica_coach_check_20_dispositivi[0].endpoint, sub('sopravvive').endpoint);

  // Lettura specchio fallita: riparabile, motivo distinto.
  const adminRotto = creaAdminFinto(tabelle, { fallisciTabella: 'notifica_coach_check_20_dispositivi' });
  stato = await statoSpecchioCoachCheck20(adminRotto, {
    coachId: 'coach-1', dispositivoId: 'iphone', rigaPrincipale: principale,
  });
  assert.equal(stato.sincronizzato, false);
  assert.equal(stato.riparabile, true);
  assert.equal(stato.motivo, 'lettura-specchio-fallita');
}

// --- Wrapper coach20 separato: solo sua tabella, TTL 1200 ---
{
  const tabelle = {
    notifica_coach_check_20_dispositivi: [{
      coach_id: 'coach-1', dispositivo_id: 'iphone', attive: true,
      endpoint: sub('check20').endpoint, p256dh, auth,
    }],
    notifiche_dispositivi: [{
      cliente_id: 'coach-1', dispositivo_id: 'iphone', attive: true,
      endpoint: sub('condivisa').endpoint, p256dh, auth,
    }],
  };
  const invii = [];
  const esito = await inviaPushCoachCheck20(
    creaAdminFinto(tabelle), 'coach-1',
    { titolo: 'Titolo esatto', corpo: 'x' },
    async (subscription, payload, opzioni) => invii.push({ subscription, payload: JSON.parse(payload), opzioni }),
  );
  assert.equal(esito.inviate, 1);
  assert.equal(invii[0].subscription.endpoint, sub('check20').endpoint);
  assert.equal(invii[0].payload.titoloEsatto, true);
  assert.equal(invii[0].opzioni.TTL, 1200);
}

// --- Subscription client sicura ---
const { attivaSubscriptionSicura } = await import('../lib/notifiche-subscription-client.js');
function fakePushManager({ esistente = null, subscribeImpl = null } = {}) {
  const stato = { corrente: esistente, subscribeChiamate: [], unsubscribeChiamate: [] };
  const creaSub = (endpoint, chiave) => ({
    endpoint,
    options: { applicationServerKey: chiave.buffer },
    toJSON: () => ({ endpoint, keys: { p256dh, auth } }),
    unsubscribe: async () => {
      stato.unsubscribeChiamate.push(endpoint);
      if (stato.corrente?.endpoint === endpoint) stato.corrente = null;
      return true;
    },
  });
  if (esistente) stato.corrente = creaSub(esistente.endpoint, esistente.chiave);
  return {
    stato,
    pushManager: {
      getSubscription: async () => stato.corrente,
      subscribe: async ({ applicationServerKey }) => {
        stato.subscribeChiamate.push(applicationServerKey);
        if (subscribeImpl) return subscribeImpl(stato, creaSub, applicationServerKey);
        const nuova = creaSub(`https://web.push.apple.com/nuova-${stato.subscribeChiamate.length}`, applicationServerKey);
        stato.corrente = nuova;
        return nuova;
      },
    },
  };
}
{
  const chiaveServer = new Uint8Array([4, 1, 2, 3]);
  // Stessa chiave: riuso, nessuna cancellazione, anche se il
  // salvataggio server fallisce la subscription resta viva.
  const fake = fakePushManager({ esistente: { endpoint: 'https://web.push.apple.com/vecchia', chiave: chiaveServer } });
  await assert.rejects(attivaSubscriptionSicura({
    registrazione: fake, chiavePubblicaByte: chiaveServer,
    salva: async () => { throw new Error('server giù'); },
  }), /server giù/);
  assert.deepEqual(fake.stato.unsubscribeChiamate, []);
  assert.equal(fake.stato.corrente.endpoint, 'https://web.push.apple.com/vecchia');

  // Chiave diversa + salvataggio fallito: rollback alla vecchia
  // chiave con risalvataggio, nuova non confermata disiscritta.
  const chiaveVecchia = new Uint8Array([4, 9, 9, 9]);
  const fake2 = fakePushManager({ esistente: { endpoint: 'https://web.push.apple.com/vecchia2', chiave: chiaveVecchia } });
  const salvataggi = [];
  await assert.rejects(attivaSubscriptionSicura({
    registrazione: fake2, chiavePubblicaByte: chiaveServer,
    salva: async (s) => {
      salvataggi.push(s.endpoint);
      if (salvataggi.length === 1) throw new Error('non confermata');
    },
  }), /non confermata/);
  assert.equal(fake2.stato.subscribeChiamate.length, 2);
  assert.deepEqual([...fake2.stato.subscribeChiamate[1]], [...chiaveVecchia]);
  assert.equal(salvataggi.length, 2);
  assert.ok(fake2.stato.corrente, 'rollback lascia una subscription viva');

  // Nessuna esistente + salvataggio fallito: rollback a vuoto.
  const fake3 = fakePushManager();
  await assert.rejects(attivaSubscriptionSicura({
    registrazione: fake3, chiavePubblicaByte: chiaveServer,
    salva: async () => { throw new Error('no'); },
  }), /no/);
  assert.equal(fake3.stato.corrente, null);
}

// --- SW helper unico + numerino centralizzato ---
{
  const chiamate = [];
  const registrazioneFinta = {
    pushManager: {},
    update: async () => { chiamate.push('update'); },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      serviceWorker: {
        getRegistration: async () => registrazioneFinta,
        register: async () => { chiamate.push('register'); return registrazioneFinta; },
        ready: Promise.resolve(registrazioneFinta),
      },
      setAppBadge: async (n) => { chiamate.push(`badge:${n}`); },
      clearAppBadge: async () => { chiamate.push('badge:clear'); },
    },
  });
  const { registrazioneServiceWorker, creaAggiornatoreServiceWorker } =
    await import('../lib/notifiche-service-worker.js');
  assert.equal(await registrazioneServiceWorker({ richiediPush: true }), registrazioneFinta);
  assert.deepEqual(chiamate, ['update']);
  const aggiorna = creaAggiornatoreServiceWorker(60000);
  aggiorna(registrazioneFinta); aggiorna(registrazioneFinta);
  assert.deepEqual(chiamate, ['update', 'update'], 'tetto aggiornamento SW');

  const { impostaNumerino, azzeraNumerino } = await import('../lib/numerino-client.js');
  impostaNumerino(3); azzeraNumerino(); impostaNumerino(0);
  assert.deepEqual(chiamate.slice(2), ['badge:3', 'badge:clear', 'badge:clear']);
}

// --- Struttura: handler condiviso, endpoint/ruoli separati,
// campanella senza cancellazioni dirette né badge diretto ---
{
  const handler = leggi('lib/notifiche-campanella-handler.js');
  const cliente = leggi('app/api/cliente/notifiche/route.js');
  const coach = leggi('app/api/coach/notifiche/route.js');
  const campanella = leggi('components/CampanellaNotifiche.js');
  const offline = leggi('components/Offline.js');

  assert.match(handler, /ruoli: \[ruolo\], stati: \['approved'\]/);
  assert.match(handler, /onConflict: 'cliente_id,dispositivo_id'/);
  assert.match(handler, /altri\.slice\(9\)/);
  // Scelta senza subscription: endpoint sempre cancellato.
  assert.match(handler, /attive: body\.attive,\s*\n\s*endpoint: null,/);
  assert.match(cliente, /ruolo: 'cliente'/);
  assert.match(cliente, /richiestaIniziale: true/);
  assert.equal(cliente.includes('coachCheck20'), false);
  assert.match(coach, /ruolo: 'coach'/);
  assert.equal(coach.includes('richiesta-iniziale'), false);
  assert.match(coach, /coachCheck20:/);
  assert.match(coach, /coachCheck20Cap:/);
  assert.match(coach, /statoSpecchioCoachCheck20/);

  assert.match(campanella, /attivaSubscriptionSicura/);
  assert.match(campanella, /specchioDaRiprovare/);
  assert.equal(campanella.includes('azzeraNumerino'), false); // punto 17: campanella non azzera il numerino
  assert.equal(campanella.includes('clearAppBadge'), false);
  assert.equal(campanella.includes('serviceWorker.register'), false);
  assert.equal(offline.includes('serviceWorker.register'), false);
  assert.match(offline, /registrazioneServiceWorker/);
  assert.match(campanella, /registrazioneServiceWorker/);
  // Comportamento visibile campanella invariato.
  assert.match(campanella, /opacity: attive \? \(inCorso \? 0\.6 : 1\) : 0\.35/);
  assert.match(campanella, /background: GRADIENTE_BORDEAUX, color: '#d3d3d3', border: '1px solid #d3d3d3'/);
}

console.log('test-notifiche-audit-c: ok');
