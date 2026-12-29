// Invio chat coach da PC: click su Invia non deve mai essere
// silenzioso. Feedback sul bottone, errore nella chat, form submit,
// e coda sessione che si libera se getSession resta appesa.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creaGestioneSessioneApi } from '../lib/sessione-api-core.js';

const radice = new URL('../', import.meta.url);
const pannello = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
const chatUnica = readFileSync(new URL('components/ChatUnica.js', radice), 'utf8');
assert.match(pannello, /<CampoInvioChat[\s\S]*?onInvia=\{\(\) => inviaChat\(cliente\.id\)\} invioInCorso=\{!!chatInInvio\[cliente\.id\]\}/);
assert.match(chatUnica, /onSubmit=\{\(e\) => \{ e\.preventDefault\(\); onInvia\(\); \}\}/);
assert.match(chatUnica, /type="submit"[\s\S]*?disabled=\{invioInCorso \|\| troppoLungo\}/);
assert.match(chatUnica, /testoTastoInAzione\(invioInCorso, 'Invio…', 'Invia'\)/);
assert.match(pannello, /mostraErrore\(dati\.errore, \{ esito: 'Invio non riuscito', ruolo: 'coach' \}\)/);
assert.match(chatUnica, /e\.key === 'Enter' && !e\.shiftKey/);
// Bozza pulita solo se invariata durante l'invio.
assert.match(pannello, /correnti\[clienteId\] === bozza/);
// Errore chat nella pila fissa sotto la barra, non in pagina.
assert.equal(pannello.includes("setMessaggio(`Errore: ${dati.errore"), false);
// X elimina messaggio sempre a destra della data, anche bolla cliente.
assert.match(pannello, /aria-label="Elimina messaggio"[^>]*order: 2/);
assert.match(chatUnica, /fontSize: 10, color: proprio \? '#D8D8D8' : '#555', order: 1/); // meta chat unica: grigi di sistema
assert.equal(pannello.includes("order: msg.lato === 'coach'"), false);

// getSession appesa (lock altra scheda): timeout, errore visibile,
// coda liberata per la riprova successiva.
let appesa = true;
const sessione = {
  access_token: 'token-ok',
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  user: { id: 'coach-1' },
};
const gestione = creaGestioneSessioneApi({
  auth: {
    getSession: () => (appesa
      ? new Promise(() => {})
      : Promise.resolve({ data: { session: sessione } })),
    refreshSession: async () => ({ data: { session: sessione }, error: null }),
  },
  fetchImpl: async () => new Response(JSON.stringify({ ok: true }), { status: 200 }),
  attesa: async () => {},
  timeoutAuthMs: 30,
});
await assert.rejects(
  gestione.fetchAutenticata('/api/coach/messaggio', { method: 'POST' }, { riprovaServer: true }),
  /Sessione non risponde/,
);
appesa = false;
const risposta = await gestione.fetchAutenticata(
  '/api/coach/messaggio', { method: 'POST' }, { riprovaServer: true },
);
assert.equal(risposta.status, 200);

console.log('test-invio-chat-coach: ok');
