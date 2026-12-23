// Test notifiche pannello coach: sfondo grigio ruolo #F2F2F2 e testo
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
  (coach.match(/background: '#F2F2F2', color: '#000', borderRadius: 8/g) || []).length,
  3,
  'tre notifiche in alto grigio chiaro/nero',
);
assert.ok(!coach.includes("background: 'var(--bordeaux)', color: '#fff'"), 'niente notifiche bordeaux');

// Badge nuovi (cliente e macro feedback) grigio chiaro/nero.
assert.equal(
  (coach.match(/background: '#F2F2F2', color: '#000', borderRadius: 999/g) || []).length,
  2,
  'badge nuovi pill grigio ruolo/nero audit B3/B5',
);

// Anteprime sotto il nome grigio chiaro/nero, evidenziazione bordeaux.
assert.ok(coach.includes("background: '#F2F2F2', border: '1px solid #D8D8D8', color: '#000'"));
assert.ok(coach.includes('<TestoMessaggioChat testo={n.testo} coloreEvidenziazione="#4d0000" />'));
assert.ok(!coach.includes("background: '#6b0f0f'"), 'anteprime non più bordeaux');

// Chat pannello coach: fondo contenitore #F2F2F2, messaggi cliente
// #D8D8D8 di sistema ben distinti, data cliente #555; messaggi coach
// bordeaux con evidenziazioni bianche grassetto e data/annulla #D8D8D8.
// Nessun colore fuori sistema nella chat.
assert.ok(coach.includes("background: '#F2F2F2', border: '1px solid #D8D8D8', borderRadius: 10, padding: 8"), 'fondo chat grigio tenue sistema');
assert.ok(coach.includes("background: msg.lato === 'coach' ? GRADIENTE_BORDEAUX : '#D8D8D8'"), 'messaggi cliente grigio sistema distinto dal fondo');
assert.ok(coach.includes("coloreEvidenziazione={msg.lato === 'coach' ? '#fff' : '#4d0000'}"), 'evidenziazioni coach bianche sistema');
assert.ok(coach.includes("color: msg.lato === 'coach' ? '#D8D8D8' : '#555'"), 'data/annulla chat grigi sistema');
assert.ok(!coach.includes('#ffd9d9') && !coach.includes('rgba(255,255,255,.7)'), 'niente colori fuori sistema in chat coach');

// Pesata non letta grigio chiaro/nero.
assert.ok(coach.includes("background: k.letto ? 'transparent' : '#F2F2F2', color: '#000'"));
assert.ok(!coach.includes('#fff8e1'), 'pesata non più giallina');

// Riga pesata assottigliata, carattere piccolo, X bordeaux senza
// riquadro a destra; conferma eliminazione sul posto.
assert.ok(coach.includes("padding: '2px 4px', borderRadius: 6, fontSize: 12, lineHeight: 1.2"), 'riga pesata sottile carattere piccolo');
assert.ok(coach.includes('aria-label="Elimina pesata"'), 'X elimina pesata');
assert.ok(coach.includes("background: 'none', border: 'none', padding: '0 2px', cursor: 'pointer', fontSize: 15"), 'X senza riquadro');
assert.ok(!coach.includes('onClick={() => setConfermaEliminaPesata(k.id)}>Elimina</button>'), 'niente tasto Elimina pesata');
assert.ok(coach.includes('onClick={() => eliminaPesata(k.id)}'), 'conferma elimina sul posto');
assert.ok(coach.includes('>Conferma elimina</button>'), 'conferma sul posto invariata');

// Apertura: chat/note lette; chiusura: tutto il resto, pesi inclusi.
// Persistenza dispositivo + server, macro visti su localStorage.
assert.ok(coach.includes('(aprendo ? (chk.note && chk.peso == null) : true)'), 'apertura non segna letto peso+nota, chiusura sì');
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

// Macro visti per ID (non conteggio) e anteprima cronologica.
assert.ok(coach.includes('const macroNonVisti ='));
assert.ok(coach.includes('[cliente.id]: idsMacro'));
assert.ok(coach.includes('macroAnteprimaNuovi.map'));
assert.ok(!coach.includes('mieiMacro.slice(-nuoviMacroAnteprima)'));
// Carica sovrapposte: solo la più recente aggiorna stato/avvisi.
assert.ok(coach.includes('sequenzaCaricaRef'));
assert.ok(coach.includes('if (sequenza !== sequenzaCaricaRef.current) return;'));

console.log('test-notifiche-pannello-coach: ok');
