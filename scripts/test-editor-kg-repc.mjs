// Editor da capo: Kg/Rep chiuse allineati alla riga, nome REP CHIUSE
// intero con colonna allargata verso destra (sinistra invariata),
// Tecnica dinamica verso destra, anagrafica e macro sottili in linea
// ON/OFF con carattere ridotto, nota Attivazione/Defaticamento
// modificabile nella colonna NOTE senza scritta nera duplicata.
// Scheda cliente invariata.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const editor = readFileSync(new URL('components/SchedaEditor.js', radice), 'utf8');
const cliente = readFileSync(new URL('components/SchedaView.js', radice), 'utf8');
const css = readFileSync(new URL('app/globals.css', radice), 'utf8');

// Allineamento Kg/Rep chiuse solo editor; cliente centrata come prima.
assert.ok(editor.includes('className="tabella tabella-editor-programma"'), 'tabella editor dedicata');
assert.ok(
  css.includes('.tabella.tabella-editor-programma td:has(> textarea.input-kg-rep) { vertical-align: top; }'),
  'Kg/Rep chiuse editor allineati in alto alla riga',
);
assert.ok(css.includes('.tabella td:has(> textarea.input-kg-rep) { vertical-align: middle; }'), 'cliente invariata');

// Nome REP CHIUSE intero, niente REPC.
assert.ok(!editor.includes('REPC'), 'niente REPC nell editor');
assert.ok(
  editor.includes('<th>Kg</th><th style={{ whiteSpace: \'nowrap\' }}>REP CHIUSE</th>'),
  'intestazione editor REP CHIUSE su una riga',
);
assert.ok(editor.includes('ariaLabel={`Rep chiuse ${e.nome || \'\'}`}'), 'aria Rep chiuse editor');

// Colonne a sinistra fisse come prima, REP CHIUSE 84px verso destra,
// Tecnica dinamica verso destra, tabella allungata a destra.
assert.ok(
  editor.includes(
    '<colgroup><col style={{ width: 28 }} /><col style={{ width: 28 }} /><col style={{ width: 233 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 43 }} /><col style={{ width: 48 }} /><col style={{ width: 84 }} /><col style={{ width: larghezzaTecnica(pr) }} /><col style={{ width: 21 }} /></colgroup>',
  ),
  'SET REP REC uguali, spazio a ESERCIZIO, KG/REP CHIUSE/Tecnica invariati',
);
assert.ok(editor.includes('minWidth: 571 + larghezzaTecnica(pr)'), 'tabella si allunga verso destra');
assert.ok(editor.includes('return Math.max(48, Math.ceil(piuLunga * 7.2) + 36);'), 'Tecnica si dilata col nome selezionato');
// La tecnica piu lunga (Time-Constrast, 14) deve dare spazio al nome intero.
assert.ok(Math.max(48, Math.ceil(14 * 7.2) + 36) >= 130, 'nome tecnica intero leggibile');
assert.ok(Math.max(48, Math.ceil(0 * 7.2) + 36) === 48, 'senza tecnica larghezza di prima');

// Anagrafica e macro sottili solo editor, carattere interno ridotto.
assert.ok(editor.includes('className="griglia-dati"'), 'griglia Dati unica editor/cliente');
assert.ok(
  css.includes('.scheda-editor .griglia-dati input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; min-width: 0; max-width: 100%; }'),
  'righe Dati sottili carattere ridotto',
);
assert.ok(editor.includes('className="tabella tabella-macro-editor"'), 'macro editor dedicata');
assert.ok(
  css.includes('.tabella.tabella-macro-editor td { padding: 2px 4px; vertical-align: middle; }'),
  'righe macro in linea ON/OFF',
);
assert.ok(
  css.includes('.tabella.tabella-macro-editor input, .tabella.tabella-macro-editor textarea { font-size: 12px; min-height: 28px; padding: 3px 5px; }'),
  'righe macro sottili carattere ridotto',
);

