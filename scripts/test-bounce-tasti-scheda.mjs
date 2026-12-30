// Bounce alla stessa velocità per: cartella Apri, Dati, Macro &
// Integrazione e Allenamento nel MENÙ scheda; Generatore/
// Calcolatrice/Consigli e Database unici in HOME Alimentazione. Tutti usano lo stesso gestore e la stessa classe CSS
// degli altri tasti bounce; resto invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');
const transizione = leggi('components/TransizionePagina.js');
const css = leggi('app/globals.css');
const calcolatrice = leggi('components/GeneratoreUnico.js');
const generatore = leggi('components/GeneratoreUnico.js');
const giornateSalvate = leggi('components/GiornateSalvate.js');
const registrati = leggi('app/registrati/page.js');
const login = leggi('app/login/page.js');
const campanella = leggi('components/CampanellaNotifiche.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');

// Homepage Programmazioni: il tasto cartella + Apri entra nel bounce comune.
assert.ok(
  home.includes('<Link href={modalitaCoach ? percorsoSchedaClienteCoach(s.id, userId) : `/cliente/scheda/${s.id}`} data-bounce="1" aria-label="Apri la scheda"'),
  'cartella Apri con bounce comune',
);
assert.ok(home.includes('</svg>Apri</Link>'), 'dicitura cartella Apri invariata');
// HOME Andamento peso: bounce dal data-bounce, non dalla dicitura
// (il testo inizia col •, la voce TESTI era morta e va eliminata).
assert.ok(home.includes('riquadro-andamento-home" type="button" data-bounce="1" onClick={() => { chiudiTutteTendineHome(); apriVista(\'peso\'); }}'), 'Andamento peso HOME bounce comune');
assert.ok(!transizione.includes("'andamento peso'"), 'voce morta andamento peso eliminata da TESTI');

// Scheda: i tre tondi usano un unico template con data-bounce.
// Generatore, Calcolatrice e Consigli e Database sono unici in
// HOME Alimentazione, non più doppioni nel MENÙ scheda.
for (const sezione of ['dati', 'macro', 'allenamento']) {
  assert.ok(scheda.includes(`sezione: '${sezione}'`), `tasto ${sezione} presente`);
}
assert.ok(!scheda.includes("sezione: 'generatore'") && !scheda.includes("sezione: 'calcolatrice'") && !scheda.includes("sezione: 'consigli'"), 'doppioni rimossi dal MENÙ');
assert.equal((scheda.match(/data-bounce="1"/g) || []).length, 2, 'bounce tondi e titolo INFO');
assert.ok(!scheda.includes('Consigli<br />Elenchi'), 'vecchio Consigli Elenchi rimosso');
assert.ok(alimentazione.includes('<span className="testo-tasto-alimentazione">GENERATORE<br />MACRO</span>'), 'Generatore Macro unico in HOME senza filigrana');
assert.ok(!alimentazione.includes('CALCOLATRICE<br />MACRO/DIARIO'), 'Calcolatrice eliminata dalla HOME');
assert.ok(alimentazione.includes('<span className="testo-tasto-alimentazione">CONSIGLI E<br />DATABASE</span>'), 'Consigli e Database unico in HOME senza filigrana');
assert.ok(scheda.includes("testo: 'Dati'"), 'Dati invariato');
assert.ok(scheda.includes('Macro &amp;<br />Integrazione'), 'Macro & Integrazione invariata');
assert.ok(scheda.includes("testo: 'Allenamento'"), 'Allenamento invariato');

