// Invio chat coach da PC: click su Invia non deve mai essere
// silenzioso. Feedback sul bottone, errore nella chat, form submit,
// e coda sessione che si libera se getSession resta appesa.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { creaGestioneSessioneApi } from '../lib/sessione-api-core.js';

const radice = new URL('../', import.meta.url);
const pannello = readFileSync(new URL('app/coach/page.js', radice), 'utf8');
assert.match(pannello, /<form onSubmit=\{\(e\) => \{ e\.preventDefault\(\); inviaChat\(cliente\.id\); \}\}/);
assert.match(pannello, /type="submit"[^>]*disabled=\{!!chatInInvio\[cliente\.id\] \|\| messaggioChatTroppoLungo\(chatDraft\[cliente\.id\] \|\| ''\)\}/);
assert.match(pannello, /chatInInvio\[cliente\.id\] \? 'Invio…' : 'Invia'/);
assert.match(pannello, /role="alert"[^>]*>\{chatErrore\[cliente\.id\]\}/);
assert.match(pannello, /e\.key === 'Enter' && !e\.shiftKey/);
// Bozza pulita solo se invariata durante l'invio.
assert.match(pannello, /correnti\[clienteId\] === bozza/);
// Nessun errore chat solo in cima al pannello.
assert.equal(pannello.includes("setMessaggio(`Errore: ${dati.errore"), false);
// X elimina messaggio sempre a destra della data, anche bolla cliente.
assert.match(pannello, /aria-label="Elimina messaggio"[^>]*order: 2/);
assert.match(pannello, /fontSize: 9, color: msg\.lato === 'coach' \? 'rgba\(255,255,255,\.7\)' : '#888', order: 1/); // meta audit B3/B6: grigio ruolo, niente opacity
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