// Attivazione/Defaticamento: nota modificabile in colonna NOTE sempre
// presente, niente + Nota/textarea sotto esercizio, niente testo nero.
assert.ok(!editor.includes('haNote'), 'colonna NOTE sempre presente');
assert.ok(editor.includes('<th>{colonne[3]}</th><th>Note</th>'), 'intestazione Note dopo colonna dinamica');
// Intestazioni Attivazione/Defaticamento: 7 celle come le 7 colonne
// (trascinamento, esercizio, Set, Rep, Rec, Note, x). Una sola cella
// vuota iniziale: con due, ogni dicitura slitta di una colonna a destra.
assert.ok(
  editor.includes('<tr><th /><th>Esercizio</th><th>Set</th><th>Rep</th><th>Rec</th><th>Note</th><th /></tr>'),
  'intestazione sezione vuota allineata alle colonne',
);
assert.ok(
  editor.includes('<tr key={`intestazione-${i}`}><th /><th>{colonne[0]}</th>'),
  'intestazione cambio tipo allineata alle colonne',
);
// Nel Programma le due vuote restano giuste (trascinamento + pennello):
// il controllo vale solo dentro AttivazioneBlocco.
const bloccoAttivazione = editor.slice(editor.indexOf('function AttivazioneBlocco'));
assert.ok(!bloccoAttivazione.includes('<th /><th />'), 'niente cella vuota in piu in Attivazione/Defaticamento');
// Cardio Attivazione/Defaticamento: CARDIO/MIN/INC/RES/VEL, valori
// soli numeri, esercizi Esercizio/Set/Rep/Rec, intestazione ripetuta
// a ogni cambio tipo senza raggruppare/riordinare; stessa regola
// cliente/editor/PDF.
const libScheda = readFileSync(new URL('lib/scheda.js', radice), 'utf8');
assert.ok(libScheda.includes("return tipo === 'cardio' ? ['CARDIO', 'MIN', 'INC/RES', 'VEL'] : ['Esercizio', 'Set', 'Rep', 'Rec'];"), 'colonne cardio CARDIO MIN INC/RES VEL, esercizi Esercizio Set Rep Rec');
assert.ok(libScheda.includes("export const TEMPI_CARDIO = ['', '5', '10', '15', '20', '25', '30', '45', '60'];"), 'tempi cardio 5..30,45,60 senza 35, soli numeri');
assert.ok(!libScheda.includes("'35'") && !libScheda.includes('"35'), 'niente tempo 35');
assert.ok(libScheda.includes("transform: 'translateX(-6px)'") && libScheda.includes('fontWeight: 700') && libScheda.includes('fontSize: 10'), 'INC/RES grassetto 10 spostata sinistra 6px');
for (const [nome, sorgente] of [['cliente/PDF', cliente], ['editor', editor]]) {
  assert.ok(sorgente.includes("const cambiaTipo = i === 0 || (r.tipo === 'cardio') !== (righe[i - 1].tipo === 'cardio');"), `${nome}: intestazione a ogni cambio tipo, ordine invariato`);
  assert.ok(sorgente.includes('colonneAttivazioneDefaticamento(r.tipo)'), `${nome}: regola colonne unica`);
  assert.ok(!sorgente.includes('etichetta: `P${v}`') && !sorgente.includes('`P${r.penRes}`'), `${nome}: niente P davanti ai numeri cardio`);
  assert.ok(!sorgente.includes('etichetta: `V${v}`') && !sorgente.includes('`V${r.velocita}`'), `${nome}: niente V davanti ai numeri cardio`);
}
assert.ok(cliente.includes("valoreCardioSenzaPrefisso(r.penRes, 'P')"), 'cliente: vecchio P5 mostrato 5');
assert.ok(cliente.includes("valoreCardioSenzaPrefisso(r.velocita, 'V')"), 'cliente: vecchio V6 mostrato 6');
assert.ok(cliente.includes('minutiCardio(r.tempo)'), "cliente: vecchi minuti 30' mostrati 30");
assert.ok(editor.includes('valore={minutiCardio(r.tempo)}'), "editor: vecchi minuti 30' selezionano 30");
assert.ok(editor.includes('etichettaVuota="MIN -"') && editor.includes('ariaLabel="MIN"'), 'editor: etichetta vuota e aria MIN');
assert.ok(editor.includes('etichettaVuota="INC/RES -"') && editor.includes('ariaLabel="INC/RES"') && editor.includes('etichetta: v'), 'editor: etichetta vuota e aria INC/RES, valori numerici');
assert.ok(editor.includes('etichettaVuota="VEL -"') && editor.includes('ariaLabel="VEL"'), 'editor: etichetta vuota e aria VEL');
assert.ok(!editor.includes('etichettaVuota="Tempo -"') && !editor.includes('etichettaVuota="P/R -"') && !editor.includes('etichettaVuota="V -"'), 'editor: vecchie etichette Tempo/P/R/V eliminate');
for (const [nome, sorgente] of [['cliente/PDF', cliente], ['editor', editor]]) {
  assert.ok(sorgente.includes('STILE_INTESTAZIONE_INC_RES'), `${nome}: INC/RES stessa regola stile`);
}
// Larghezze invariate: cliente 32/10/10/10/38, editor 28+44/10/10/10/22/4.
assert.ok(cliente.includes("<colgroup><col style={{ width: '32%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '38%' }} /></colgroup>"), 'larghezze cliente invariate, INC/RES in colonna 44px a tabella 440');
assert.ok(editor.includes("<colgroup><col style={{ width: 28 }} /><col style={{ width: '44%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '22%' }} /><col style={{ width: '4%' }} /></colgroup>"), 'larghezze editor invariate');
assert.ok(!editor.includes('nota-btn'), 'niente tasto + Nota sotto esercizio');
assert.ok(!editor.includes('<td>{r.nota'), 'niente scritta nera non modificabile');
assert.ok(
  editor.includes('<td><textarea className="nota-attivazione-editor" rows={1} value={r.nota || \'\'} onChange={(e) => aggiornaRiga(sezione, i, { nota: e.target.value, notaAperta: true })} placeholder="Nota" aria-label="Nota" /></td>'),
  'nota modificabile direttamente in colonna NOTE',
);

// Cliente: Rep chiuse invariata; nota in sola lettura scorrevole
// (TestoScorrevole, stessa classe tecnica-scorrevole): è la forma
// attuale voluta, già coperta da test-scorrimento-testo, non una
// regressione dell'editor.
assert.ok(cliente.includes('<th>Kg</th><th>Rep chiuse</th>'), 'cliente resta Rep chiuse');
assert.ok(cliente.includes('<td><TestoScorrevole className="tecnica-scorrevole">{r.nota || \'\'}</TestoScorrevole></td>'), 'nota cliente sola lettura scorrevole');

console.log('test-editor-kg-repc: ok');