// Stessa velocità degli altri bounce: unico gestore globale, unica classe,
// unica durata/curva e stesso ritardo prima dell'azione/navigazione.
assert.ok(transizione.includes("el.dataset.bounce === '1'"), 'gestore bounce comune');
assert.ok(transizione.includes("el.classList.add('tasto-bounce')"), 'classe bounce comune');
assert.ok(transizione.includes("document.addEventListener('pointerdown', tocco, true)"), 'bounce parte al tocco, prima di azione/cambio pagina');
assert.ok(transizione.includes('avviaBounce(el, true)'), 'avvio bounce da tocco');
assert.ok(transizione.includes('avviaBounce(el, false)'), 'click solo fallback bounce');
assert.ok(transizione.includes('MOVIMENTO_TOCCO_MS * 2'), 'click dopo tocco non riavvia bounce');
assert.ok(transizione.includes("e.type === 'pointercancel'"), 'scorrimento dal tasto annulla bounce');
assert.ok(transizione.includes('Bounce finito, poi pagina/azione'), 'bounce finito prima di pagina/azione');
assert.ok(transizione.includes('MOVIMENTO_TOCCO_MS - (Date.now() - (ultimoAvvio.get(el)'), 'attesa solo tempo rimasto dal tocco');
assert.ok(transizione.includes('inAttesaBounce'), 'doppio tocco in attesa: una sola esecuzione');
assert.ok(transizione.includes("routerRef.current.replace(href)"), 'navigazione a bounce finito');
assert.ok(alimentazione.includes("onClick={() => onApri('generatore')}"), 'GENERATORE MACRO apre a bounce finito, niente flash/taglio');
assert.ok(
  css.includes('.tasto-bounce { animation: bounce-tasto var(--movimento-tocco) cubic-bezier(.34,1.56,.64,1) both; }') && css.includes('--movimento-tocco: .35s;'),
  'stessa durata e curva bounce',
);
assert.equal((css.match(/\.tasto-bounce\s*\{/g) || []).length, 1, 'nessuna velocità bounce separata');

// Integrazione finale: nessun bounce locale residuo fuori dalla
// campanella; Reset, titolo INFO, SALVA/TRASFERISCI Calcolatrice e
// submit Registrati passano dal gestore unico.
assert.ok(!alimentazione.includes('generatore-reset'), 'Reset vecchio Generatore eliminato');
assert.ok(scheda.includes('data-bounce="1" aria-label="Vai a INFO" onClick={() => router.replace(\'/info\')}'), 'titolo INFO bounce comune con router');
assert.ok(calcolatrice.includes('direzione="download"') && calcolatrice.includes('data-bounce="1"') && calcolatrice.includes('aria-label="Salva in giornate"'), 'download SALVA bounce comune');
assert.ok(!calcolatrice.includes('SALVA IN DATA'), 'SALVA IN DATA eliminato');
assert.ok(!calcolatrice.includes('TRASFERISCI'), 'trasferimento eliminato, sezione unica');
assert.ok(!generatore.includes('SALVA DIARIO'), 'giornata corrente autosalvata, niente Salva diario su oggi');
assert.equal((generatore.match(/data-bounce="1"/g) || []).length, 3, 'modalità+REPORT+download SALVA bounce singolo, SALVA IN DATA eliminato');
assert.ok(giornateSalvate.includes('direzione="upload"') && giornateSalvate.includes('data-bounce="1"') && giornateSalvate.includes('aria-label="Carica giornata nel diario su data"'), 'upload CARICA giornate salvate bounce comune');
assert.equal((giornateSalvate.match(/data-bounce="1"/g) || []).length, 1, 'unico tasto TastoUploadCarica nelle giornate salvate');
assert.ok(registrati.includes('<button type="submit" data-bounce="1" className="btn" disabled={caricamento}>'), 'submit Registrati bounce comune');
assert.ok(login.includes('<button type="submit" data-bounce="1" className="btn" disabled={caricamento}>') && login.includes('<Link href="/info" data-bounce="1" className="btn tasto-info-login"'), 'Accedi e INFO login bounce comune');
for (const [nome, sorgente] of [['scheda', scheda], ['calcolatrice', calcolatrice], ['generatore', generatore], ['giornate salvate', giornateSalvate], ['registrati', registrati]]) {
  assert.ok(!sorgente.includes("classList.add('tasto-bounce')") && !sorgente.includes('tasto-bounce'), `${nome} senza bounce locale`);
}
// Campanella: unico caso locale dichiarato, opt-out esplicito,
// perché l'attivazione chiede il permesso notifiche dal tocco vero.
assert.ok(campanella.includes('data-bounce="0"'), 'campanella opt-out bounce globale');
assert.ok(campanella.includes('Notification.requestPermission()'), 'campanella permesso dal tocco');

console.log('test-bounce-tasti-scheda: ok');
