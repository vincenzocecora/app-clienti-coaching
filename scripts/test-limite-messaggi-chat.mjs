// Limite chat Vincenzo: 1500 caratteri cliente/coach, contatore,
// blocco invio oltre limite e validazione server/database.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  LIMITE_CARATTERI_MESSAGGIO_CHAT,
  contaCaratteriMessaggioChat,
  messaggioChatTroppoLungo,
  messaggioChatValido,
} from '../lib/limite-messaggio-chat.js';

assert.equal(LIMITE_CARATTERI_MESSAGGIO_CHAT, 1500);
assert.equal(contaCaratteriMessaggioChat('a'.repeat(1500)), 1500);
assert.equal(messaggioChatValido('a'.repeat(1500)), true);
assert.equal(messaggioChatValido('a'.repeat(1501)), false);
assert.equal(messaggioChatTroppoLungo(` ${'a'.repeat(1499)} `), true, 'anche gli spazi contano');
assert.equal(contaCaratteriMessaggioChat('💪🏻'), 2, 'emoji e modificatore: caratteri Unicode');
assert.equal(messaggioChatValido('   '), false);

const cliente = readFileSync(new URL('../app/cliente/page.js', import.meta.url), 'utf8');
const coach = readFileSync(new URL('../app/coach/page.js', import.meta.url), 'utf8');
const apiCoach = readFileSync(new URL('../app/api/coach/messaggio/route.js', import.meta.url), 'utf8');
const offline = readFileSync(new URL('../lib/offline.js', import.meta.url), 'utf8');
const schema = readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8');
const migrazione = readFileSync(new URL('../supabase/migrations-storiche/20261221_limite_messaggi_chat.sql', import.meta.url), 'utf8');

const chatUnica = readFileSync(new URL('../components/ChatUnica.js', import.meta.url), 'utf8');
for (const [nome, sorgente] of [['cliente', cliente], ['coach', coach]]) {
  assert.match(sorgente, /CampoInvioChat/, `${nome}: campo chat unico`);
  assert.match(sorgente, /messaggioChatTroppoLungo/, `${nome}: blocco oltre limite`);
}
assert.match(chatUnica, /ContatoreMessaggioChat/, 'contatore nel componente unico');
assert.match(chatUnica, /disabled=\{invioInCorso \|\| troppoLungo\}/, 'invio disabilitato oltre limite');
assert.match(apiCoach, /messaggioChatValido\(testo\)/, 'API coach valida 1500');
assert.doesNotMatch(apiCoach, /testo\.length > 4000/, 'vecchio limite API rimosso');
assert.match(offline, /messaggioChatValido\(voce\.testo\)/, 'coda offline valida');
assert.match(schema, /messaggi_testo_max_1500[\s\S]*char_length\(testo\) <= 1500/, 'schema database');
assert.match(migrazione, /add constraint messaggi_testo_max_1500[\s\S]*char_length\(testo\) <= 1500\) not valid/, 'migrazione database');
console.log('test-limite-messaggi-chat: ok');
