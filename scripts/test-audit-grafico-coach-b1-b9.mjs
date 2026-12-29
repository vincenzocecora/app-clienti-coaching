// Audit grafico coach B1-B9 (area coach): preset pop-up sul
// posto MENU con contesto="coach" (eliminazioni riga Punto 3
// senza pop-up), grigi ruolo, scale
// radius/altezze/font dichiarate, stati, icone, calendario.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pannello = leggi('app/coach/page.js');
const scheda = leggi('app/coach/scheda/[id]/page.js');
const calendario = leggi('components/CalendarioCoach.js');
const promemoria = leggi('components/PromemoriaPesoCoach.js');
const editor = leggi('components/SchedaEditor.js');
const tutti = { pannello, scheda, calendario, promemoria, editor };

// B1/B2: ogni PopupSulPosto coach usa il contesto pannello
// (prop contesto="coach" di PopupSulPosto/globals).
for (const [nome, testo] of Object.entries(tutti)) {
  const popup = testo.match(/<PopupSulPosto[^>]*>/g) || [];
  for (const tag of popup) {
    assert.ok(tag.includes('contesto="coach"'), `${nome}: PopupSulPosto senza contesto coach: ${tag.slice(0, 80)}`);
  }
}
assert.equal((pannello.match(/<PopupSulPosto/g) || []).length, 2, 'pannello: Ordina + pop-up sesso M/F trasparente (2026-12-24)');
assert.ok(pannello.includes('TastoSessoCoach'), 'pannello M/F pop-up trasparente');
assert.ok(!pannello.includes('<SceltaDue'), 'pannello: vecchi due tasti M/F eliminati');
assert.equal((calendario.match(/<PopupSulPosto/g) || []).length, 1, 'calendario: solo orario, eliminazioni sulla riga');
assert.equal((promemoria.match(/<PopupSulPosto/g) || []).length, 0, 'promemoria: eliminazione sulla riga, niente pop-up');
assert.equal((editor.match(/<PopupSulPosto/g) || []).length, 2, 'editor: inverti + pennello');
assert.ok(!editor.includes('createPortal'), 'pennello sulla regola unica PopupSulPosto, niente portal proprio');

// B2 preset MENU: scocca unica, opzioni 32 padding 8, selezionato
// gradiente/bianco con aria-pressed. (Preset CONFERMA eliminato
// dal Punto 3: righe piccole Elimina/Annulla sul posto.)
for (const testo of [pannello, calendario, editor]) {
  assert.ok(testo.includes('STILE_MENU_SELEZIONE'), 'scocca menu unica Punto 5');
}
assert.ok(pannello.includes('aria-pressed={ordinamento === opzione.valore}'), 'Ordina selezionato aria-pressed');
assert.ok(calendario.includes('aria-pressed={scelta}'), 'orario selezionato aria-pressed');
assert.ok(pannello.includes('stileOpzioneMenuSelezione'), 'opzioni menu pannello uniche Punto 5');
for (const testo of [calendario, promemoria]) {
  assert.ok(!testo.includes('width: 240'), 'vecchia CONFERMA 240 eliminata');
  assert.ok(testo.includes('<ConfermaEliminaRiga'), 'eliminazione riga Elimina/Annulla');
}
// Pennello: Copia primario gradiente, Incolla bianco, 32.
assert.ok(editor.includes("background: GRADIENTE_ARGENTO, color: '#4d0000', fontWeight: 700 }} onClick"), 'Copia pennello gradiente');
assert.ok(editor.includes("background: GRADIENTE_BORDEAUX, color: '#fff', fontWeight: 700 }} disabled={!rigaCopiata}"), 'Incolla pennello bianco');
assert.ok(editor.includes('borderRadius: 12'), 'eccezione pennello radius 12 dichiarata');

// B3: niente grigi fuori ruolo / rosati nei file coach
// (eccezioni funzionali: online, pallino promemoria, link bolla).
const vietati = ['#666', '#777', '#999', '#bbb', '#b4b4b4', '#c9c9c9', '#d9d9d9', '#e0e0e0', '#e3e3e3', '#e5e5e5', '#e6e6e6', '#f7f7f7', '#f3e6e6', '#b08a8a'];
for (const [nome, testo] of Object.entries(tutti)) {
  for (const colore of vietati) {
    assert.ok(!testo.toLowerCase().includes(colore), `${nome}: grigio fuori ruolo ${colore}`);
  }
}

// B4: divisore h4 radius 999, separatore programmi h10,
// errore unico, x editor senza override colore.
assert.ok(editor.includes('height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999'), 'divisore testa editor');
assert.ok(calendario.includes('height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999'), 'divisore calendario');
assert.ok(promemoria.includes('height: 4, background: GRADIENTE_BORDEAUX, borderRadius: 999'), 'divisore promemoria');
assert.ok(editor.includes('height: 10, background: GRADIENTE_BORDEAUX'), 'separatore programmi h10');
for (const testo of [pannello, calendario, promemoria]) {
  assert.ok(testo.includes('mostraAvviso'), 'errore coach nella pila avvisi unica');
  assert.ok(!testo.includes("color: '#8a1f1f'"), 'niente errore coach inline');
}
assert.ok(!editor.includes("style={{ color: '#4d0000', marginLeft: 'auto'"), 'x programma senza override');

