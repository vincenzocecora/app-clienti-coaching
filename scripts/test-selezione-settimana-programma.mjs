// Scheda cliente ed editor: sola lettera grande centrata nella
// larghezza ex PROGRAMMA sulla stessa riga di SELEZIONA SETTIMANA,
// ruota numeri
// scorrevoli oltre la 6 dentro la pillola bordeaux ferma al centro,
// fuori solo numero nudo piccolo ai lati, niente separatori ne bordi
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
  assert.ok(!sorgente.includes('titolo-programma-parola') && sorgente.includes('titolo-programma-lettera'), `${nome}: via parola PROGRAMMA, sola lettera grande`);
  const iTitolo = sorgente.indexOf('titolo-programma-lettera');
  const iBarra = sorgente.indexOf('<SelezioneSettimana');
  assert.ok(iTitolo > -1 && iTitolo < iBarra, `${nome}: programma prima della barra`);
}
// Editor: x rimozione programma conservata sulla stessa riga.
assert.ok(editor.includes('aria-label={`Elimina programma ${pr.nome}`}'), 'editor: x programma conservata');

// Barra: titolo esatto, tutti i numeri (anche oltre la 6 e due
// cifre), scelta con aria-pressed, pillola ferma al centro, numeri
// bianchi ritagliati dentro la pillola, selezione solo a
// scorrimento fermo, tocco diretto, niente conflitto pull-refresh.
assert.ok(barra.includes('<div className="selezione-settimana-titolo">SELEZIONA SETTIMANA</div>'), 'titolo esatto');
assert.ok(barra.includes('Array.from({ length: numeroSettimane }, (_, n) => n + 1)'), 'tutte le settimane, anche oltre la 6');
assert.ok(barra.includes("className={settimana === valoreLimitato ? 'selezione-settimana-numero attiva' : 'selezione-settimana-numero'}"), 'numero attivo evidenziato');
assert.ok(barra.includes('aria-pressed={settimana === valoreLimitato}'), 'stato premuto');
assert.ok(barra.includes('selezione-settimana-pillola-ferma'), 'pillola bordeaux ferma al centro');
assert.ok(barra.includes('selezione-settimana-numeri-pillola'), 'numeri bianchi dentro la pillola');
assert.ok(barra.includes('tracciaBiancaRef.current.style.transform = `translate3d(${6 - scorrimento}px, 0, 0)`'), 'numeri scorrono dentro la pillola ferma');
assert.ok(barra.includes('const scala = Math.max(0.42, 1 - 0.2 * distanza);'), 'lati piu piccoli in continuo');
assert.ok(barra.includes("barra.addEventListener('scrollend', alFermo)"), 'selezione a scorrimento fermo');
assert.ok(barra.includes('setTimeout(fermo, 180)'), 'fallback fermo iOS');
assert.ok(barra.includes('if (!barra || ditoRef.current) return;'), 'niente selezione col dito sulla ruota');
assert.ok(barra.includes('toccoInAttesaRef.current = settimana;'), 'tocco diretto fa scorrere il numero dentro');
assert.ok(barra.includes('Math.abs(evento.clientX - toccoXRef.current) > 8'), 'click dopo trascinamento bloccato');
assert.ok(barra.includes('data-no-pull-refresh'), 'niente conflitto pull-refresh');
assert.ok(!barra.includes('Settimana {valore}'), 'niente dicitura Settimana n visibile');

// Grafica: stessa riga, titolo centrato in alto alla barra nello
// stesso grigio delle intestazioni, ruota dritta non curvata,
// pillola fissa 54x30, fuori numero nudo passo 42, aggancio centro.
assert.ok(css.includes('.tabella th { font-size: 10px; text-transform: uppercase; color: var(--grigio-testo-secondario); }'), 'grigio intestazioni riferimento');
assert.ok(css.includes('.riga-programma-settimana { display: flex; align-items: flex-end; gap: 10px; min-width: 0; }'), 'programma e barra stessa riga');
assert.ok(css.includes('.selezione-settimana-titolo { font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--grigio-testo-secondario); text-align: center;'), 'SELEZIONA SETTIMANA grigia centrata come intestazioni');
assert.ok(css.includes('.riga-programma-settimana .titolo-programma { flex: 0 0 70px; width: 70px; display: flex; flex-direction: column; align-items: center; justify-content: center;'), 'lettera centrata nella larghezza ex PROGRAMMA');
assert.ok(!css.includes('.titolo-programma-parola'), 'regola parola PROGRAMMA eliminata');
assert.ok(css.includes('.titolo-programma-lettera { display: flex; align-items: center; justify-content: center; height: 42px; font-size: 34px; font-weight: 800; line-height: 1; color: var(--bordeaux); }'), 'lettera box 42 font 34, stessa altezza totale di prima, niente cerchio');
assert.ok(css.includes('.selezione-settimana-barra { position: relative; z-index: 1; display: flex; height: 30px; overflow-x: auto; overflow-y: hidden; border: none; background: transparent;'), 'ruota scorrevole senza bordi esterni');
assert.ok(css.includes('scroll-snap-type: x mandatory;'), 'aggancio obbligatorio al centro');
assert.ok(css.includes('.selezione-settimana-spaziatore { flex: 0 0 calc(50% - 21px); }'), 'anche 1 e ultima arrivano al centro');
assert.ok(css.includes('.selezione-settimana-numero { flex: 0 0 42px; width: 42px; height: 30px; min-height: 30px; padding: 0; border: none; background: transparent; color: var(--testo); font-size: 17px; font-weight: 800; line-height: 1; border-radius: 999px; display: flex; align-items: center; justify-content: center; scroll-snap-align: center;'), 'fuori dalla pillola solo numero nudo, passo 42');
assert.ok(!css.includes('.selezione-settimana-numero + .selezione-settimana-numero'), 'regola separatore tra numeri eliminata');
assert.ok(css.includes('.selezione-settimana-pillola-ferma { position: absolute; left: 50%; top: 50%; z-index: 2; width: 54px; height: 30px; transform: translate(-50%, -50%); border-radius: 999px; background: var(--gradiente-bordeaux); box-shadow: inset 0 0 0 1px #330000, inset 0 2px 0 rgba(255,255,255,.35), inset 0 -2px 3px rgba(0,0,0,.35); pointer-events: none; }'), 'pillola bordeaux ferma al centro in rilievo');
assert.ok(css.includes('.selezione-settimana-numeri-pillola { position: absolute; left: 50%; top: 50%; z-index: 3; width: 54px; height: 30px; transform: translate(-50%, -50%); border-radius: 999px; overflow: hidden; pointer-events: none; }'), 'numeri bianchi ritagliati dentro la pillola');
// Stampa/PDF statico: via ruota e pillola fissa, selezionata in
// pillola bordeaux, altre solo numero senza scala/opacita.
assert.ok(css.includes('.selezione-settimana-spaziatore, .selezione-settimana-pillola-ferma, .selezione-settimana-numeri-pillola { display: none; }'), 'PDF senza ruota');
assert.ok(css.includes('.selezione-settimana-numero span { transform: none !important; opacity: 1 !important; }'), 'PDF numeri statici');
assert.ok(css.includes('.selezione-settimana-numero.attiva { background: var(--gradiente-bordeaux); color: #fff;'), 'PDF selezionata pillola bordeaux');

console.log('test-selezione-settimana-programma: ok');
