// Test race auth/token campanella e rotte API autenticate.
// Nessuna rete reale: auth e fetch sono simulate.
import assert from 'node:assert/strict';
import { creaGestioneSessioneApi } from '../lib/sessione-api-core.js';

const attesa = async () => {};
const sessione = (token, userId = 'cliente-1', scadenzaSecondi = 3600) => ({
  access_token: token,
  refresh_token: `refresh-${token}`,
  expires_at: Math.floor(Date.now() / 1000) + scadenzaSecondi,
  user: { id: userId },
});
const risposta = (status) => new Response(JSON.stringify({ ok: status < 300 }), {
  status,
  headers: { 'Content-Type': 'application/json' },
});

// 1) Attivazione: primo invio 401 con token vecchio, un altro
// contesto ha già ruotato la sessione salvata -> riusa il token
// nuovo senza forzare un secondo refresh e senza refresh pagina.
{
  let salvata = sessione('vecchio');
  let refresh = 0;
  const tokenVisti = [];
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: salvata } }),
      refreshSession: async () => { refresh += 1; return { data: { session: sessione('refresh') }, error: null }; },
    },
    fetchImpl: async (url, init) => {
      const token = new Headers(init.headers).get('Authorization');
      tokenVisti.push(token);
      if (token === 'Bearer vecchio') {
        salvata = sessione('ruotato-altrove');
        return risposta(401);
      }
      return risposta(200);
    },
    attesa,
  });
  const esito = await gestione.fetchAutenticata('/api/cliente/notifiche', { method: 'POST' }, {
    userId: 'cliente-1', riprovaServer: true,
  });
  assert.equal(esito.status, 200);
  assert.deepEqual(tokenVisti, ['Bearer vecchio', 'Bearer ruotato-altrove']);
  assert.equal(refresh, 0);
}

// 2) Token davvero scaduto: refresh single-flight anche con più
// chiamanti concorrenti (campanella + AuthKeeper).
{
  let salvata = sessione('scaduto', 'cliente-1', -10);
  let refresh = 0;
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: salvata } }),
      refreshSession: async () => {
        refresh += 1;
        await new Promise((risolvi) => setTimeout(risolvi, 10));
        salvata = sessione('nuovo');
        return { data: { session: salvata }, error: null };
      },
    },
    fetchImpl: async () => risposta(200),
    attesa,
  });
  const [a, b, c] = await Promise.all([
    gestione.sessioneApi({ userId: 'cliente-1' }),
    gestione.sessioneApi({ userId: 'cliente-1' }),
    gestione.sessioneApi({ margineSecondi: 300, soloSePresente: true }),
  ]);
  assert.equal(refresh, 1);
  assert.equal(a.access_token, 'nuovo');
  assert.equal(b.access_token, 'nuovo');
  assert.equal(c.access_token, 'nuovo');
}

// 3) Refresh rifiutato perché un altro contesto aveva già ruotato
// il refresh token: la sessione salvata nuova vince, niente
// "Accesso non autenticato".
{
  let salvata = sessione('scaduto', 'cliente-1', -10);
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: salvata } }),
      refreshSession: async () => {
        salvata = sessione('ruotato-altrove');
        return { data: { session: null }, error: new Error('refresh token already used') };
      },
    },
    fetchImpl: async () => risposta(200),
    attesa,
  });
  const esito = await gestione.sessioneApi({ userId: 'cliente-1' });
  assert.equal(esito.access_token, 'ruotato-altrove');
}