// B5: badge pill 999, cella bordo inset, select senza height
// duplicata, Invia dettaglio 26, centrale radius 16.
assert.ok(pannello.includes('<BadgeConteggio numero={nuoviCheck} />') && pannello.includes('<BadgeConteggio numero={nuoviMacro} />'), 'badge nuovi componente unico Punto 24');
assert.ok(calendario.includes("boxShadow: spostamento?.dataPronta === iso ? 'inset 0 0 0 2px #fff' : iso === giornoSel ? 'inset 0 0 0 1px #4d0000'"), 'cella giorno bordo inset senza salto');
assert.ok(!promemoria.includes('height: 40'), 'select promemoria senza height duplicata 40');
assert.ok(promemoria.includes('MenuSelezione'), 'cliente promemoria menu unico 31 (Punto 5)');
assert.ok(pannello.includes('height: 26, minHeight: 26'), 'Invia dettaglio 26');
assert.ok(scheda.includes('borderRadius: 16'), 'centrale radius 16');
assert.ok(editor.includes('width: 38, height: 30'), 'P 30x38 intatto');

// B6: font calendario/promemoria 15/14/13, bolle 1.25.
assert.ok(calendario.includes('fontSize: 15') && calendario.includes('fontSize: 14'), 'calendario titolo/giorno');
assert.ok(promemoria.includes('fontSize: 15') && promemoria.includes('fontSize: 14') && promemoria.includes('fontSize: 13'), 'promemoria 15/14/13');
assert.ok(!pannello.includes("lineHeight: msg.lato === 'coach' ? 'normal'"), 'bolle interlinea unica');
assert.ok(pannello.includes('<BollaChat') && pannello.includes('ChatUnica'), 'bolle chat componente unico 12/1.25 Punto 6');

// B7: aperto bianco/segno bordeaux, disabilitato senza
// opacity inline .6, riga promemoria fondo+bordo interno.
assert.ok(editor.includes("background: popUpPennello?.pi === pi && popUpPennello?.ei === ei ? '#fff' : 'transparent'"), 'pennello aperto fondo bianco');
assert.ok(editor.includes('fill="#4d0000"'), 'pennello icona visibile da aperto');
assert.ok(!pannello.includes('? 0.6 : 1'), 'disabilitato unico .55 da regola .btn:disabled');
assert.ok(promemoria.includes("background: selezionato ? '#F2F2F2'") && promemoria.includes("boxShadow: selezionato ? 'inset 0 0 0 1px #4d0000'"), 'riga promemoria selezionata');
assert.ok(promemoria.includes('background: attiva ? GRADIENTE_BORDEAUX'), 'gradiente solo pill promemoria');

// B8: icone barra 22, chevron 16 box 32, pallino solo in
// spostamento, drag SVG, pennello senza ombra.
assert.ok(!pannello.includes('width="26" height="26"') && !pannello.includes('dimensioneIcona={26}'), 'icone barra pannello tutte 22');
assert.ok(pannello.includes('<PulsanteRefresh variante="pannello" />'), 'refresh barra variante unica Punto 8, icona 22 nel componente');
assert.ok(calendario.includes('width="16" height="16"') && calendario.includes('width: 32, height: 32'), 'chevron mese 16 box 32');
assert.ok(promemoria.includes('width="16" height="16"') && promemoria.includes('width: 32, minWidth: 32'), 'chevron promemoria 16 box largo 32');
assert.ok(calendario.includes("{spostamento?.appuntamento?.cliente?.id === a.cliente.id && <span aria-hidden=\"true\""), 'pallino cambia-data solo in spostamento');
assert.ok(!editor.includes('>≡</td>'), 'drag SVG, niente glifo testuale');
assert.ok(!editor.includes('drop-shadow'), 'pennello senza ombra');

// B9: numerino 10/700, dots pieni, oggi bordo bordeaux,
// orari storico grigio attenuato #888 (Punto 18: via #8a6a6a),
// storico una sola attenuazione.
assert.ok(calendario.includes('fontSize: 10, fontWeight: 700'), 'numerino calendario 10/700');
assert.ok(calendario.includes("background: iso === giornoSel && spostamento?.dataPronta !== iso ? '#fff' : '#4d0000'"), 'dots pieni bordeaux, bianchi su selezionato non pronto');
assert.ok(calendario.includes("background: iso === giornoSel && spostamento?.dataPronta !== iso ? '#D8D8D8' : '#888'"), 'pallini storico grigi di sistema');
assert.ok(!calendario.includes('>ombra</span>'), 'niente scritta ombra nella cella');
assert.ok(calendario.includes("iso === giornoSel || iso === oggiIso ? '1px solid #4d0000'"), 'oggi bordo bordeaux');
assert.ok(!calendario.includes('#8a6a6a') && (calendario.match(/color: '#888'/g) || []).length >= 2, 'orari/x storico #888 di sistema (Punto 18)');
assert.ok(!calendario.includes('opacity: 0.45'), 'storico senza doppia attenuazione');

console.log('test-audit-grafico-coach-b1-b9: ok');
