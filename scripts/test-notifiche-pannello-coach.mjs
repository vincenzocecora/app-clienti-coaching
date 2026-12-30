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

// Badge nuovi (cliente e macro feedback): pillola bordeaux
// unica Punto 24, niente vecchie pillole grigie inline.
assert.equal(
  (coach.match(/<BadgeConteggio numero=/g) || []).length,
  2,
  'badge nuovi conteggio unico Punto 24',
);
assert.ok(!coach.includes("background: '#F2F2F2', color: '#000', borderRadius: 999"), 'vecchie pillole grigie eliminate Punto 24');

// Anteprime sotto il nome grigio chiaro/nero, evidenziazione bordeaux.
assert.ok(coach.includes('<BollaChat key={n.id} proprio={false} testo={n.testo} data={n.data} />'), 'anteprime bolla altro unica Punto 6');
assert.ok(!coach.includes("background: '#6b0f0f'"), 'anteprime non più bordeaux');

// Chat pannello coach: fondo contenitore #F2F2F2, messaggi cliente
// #D8D8D8 di sistema ben distinti, data cliente #555; messaggi coach
// bordeaux con evidenziazioni bianche grassetto e data/annulla #D8D8D8.
// Nessun colore fuori sistema nella chat.
assert.ok(coach.includes("background: '#F2F2F2', border: '1px solid #D8D8D8', borderRadius: 10, padding: 8"), 'fondo chat grigio tenue sistema');
assert.ok(coach.includes("proprio={msg.lato === 'coach'}"), 'chat coach speculare componente unico Punto 6');
assert.ok(!coach.includes('#ffd9d9') && !coach.includes('rgba(255,255,255,.7)'), 'niente colori fuori sistema in chat coach');

// Pesata non letta grigio chiaro/nero.
assert.ok(coach.includes("background: k.letto ? 'transparent' : '#F2F2F2', color: '#000'"));
assert.ok(!coach.includes('#fff8e1'), 'pesata non più giallina');

// Riga pesata assottigliata, carattere piccolo, X bordeaux senza
// riquadro a destra; conferma eliminazione sul posto.
assert.ok(coach.includes("padding: '2px 4px', borderRadius: 6, fontSize: 12, lineHeight: 1.2"), 'riga pesata sottile carattere piccolo');
assert.ok(coach.includes('aria-label="Elimina pesata"'), 'X elimina pesata');
assert.ok(coach.includes('<TastoX aria-label="Elimina pesata"'), 'X pesata componente unico riga 15 bordeaux senza riquadro (Punto 20)');
assert.ok(!coach.includes('onClick={() => setConfermaEliminaPesata(k.id)}>Elimina</button>'), 'niente tasto Elimina pesata');
assert.ok(coach.includes('<ConfermaEliminaRiga onElimina={() => eliminaPesata(k.id)}'), 'pesata: Elimina/Annulla riga unica');
assert.ok(!coach.includes('>Conferma elimina</button>'), 'niente Conferma elimina in pesi/macro feedback');

// Apertura: chat/note lette; chiusura: tutto il resto, pesi inclusi.
// Persistenza dispositivo + server, macro visti su localStorage.
assert.ok(coach.includes('(aprendo ? (chk.note && chk.peso == null) : true)'), 'apertura non segna letto peso+nota, chiusura sì');
assert.ok(coach.includes("await supabase.from('checks').update({ letto: true }).in('id', idsCheck).eq('letto', false)"));
assert.ok(coach.includes("await supabase.from('messaggi').update({ letto: true }).in('id', idsMsg).eq('letto', false)"));
// Solo ID visti al click: eventi arrivati dopo non vengono marcati letti.
assert.ok(!coach.includes("from('messaggi').update({ letto: true }).eq('cliente_id'"));
assert.ok(!coach.includes("from('checks').update({ letto: true }).eq('cliente_id'"));
assert.ok(coach.includes('salvaLettiDispositivo({ messaggi: idsMsg, checks: idsCheck })'));
assert.ok(coach.includes("aggiorna('macro-feedback-visti', setMacroVisti)"));
assert.ok(coach.includes("aggiorna('macro-anteprima-visti', setMacroAnteprimaVisti)"));
assert.ok(coach.includes("window.localStorage.setItem('novita-clienti-viste'"));
assert.ok(coach.includes('if (!aprendo) segnaVisti();'), 'chiusura aggiorna i visti macro/novità');

// Macro visti per ID (non conteggio) e anteprima cronologica.
assert.ok(coach.includes('const segnaMacroVisti ='));
assert.ok(!coach.includes('[cliente.id]: idsMacro'), 'registro visti macro monotono, mai sostituito');
assert.ok(coach.includes('macroAnteprimaNuovi.map'));
assert.ok(!coach.includes('mieiMacro.slice(-nuoviMacroAnteprima)'));
// Carica sovrapposte: solo la più recente aggiorna stato/avvisi.
assert.ok(coach.includes('sequenzaCaricaRef'));
assert.ok(coach.includes('if (sequenza !== sequenzaCaricaRef.current) return;'));

console.log('test-notifiche-pannello-coach: ok');
