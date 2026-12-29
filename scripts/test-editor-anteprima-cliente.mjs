// Editor: titolo ANTEPRIMA CLIENTE con tasto Mostra/Nascondi accanto.
// Anteprima nascosta all'apertura, filigrana solo nel MENÙ (via da
// editor e ogni altra schermata), stampa/export invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const pagina = readFileSync(new URL('app/coach/scheda/[id]/page.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');
const filigranaLogo = readFileSync(new URL('components/FiligranaLogo.js', radice), 'utf8');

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
assert.ok(pagina.includes('<SchedaView dati={dati} senzaIntestazione visualizzazioneCliente settimaneSelezionate={settimaneSelezionate} onSettimaneSelezionateChange={setSettimaneSelezionate} />'), 'anteprima cliente editor identica alla visione cliente vera (BMR ultimo), stessa settimana selezionata di editor e PDF');
// Filigrana solo nel MENÙ: componente invariato, unico uso nella
// pagina scheda cliente (MENÙ), zero in editor/pannello/HOME peso/
// Alimentazione; sezioni Dati/Macro/Allenamento e scaduta senza.
const filigrana = '<img src="/logo-black.png" alt="" aria-hidden="true" className="no-stampa" style={{ position: \'fixed\', top: \'50%\', left: \'50%\', transform: \'translate(-50%, -50%)\', width: \'min(72vw, 420px)\', opacity: 0.09, pointerEvents: \'none\', zIndex: 0 }} />';
assert.equal(filigranaLogo.split(filigrana).length - 1, 1, 'filigrana condivisa stile invariato');
assert.ok(!pagina.includes('FiligranaLogo'), 'filigrana via da editor');
const schedaCliente = readFileSync(new URL('app/cliente/scheda/[id]/page.js', radice), 'utf8');
assert.equal(schedaCliente.split('<FiligranaLogo />').length - 1, 1, 'filigrana solo nel MENU');
assert.ok(schedaCliente.indexOf('<FiligranaLogo />') > schedaCliente.indexOf('className="menu-cliente"'), 'filigrana dentro il MENU, non sezioni/scaduta');
for (const f of ['app/cliente/page.js', 'app/coach/page.js', 'components/AlimentazioneUnica.js']) {
  assert.ok(!readFileSync(new URL(f, radice), 'utf8').includes('FiligranaLogo'), `filigrana via da ${f}`);
}
assert.ok(
  css.includes('@media screen {\n  .anteprima-cliente-nascosta { display: none; }\n}'),
  'nascosta solo a schermo, stampa/export invariati',
);

console.log('test-editor-anteprima-cliente: ok');
