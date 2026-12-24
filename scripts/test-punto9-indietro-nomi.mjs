// Punto 9 (audit 2026-12-23, approvato da Vincenzo): indietro,
// il nome dice la destinazione. INFO/Registrati/Registrazione
// ricevuta «‹ Torna ad Accedi»; INFO «‹ Torna ad Home/Accedi»
// (si apre da HOME e da login, destinazione invariata);
// Privacy «‹ Torna a Registrati»; MENÙ «← TORNA AD HOME»
// invariato (HOME vera); sezioni/Alimentazione/peso/overlay
// «‹ Indietro» invariati; editor e Cestino semplice «<» con
// angolo aperto (2026-12-24) stessa grafica; slide INFO simbolo
// ‹ con parola
// «Indietro». Una sola definizione in TastoIndietro:
// destinazioni, rotella (data-indietro) e salvataggio prima
// di uscire invariati, vecchi testi eliminati.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const tasto = leggi('components/TastoIndietro.js');

// Varianti uniche con nomi/destinazioni dichiarati.
for (const v of ["variante === 'shell'", "variante === 'slide'", "variante === 'menu'", "variante === 'editor'"]) {
  assert.ok(tasto.includes(v), `variante ${v}`);
}
assert.ok(tasto.includes('className="torna-shell"'), 'shell: unico Torna bianco sottolineato');
assert.ok(tasto.includes('← TORNA AD HOME'), 'MENÙ: HOME vera invariata');
assert.ok(tasto.includes('aria-label="Torna al pannello"') && tasto.includes('viewBox="0 0 20 30"') && tasto.includes('d="M16 2 L4 15 L16 28"'), 'editor/Cestino: < angolo aperto');
assert.ok(!tasto.includes('&lt;</button>'), 'vecchio < testuale eliminato');
assert.ok(!tasto.includes('← Torna al pannello'), 'vecchia scritta eliminata');
assert.ok(tasto.includes('btn secondario btn-invertito-coach'), 'editor e Cestino stessa grafica');
assert.ok(tasto.includes('‹ Indietro'), 'barra: un livello indietro, testo unico');
assert.ok(tasto.includes('Indietro\n      </Link>') && tasto.includes('viewBox="0 0 16 22"'), 'slide INFO: simbolo approvato + parola Indietro');
assert.equal((tasto.match(/data-indietro="1"/g) || []).length, 6, 'rotella indietro su ogni variante (5 varianti + commento)');

// Le 12 occorrenze reali passano dal componente unico.
const attese = [
  ['app/info/page.js', '<TastoIndietro variante="shell" href="/login" testo="‹ Torna ad Home/Accedi" />'],
  ['app/privacy/page.js', '<TastoIndietro variante="shell" href="/registrati" testo="‹ Torna a Registrati" />'],
  ['components/VisualizzatorePdf.js', '<TastoIndietro variante="slide" href="/info" />'],
  ['app/cliente/scheda/[id]/page.js', '<TastoIndietro variante="barra" onClick={() => apriSezione(null)} />'],
  ['app/cliente/scheda/[id]/page.js', '<TastoIndietro variante="menu" onClick={tornaHome} />'],
  ['app/cliente/page.js', "<TastoIndietro variante=\"barra\" onClick={() => apriVista('menu')} />"],
  ['components/AlimentazioneUnica.js', '<TastoIndietro variante="barra" onClick={onChiudi} />'],
  ['components/AlimentazioneUnica.js', '<TastoIndietro variante="barra" onClick={chiudi} />'],
  ['components/alimentazione-ui.js', '<TastoIndietro variante="barra" onClick={onIndietro} />'],
];
for (const [file, uso] of attese) assert.ok(leggi(file).includes(uso), `${file}: ${uso}`);
assert.equal((leggi('app/registrati/page.js').match(/<TastoIndietro variante="shell" href="\/login" testo="‹ Torna ad Accedi" \/>/g) || []).length, 2, 'Registrati e Registrazione ricevuta: Torna ad Accedi');
assert.equal((leggi('app/coach/scheda/[id]/page.js').match(/<TastoIndietro variante="editor" onClick=\{tornaAlPannello\} \/>/g) || []).length, 2, 'editor e Cestino: stessa occorrenza unica');

// Vecchi testi e vecchie definizioni eliminati ovunque.
function* fileJs(dir) {
  for (const e of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    if (e.isDirectory()) yield* fileJs(`${dir}${e.name}/`);
    else if (e.name.endsWith('.js')) yield `${dir}${e.name}`;
  }
}
for (const dir of ['app/', 'components/']) {
  for (const file of fileJs(dir)) {
    if (file === 'components/TastoIndietro.js' || file === 'components/TransizionePagina.js') continue; // rotella: selettore legittimo
    const testo = leggi(file);
    assert.ok((file === 'app/info/page.js' ? testo.includes('‹ Torna ad Home/Accedi') && !testo.includes('‹ Torna ad Accedi') : !testo.includes('Torna ad Home')) && !testo.includes('>Torna indietro<'), `${file}: vecchi nomi eliminati`);
    assert.ok(!testo.includes('data-indietro'), `${file}: data-indietro solo nel componente unico`);
  }
}
console.log('test-punto9-indietro-nomi: ok');
