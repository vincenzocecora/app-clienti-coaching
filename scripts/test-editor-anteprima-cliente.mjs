// Editor: titolo ANTEPRIMA CLIENTE con tasto Mostra/Nascondi accanto.
// Anteprima nascosta all'apertura, stampa/export invariati, resto uguale.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const pagina = readFileSync(new URL('app/coach/scheda/[id]/page.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

assert.ok(pagina.includes('const [anteprimaClienteVisibile, setAnteprimaClienteVisibile] = useState(false);'), 'anteprima nascosta all apertura');
assert.ok(pagina.includes('>ANTEPRIMA CLIENTE</h3>'), 'titolo esatto');
assert.ok(!pagina.includes('Anteprima come la vede il cliente'), 'vecchio titolo eliminato');
assert.ok(
  pagina.includes("aria-expanded={anteprimaClienteVisibile} aria-controls=\"anteprima-cliente-editor\" onClick={() => setAnteprimaClienteVisibile((v) => !v)}>{anteprimaClienteVisibile ? 'Nascondi' : 'Mostra'}</button>"),
  'tasto Mostra/Nascondi accanto al titolo',
);
assert.ok(
  pagina.includes("id=\"anteprima-cliente-editor\" className={anteprimaClienteVisibile ? undefined : 'anteprima-cliente-nascosta'}"),
  'contenuto mostrato/nascosto dal tasto',
);
assert.ok(pagina.includes('<SchedaView dati={dati} senzaIntestazione />'), 'anteprima scheda invariata');
assert.ok(
  css.includes('@media screen {\n  .anteprima-cliente-nascosta { display: none; }\n}'),
  'nascosta solo a schermo, stampa/export invariati',
);

console.log('test-editor-anteprima-cliente: ok');
