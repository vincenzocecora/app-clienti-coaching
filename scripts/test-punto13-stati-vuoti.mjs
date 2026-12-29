// Punto 13 (audit 2026-12-23, approvato da Vincenzo): stati vuoti
// con UN solo componente StatoVuoto in tutta l'app. Stessa misura e
// colore ovunque: font 12, grigio di sistema #555, stesso margine
// 4px. Formula unica «Nessun/Nessuna + cosa.»; «Nessuno.» da solo
// eliminato (promemoria peso «Nessun cliente impostato.», elenchi
// calendario «Nessun cliente attivo/disattivato.»); ricerca senza
// risultati «Nessun + cosa + trovato.»; indicazione utile solo dove
// si puo agire. Variante suScuro bianca solo TARGET bordeaux.
// Vecchie misure (10 etichetta, 12 chat, 12,5 Calcolatrice, 13
// Database/report/precedente, nero HOME) eliminate, nessuna doppia.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/StatoVuoto.js');
const css = leggi('app/globals.css');

// Definizione unica: font 12, #555, margine 4px; suScuro bianco.
for (const regola of [
  'fontSize: 12,',
  "color: '#555',",
  'lineHeight: 1.35,',
  "margin: '4px 0',",
  "suScuro ? { color: '#fff' }",
]) {
  assert.ok(componente.includes(regola), `regola unica: ${regola}`);
}
assert.ok(!css.includes('span.nessuna-scheda-nera{'), 'vecchia regola nera HOME eliminata');
// Classe unica: in HOME gli stati vuoti su chiaro (Programmazioni/
// Chat argento) restano #555 nonostante il bianco globale; TARGET
// suScuro resta bianco su bordeaux.
assert.ok(componente.includes("suScuro ? 'stato-vuoto stato-vuoto-scuro' : 'stato-vuoto'"), 'classe unica stato-vuoto/suScuro');
assert.ok(css.includes('.home-trasparente .stato-vuoto:not(.stato-vuoto-scuro){color:#555!important}'), 'HOME stato vuoto chiaro #555, niente bianco su argento');
assert.equal(css.split('.home-trasparente .stato-vuoto:not(.stato-vuoto-scuro)').length - 1, 1, 'una sola regola stato vuoto HOME');

// Occorrenze reali dal componente unico, formule uniche.
const attesi = {
  'app/coach/page.js': [
    '<StatoVuoto>Nessuna scheda.</StatoVuoto>',
    '<StatoVuoto>Nessun peso inviato.</StatoVuoto>',
    '<StatoVuoto>Nessun macro feedback.</StatoVuoto>',
  ],
  'app/cliente/page.js': [
    'Nessun peso registrato ancora. Invia il primo peso qui sopra.',
    'Nessuna scheda ancora: il coach la preparerà per te.',
  ],
  'components/CalendarioCoach.js': [
    "'Nessun cliente attivo.'",
    "'Nessun cliente disattivato.'",
    '<StatoVuoto>Nessun appuntamento.</StatoVuoto>',
    '<StatoVuoto>Nessun cliente trovato.</StatoVuoto>',
  ],
  'components/PromemoriaPesoCoach.js': [
    '<StatoVuoto>Nessun cliente impostato.</StatoVuoto>',
  ],
  'components/DatabaseAlimenti.js': [
    '<StatoVuoto>Nessun alimento trovato.</StatoVuoto>',
  ],
  'components/GeneratoreUnico.js': [
    'Nessuna riga macro nella scheda: chiedi al coach di inserirla.',
    '<StatoVuoto>Nessun alimento creato.</StatoVuoto>',
  ],
  'components/AlimentazioneUnica.js': [
    '<StatoVuoto suScuro',
    'La tua programmazione sarà disponibile appena il coach la inserirà.',
    'Nessuna programmazione: crea prima una programmazione dal pannello coach.',
    'Nessuna riga macro: chiedi al coach di inserirla.',
  ],
  'components/SchedaView.js': [
    '<StatoVuoto>Nessun dato nella programmazione precedente.</StatoVuoto>',
  ],
  'components/ReportGenerale.js': [
    'Nessun alimento inserito in questa giornata nel Generatore unico:',
  ],
  'components/SchedaEditor.js': [
    '<StatoVuoto>Nessuna tecnica selezionata negli esercizi.</StatoVuoto>',
  ],
  'components/AndamentoPeso.js': [
    '<StatoVuoto>{messaggioVuoto || \'Nessun peso registrato ancora.\'}</StatoVuoto>',
  ],
  'components/ChatUnica.js': [
    '<StatoVuoto>Nessun messaggio.</StatoVuoto>',
  ],
};
for (const [file, testi] of Object.entries(attesi)) {
  const sorgente = leggi(file);
  assert.ok(sorgente.includes('StatoVuoto'), `${file}: componente unico`);
  for (const testo of testi) {
    assert.ok(sorgente.includes(testo), `${file}: ${testo}`);
  }
}
assert.equal(
  leggi('components/SchedaView.js').split('<StatoVuoto>Nessun dato').length - 1,
  2,
  'SchedaView: Dati e Macro precedenti stesso stato vuoto',
);

// Vecchie definizioni eliminate ovunque in app/components:
// niente «Nessuno.» da solo, niente stati vuoti in classe etichetta
// o con misure inline separate.
function* fileSorgente(dir) {
  for (const e of readdirSync(new URL(dir, radice), { withFileTypes: true })) {
    if (e.isDirectory()) yield* fileSorgente(`${dir}${e.name}/`);
    else if (e.name.endsWith('.js')) yield `${dir}${e.name}`;
  }
}
for (const dir of ['app/', 'components/']) {
  for (const file of fileSorgente(dir)) {
    if (file === 'components/StatoVuoto.js') continue;
    const testo = leggi(file);
    for (const vecchia of [
      '>Nessuno.</p>',
      'className="nessuna-scheda-nera"',
      '<p className="etichetta">Nessun',
      '<p className="etichetta" style={{ margin: 0 }}>Nessun',
      'fontSize: 12.5, color: GRIGIO_SCURO }}>Nessun',
      'fontSize: 13, color: GRIGIO_SCURO }}>Nessun',
      'fontSize: 13 }}>Nessun dato',
      '<div style={{ fontSize: 12, color: \'#555\' }}>Nessun messaggio.</div>',
    ]) {
      assert.ok(!testo.includes(vecchia), `${file}: vecchia regola ${vecchia} eliminata`);
    }
  }
}

console.log('test-punto13-stati-vuoti: ok');
