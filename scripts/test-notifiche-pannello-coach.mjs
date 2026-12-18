// Test notifiche pannello coach: sfondo grigio chiaro #e6e6e6 e testo
// nero (in alto, anteprime sotto il nome, badge nuovi, pesata), peso
// senza conferma "Segna letto", sparizione persistente dopo apertura
// e chiusura della tendina cliente (dispositivo + server + macro).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const coach = readFileSync(new URL('app/coach/page.js', radice), 'utf8');

// Nessuna conferma peso.
assert.ok(!coach.includes('aria-label="Segna letto"'), 'niente pulsante Segna letto');
assert.ok(!coach.includes('const segnaLetto'), 'niente funzione segnaLetto');

// Notifiche in alto chat/peso/feedback: grigio chiaro, testo nero.
assert.equal(
  (coach.match(/background: '#e6e6e6', color: '#000', borderRadius: 8/g) || []).length,
  3,
  'tre notifiche in alto grigio chiaro/nero',
);
assert.ok(!coach.includes("background: 'var(--bordeaux)', color: '#fff'"), 'niente notifiche bordeaux');

// Badge nuovi (cliente e macro feedback) grigio chiaro/nero.
assert.equal(
  (coach.match(/background: '#e6e6e6', color: '#000', borderRadius: 10/g) || []).length,
  2,
  'badge nuovi grigio chiaro/nero',
);

// Anteprime sotto il nome grigio chiaro/nero, evidenziazione bordeaux.
assert.ok(coach.includes("background: '#e6e6e6', border: '1px solid #b4b4b4', color: '#000'"));
assert.ok(coach.includes('<TestoMessaggioChat testo={n.testo} coloreEvidenziazione="#4d0000" />'));
assert.ok(!coach.includes("background: '#6b0f0f'"), 'anteprime non più bordeaux');

// Pesata non letta grigio chiaro/nero.
assert.ok(coach.includes("background: k.letto ? 'transparent' : '#e6e6e6', color: '#000'"));
assert.ok(!coach.includes('#fff8e1'), 'pesata non più giallina');

// Apertura: chat/note lette; chiusura: tutto il resto, pesi inclusi.
// Persistenza dispositivo + server, macro visti su localStorage.
assert.ok(coach.includes('(aprendo ? chk.note : true)'), 'chiusura segna letti anche i pesi');
assert.ok(coach.includes("await supabase.from('checks').update({ letto: true }).in('id', idsCheck).eq('letto', false)"));
assert.ok(coach.includes("await supabase.from('messaggi').update({ letto: true }).in('id', idsMsg).eq('letto', false)"));
// Solo ID visti al click: eventi arrivati dopo non vengono marcati letti.
assert.ok(!coach.includes("from('messaggi').update({ letto: true }).eq('cliente_id'"));
assert.ok(!coach.includes("from('checks').update({ letto: true }).eq('cliente_id'"));
assert.ok(coach.includes('salvaLettiDispositivo({ messaggi: idsMsg, checks: idsCheck })'));
assert.ok(coach.includes("window.localStorage.setItem('macro-feedback-visti'"));
assert.ok(coach.includes("window.localStorage.setItem('macro-anteprima-visti'"));
assert.ok(coach.includes("window.localStorage.setItem('novita-clienti-viste'"));
assert.ok(coach.includes('if (!aprendo) segnaVisti();'), 'chiusura aggiorna i visti macro/novità');

console.log('test-notifiche-pannello-coach: ok');
