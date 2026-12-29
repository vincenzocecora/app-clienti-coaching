// Scheda cliente ed editor: PROGRAMMA piccolo sulla stessa riga di
// SELEZIONA SETTIMANA, lettera grande centrata rispetto a PROGRAMMA,
// numeri
// scorrevoli oltre la 6, separatori tra i numeri, niente bordi
// esterni e niente dicitura "Settimana n" visibile. Resto invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const barra = readFileSync(new URL('components/SelezioneSettimana.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

// Stesso componente condiviso in scheda cliente (quindi anche in
// ANTEPRIMA CLIENTE) ed editor, collegato allo stato settimane.
for (const [nome, sorgente] of [['cliente', cliente], ['editor', editor]]) {
  assert.ok(sorgente.includes("import SelezioneSettimana from './SelezioneSettimana';"), `${nome}: componente condiviso`);
  assert.ok(sorgente.includes('<div className="riga-programma-settimana">'), `${nome}: stessa riga`);
  assert.ok(
    sorgente.includes('<SelezioneSettimana numeroSettimane={numeroSettimane} valore={settimanaVista} nomeProgramma={pr.nome} onChange={(settimana) => setSettimane(selezioniConSettimanaProgramma(settimane, pr, pi, settimana, numeroSettimane))} />'),
    `${nome}: barra collegata alla lettera del programma, selezione limitata alle settimane esistenti`,
  );
  assert.ok(!sorgente.includes('aria-label={`Settimana Programma ${pr.nome}`}'), `${nome}: vecchia tendina eliminata`);
  assert.ok(!sorgente.includes('>Settimana {n + 1}</option>'), `${nome}: niente dicitura Settimana n visibile`);
  assert.ok(sorgente.includes('titolo-programma-parola">PROGRAMMA</span>') && sorgente.includes('titolo-programma-lettera'), `${nome}: PROGRAMMA piccolo e lettera grande`);
  const iTitolo = sorgente.indexOf('titolo-programma-parola');
  const iBarra = sorgente.indexOf('<SelezioneSettimana');
  assert.ok(iTitolo > -1 && iTitolo < iBarra, `${nome}: programma prima della barra`);
}
// Editor: x rimozione programma conservata sulla stessa riga.
assert.ok(editor.includes('aria-label={`Elimina programma ${pr.nome}`}'), 'editor: x programma conservata');

// Barra: titolo esatto, tutti i numeri (anche oltre la 6), scelta
// con aria-pressed, settimana attiva portata in vista, niente
// conflitto col pull-refresh.
assert.ok(barra.includes('<div className="selezione-settimana-titolo">SELEZIONA SETTIMANA</div>'), 'titolo esatto');
assert.ok(barra.includes('Array.from({ length: numeroSettimane }, (_, n) => n + 1)'), 'tutte le settimane, anche oltre la 6');
assert.ok(barra.includes("className={settimana === valore ? 'selezione-settimana-numero attiva' : 'selezione-settimana-numero'}"), 'numero attivo evidenziato');
assert.ok(barra.includes('aria-pressed={settimana === valore}'), 'stato premuto');
assert.ok(barra.includes('onClick={() => onChange(settimana)}'), 'tocco seleziona');
assert.ok(barra.includes("barra?.querySelector('[aria-pressed=\"true\"]')"), 'settimana attiva in vista');
assert.ok(barra.includes('data-no-pull-refresh'), 'niente conflitto pull-refresh');
assert.ok(!barra.includes('Settimana {valore}'), 'niente dicitura Settimana n visibile');

// Grafica: stessa riga, titolo centrato in alto alla barra nello
// stesso grigio delle intestazioni, scorrevole, separatori tra i
// numeri, nessun bordo esterno, attiva bordeaux.
assert.ok(css.includes('.tabella th { font-size: 10px; text-transform: uppercase; color: var(--grigio-testo-secondario); }'), 'grigio intestazioni riferimento');
assert.ok(css.includes('.riga-programma-settimana { display: flex; align-items: flex-end; gap: 10px; min-width: 0; }'), 'programma e barra stessa riga');
assert.ok(css.includes('.selezione-settimana-titolo { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--grigio-testo-secondario); text-align: center;'), 'SELEZIONA SETTIMANA grigia centrata come intestazioni');
assert.ok(css.includes('.riga-programma-settimana .titolo-programma { flex: 0 0 auto; display: flex; flex-direction: column; align-items: center;'), 'lettera centrata rispetto a PROGRAMMA');
assert.ok(css.includes('.titolo-programma-parola { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--grigio-testo-secondario); line-height: 1.2; }'), 'PROGRAMMA piccolo stesso carattere di SELEZIONA SETTIMANA');
assert.ok(css.includes('.titolo-programma-lettera { display: flex; align-items: center; justify-content: center; height: 30px; font-size: 24px; font-weight: 800; line-height: 1; color: var(--bordeaux); }'), 'lettera grande bordeaux allineata ai numeri');
assert.ok(css.includes('.selezione-settimana-barra { position: relative; display: flex; overflow-x: auto; overflow-y: hidden; border: none; background: transparent;'), 'barra scorrevole senza bordi esterni');
assert.ok(css.includes('.selezione-settimana-numero + .selezione-settimana-numero { border-left: 1px solid var(--bordo); }'), 'separatori solo tra i numeri');
assert.ok(css.includes('.selezione-settimana-numero.attiva { background: var(--gradiente-argento); color: var(--bordeaux); border-radius: 6px; }'), 'settimana attiva bordeaux');
assert.ok(css.includes('flex: 0 0 15.8%; min-width: 28px;'), 'circa sei numeri visibili, oltre scorrono');

console.log('test-selezione-settimana-programma: ok');