// 4) Coda unica: una seconda richiesta API e AuthKeeper aspettano
// la richiesta in volo, così nessun rinnovo avviene mentre un token
// è in uso.
{
  const ordine = [];
  let sbloccaPrima;
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: sessione('valido') } }),
      refreshSession: async () => ({ data: { session: sessione('nuovo') }, error: null }),
    },
    fetchImpl: async (url) => {
      ordine.push(`inizio:${url}`);
      if (url === '/prima') await new Promise((risolvi) => { sbloccaPrima = risolvi; });
      ordine.push(`fine:${url}`);
      return risposta(200);
    },
    attesa,
  });
  const prima = gestione.fetchAutenticata('/prima', { method: 'POST' }, { userId: 'cliente-1' });
  const seconda = gestione.fetchAutenticata('/seconda', { method: 'POST' }, { userId: 'cliente-1' });
  const keeper = gestione.sessioneApi({ soloSePresente: true }).then(() => ordine.push('keeper'));
  await new Promise((risolvi) => setTimeout(risolvi, 10));
  assert.deepEqual(ordine, ['inizio:/prima']);
  sbloccaPrima();
  await Promise.all([prima, seconda, keeper]);
  assert.deepEqual(ordine, ['inizio:/prima', 'fine:/prima', 'inizio:/seconda', 'fine:/seconda', 'keeper']);
}

// 5) Errori server transitori: riprova solo operazioni idempotenti.
{
  let chiamate = 0;
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: sessione('valido') } }),
      refreshSession: async () => ({ data: { session: sessione('nuovo') }, error: null }),
    },
    fetchImpl: async () => {
      chiamate += 1;
      return risposta(chiamate === 1 ? 503 : 200);
    },
    attesa,
  });
  const idempotente = await gestione.fetchAutenticata('/notifiche', { method: 'POST' }, {
    userId: 'cliente-1', riprovaServer: true,
  });
  assert.equal(idempotente.status, 200);
  assert.equal(chiamate, 2);

  chiamate = 0;
  const gestione2 = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: sessione('valido') } }),
      refreshSession: async () => ({ data: { session: sessione('nuovo') }, error: null }),
    },
    fetchImpl: async () => { chiamate += 1; return risposta(503); },
    attesa,
  });
  const nonIdempotente = await gestione2.fetchAutenticata('/messaggio', { method: 'POST' });
  assert.equal(nonIdempotente.status, 503);
  assert.equal(chiamate, 1);
}

// 6) Logout: l'operazione già in coda finisce, quelle nuove sono
// bloccate; dopo il rientro il percorso torna disponibile.
{
  let sblocca;
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: sessione('valido') } }),
      refreshSession: async () => ({ data: { session: sessione('nuovo') }, error: null }),
    },
    fetchImpl: async () => {
      await new Promise((risolvi) => { sblocca = risolvi; });
      return risposta(200);
    },
    attesa: (ms) => new Promise((risolvi) => setTimeout(risolvi, Math.min(ms, 20))),
  });
  const inCorso = gestione.fetchAutenticata('/notifiche', { method: 'POST' }, { userId: 'cliente-1' });
  await new Promise((risolvi) => setTimeout(risolvi, 10));
  let logoutPronto = false;
  const preparazione = gestione.preparaLogoutSessioneApi(1000).then(() => { logoutPronto = true; });
  await assert.rejects(
    gestione.fetchAutenticata('/notifiche', { method: 'POST' }, { userId: 'cliente-1' }),
    /Accesso non autenticato/,
  );
  assert.equal(logoutPronto, false);
  sblocca();
  assert.equal((await inCorso).status, 200);
  await preparazione;
  assert.equal(logoutPronto, true);
  gestione.riprendiSessioneApi();
  const dopoRientro = gestione.fetchAutenticata('/notifiche', { method: 'POST' }, { userId: 'cliente-1' });
  await new Promise((risolvi) => setTimeout(risolvi, 10));
  sblocca();
  assert.equal((await dopoRientro).status, 200);
}

// 7) Mai usare la sessione di un altro account sullo stesso telefono.
{
  const gestione = creaGestioneSessioneApi({
    auth: {
      getSession: async () => ({ data: { session: sessione('altro', 'cliente-2') } }),
      refreshSession: async () => ({ data: { session: sessione('altro', 'cliente-2') }, error: null }),
    },
    fetchImpl: async () => risposta(200),
    attesa,
  });
  await assert.rejects(
    gestione.fetchAutenticata('/notifiche', { method: 'POST' }, { userId: 'cliente-1' }),
    /altro account/,
  );
}

console.log('test-sessione-api: ok');
