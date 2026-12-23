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
const calcolatrice = leggi('components/CalcolatriceMacro.js');
const generatore = leggi('components/GeneratoreAlimentare.js');
const giornateSalvate = leggi('components/GiornateSalvate.js');
const registrati = leggi('app/registrati/page.js');
const login = leggi('app/login/page.js');
const campanella = leggi('components/CampanellaNotifiche.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');

// Homepage Programmazioni: il tasto cartella + Apri entra nel bounce comune.
assert.ok(
  home.includes('<Link href={`/cliente/scheda/${s.id}`} data-bounce="1" aria-label="Apri la scheda"'),
  'cartella Apri con bounce comune',
);
assert.ok(home.includes('</svg>Apri</Link>'), 'dicitura cartella Apri invariata');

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
assert.ok(alimentazione.includes('<span className="testo-tasto-alimentazione">CALCOLATRICE<br />MACRO/DIARIO</span>'), 'Calcolatrice Macro unica in HOME senza filigrana');
assert.ok(alimentazione.includes('<span className="testo-tasto-alimentazione">CONSIGLI E<br />DATABASE</span>'), 'Consigli e Database unico in HOME senza filigrana');
assert.ok(scheda.includes("testo: 'Dati'"), 'Dati invariato');
assert.ok(scheda.includes('Macro &amp;<br />Integrazione'), 'Macro & Integrazione invariata');
assert.ok(scheda.includes("testo: 'Allenamento'"), 'Allenamento invariato');

// Stessa velocità degli altri bounce: unico gestore globale, unica classe,
// unica durata/curva e stesso ritardo prima dell'azione/navigazione.
assert.ok(transizione.includes("el.dataset.bounce === '1'"), 'gestore bounce comune');
assert.ok(transizione.includes("el.classList.add('tasto-bounce')"), 'classe bounce comune');
assert.ok(!transizione.includes('}, 320);'), 'nessun ritardo prima del cambio pagina');
assert.ok(transizione.includes("routerRef.current.replace(href)"), 'navigazione immediata dopo avvio bounce');
assert.ok(
  css.includes('.tasto-bounce { animation: bounce-tasto var(--movimento-tocco) cubic-bezier(.34,1.56,.64,1) both; }') && css.includes('--movimento-tocco: .35s;'),
  'stessa durata e curva bounce',
);
assert.equal((css.match(/\.tasto-bounce\s*\{/g) || []).length, 1, 'nessuna velocità bounce separata');

// Integrazione finale: nessun bounce locale residuo fuori dalla
// campanella; Reset, titolo INFO, SALVA/TRASFERISCI Calcolatrice e
// submit Registrati passano dal gestore unico.
assert.ok(alimentazione.includes('<button type="button" data-bounce="1" onClick={() => window.dispatchEvent(new Event(\'generatore-reset\'))}'), 'Reset bounce comune in HOME Alimentazione');
assert.ok(scheda.includes('data-bounce="1" aria-label="Vai a INFO" onClick={() => router.replace(\'/info\')}'), 'titolo INFO bounce comune con router');
assert.ok(calcolatrice.includes('<BtnAzione data-bounce="1" onClick={() => onSalvaGiornata(giornataCorrente())}'), 'SALVA IN GIORNATE Calcolatrice bounce comune');
assert.ok(calcolatrice.includes('<BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente(\'DATA\')}>SALVA DIARIO<br />SU DATA</BtnAzione>'), 'SALVA DIARIO SU DATA Calcolatrice identico Generatore, bounce comune');
assert.ok(calcolatrice.includes('<BtnAzione variante="trasparente" data-bounce="1" onClick={() => setConfermaTrasferimento(true)}'), 'TRASFERISCI bounce comune');
assert.ok(generatore.includes('<BtnAzione data-bounce="1" className="btn" style={{ flex: 1 }} onClick={() => onSalvaGiornata(giornataGenerata())}>SALVA IN<br />GIORNATE</BtnAzione>'), 'SALVA IN GIORNATE Generatore bounce comune');
assert.ok(generatore.includes('<BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente(\'OGGI\')}>SALVA DIARIO<br />SU OGGI</BtnAzione>'), 'SALVA DIARIO SU OGGI bounce comune');
assert.ok(generatore.includes('<BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente(\'DATA\')}>SALVA DIARIO<br />SU DATA</BtnAzione>'), 'SALVA DIARIO SU DATA bounce comune');
assert.equal((generatore.match(/data-bounce="1"/g) || []).length, 3, 'tre tasti Generatore con bounce singolo');
assert.ok(giornateSalvate.includes('<button type="button" data-bounce="1" aria-label={`Salva diario ${etichetta.toLowerCase()}`}'), 'calendari OGGI/DATA giornate salvate bounce comune');
assert.equal((giornateSalvate.match(/data-bounce="1"/g) || []).length, 1, 'unico template IconaDiario per OGGI/DATA in entrambe le sezioni');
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
