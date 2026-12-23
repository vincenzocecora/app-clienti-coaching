// Punti 1, 2, 7, 8, 23 (ordine Vincenzo 2026-12-22):
// 1 alimenti creati Calcolatrice leggibili su bordeaux radiale;
// 2 virgola decimale scheda/target/peso/pliche (150,5 non tronca a 150),
//   macro negativi respinti nelle kcal, precisione Generatore invariata;
// 7 visualizzatore Chi sono/Panoramica verticale, niente radiale;
// 8 box Totali Generatore e totale calendario: sfumatura solo interno,
//   contorno grigio esistente, Totale pasto invariato;
//   TOTALE GIORNATA Calcolatrice con contorno grigio (2026-12-22 sera);
// 23 contorno grigio arrotondato intorno a ciascun pasto Generatore.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { numeroConVirgola, numeroNonNegativo } from '../lib/numeri-non-negativi.js';
import { jacksonPollock, kcalDaMacro, PLICHE } from '../lib/scheda.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreAlimentare.js');
const calcolatrice = leggi('components/CalcolatriceMacro.js');
const visualizzatore = leggi('components/VisualizzatorePdf.js');
const alimentazioneUi = leggi('components/alimentazione-ui.js');
const tastoAggiungi = leggi('components/TastoAggiungi.js');

// 2 — helper unico con virgola.
assert.equal(numeroConVirgola('150,5'), 150.5);
assert.equal(numeroConVirgola('80,5'), 80.5);
assert.equal(numeroConVirgola(' 10,5 '), 10.5);
assert.equal(numeroConVirgola(150.5), 150.5);
assert.ok(Number.isNaN(numeroConVirgola('')));
assert.ok(Number.isNaN(numeroConVirgola('abc')));
assert.equal(numeroNonNegativo('150,5'), 150.5);
assert.equal(numeroNonNegativo('-150,5'), 0);

// 2 — kcal da macro con virgola; negativi respinti.
assert.equal(kcalDaMacro('150,5', 0, 0), 602);
assert.equal(kcalDaMacro('100,5', '150,5', '50,5'), 100.5 * 4 + 150.5 * 4 + 50.5 * 9);
assert.equal(kcalDaMacro(-10, '-20,5', 10), 90);
assert.equal(kcalDaMacro('', '', ''), 0);

// 2 — peso 80,5 e pliche 10,5 corretti; plica vuota resta incompleta.
const pliche = Object.fromEntries(PLICHE.map((k) => [k, '10,5']));
const jp = jacksonPollock(pliche, 'Uomo', 30, '80,5');
assert.equal(jp.somma, 73.5);
assert.ok(Math.abs(jp.fm - (80.5 * jp.perc) / 100) < 1e-9);
assert.ok(Math.abs(jp.ffm - (80.5 - jp.fm)) < 1e-9);
assert.equal(jacksonPollock({ ...pliche, petto: '' }, 'Uomo', 30, '80,5'), null);

// 2 — parsing target duplicato Generatore/Calcolatrice sullo stesso helper.
for (const componente of [generatore, calcolatrice]) {
  // Generatore: targetDaRiga(r) con r?. (punto 16, cambio riga).
  assert.ok(/c: numeroNonNegativo\(r(iga)?\??\.carboidrati\)/.test(componente));
  assert.ok(/p: numeroNonNegativo\(r(iga)?\??\.proteine\)/.test(componente));
  assert.ok(/g: numeroNonNegativo\(r(iga)?\??\.grassi\)/.test(componente));
  assert.ok(/numeroNonNegativo\(r(iga)?\??\.target\)/.test(componente));
  assert.equal(componente.includes('parseFloat(riga.'), false);
}
// Precisione Generatore invariata: totali/scarto interi.
assert.ok(generatore.includes('<ValoriKCPG valori={risultato.totali} formatta={formattaInteroPreciso} />'));
assert.ok(generatore.includes('formattaScartoPreciso(risultato.totali.c - target.c)'));

// Alimenti creati chiari: nome/macro neri, striscia bordeaux sottile.
const creati = calcolatrice.slice(calcolatrice.indexOf('ALIMENTI CREATI'));
assert.ok(creati.includes("...stileFondoAlimento,"));
assert.ok(creati.includes("whiteSpace: 'nowrap', color: '#000', fontWeight: 700 }}>{a.nome}"));
assert.ok(creati.includes("color: '#000', whiteSpace: 'nowrap' }}>{testoValoriAlimento(a)}"));
assert.ok(creati.includes('<TastoX '), '× token unico su lista creati chiara');

// 7 — visualizzatore: verticale alto #4d0000 basso #330000, niente radiale.
assert.equal(visualizzatore.includes('radial-gradient'), false);
assert.equal(visualizzatore.split("background: 'linear-gradient(180deg, #4d0000 0%, #330000 100%)'").length - 1, 2);

// 8/A13 — box totali unico: interno argento (var con fallback),
// bordo totale #b4b4b4 2px, radius 8; lettere KCPG bordeaux 800.
assert.ok(alimentazioneUi.includes("background: GRADIENTE_ARGENTO,\n  border: `2px solid ${BORDO_PASTO}`,\n  borderRadius: 8,"), 'BoxTotali argento radius 8');
assert.ok(generatore.includes('<BoxTotali style={{ marginTop: 10, fontSize: 13 }}>'));
const calendario = calcolatrice.slice(calcolatrice.indexOf('totaleDataCalendario'));
assert.ok(calcolatrice.includes('<ValoriKCPG valori={totaleDataCalendario} />'), 'totale calendario lettere KCPG bordeaux');
assert.ok(calendario.includes('formattaData(dataCalendario)'));
// Box "Kcal calcolate" Crea: stesso BoxTotali argento.
assert.ok(calcolatrice.includes('Kcal calcolate in automatico') && !calcolatrice.includes("background: '#e6e6e6'"));
// Totale pasto invariato; TOTALE GIORNATA stesso BoxTotali.
assert.ok(calcolatrice.includes('<strong style={{ color: BORDEAUX, fontSize: 12.5 }}>Totale pasto</strong>'));
assert.ok(calcolatrice.includes('<BoxTotali\n        style={{\n          position: \'sticky\','));
assert.equal(calcolatrice.includes("border: '2px solid transparent'"), false);

// 23 — contorno grigio arrotondato intorno a ciascun pasto, riga pasto+ricerca dentro.
const selezione = generatore.slice(generatore.indexOf('SELEZIONE ALIMENTI'), generatore.indexOf('Alimento non in lista?'));
const contorno = selezione.indexOf('style={stileContornoPasto}');
assert.ok(contorno >= 0);
// A11/A12: contorno pasto grigio 2px radius 8 unico in alimentazione-ui.
assert.ok(alimentazioneUi.includes("border: `2px solid ${BORDO_PASTO}`,\n  borderRadius: 8,\n  padding: 6,"), 'contorno pasto 2px radius 8');
const generata = generatore.slice(generatore.indexOf('GIORNATA GENERATA'));
assert.ok(generata.includes('style={stileContornoPasto}'));
assert.ok(selezione.indexOf('<IntestazionePasto titolo={pasto} />') > contorno);
assert.ok(selezione.indexOf('Cerca alimento…') > contorno);
assert.equal(selezione.includes("border: '2px solid #4d0000', borderRadius: 10"), false);

// Tabelle pasti Calcolatrice: intestazione colore Generatore, bordi grigi,
// tasti trasparenti contorno/testo grigi, KCPG grassetto bordeaux.
// A11: sezione Calcolatrice bordeaux 2px; pasti contorno grigio 2px.
assert.ok(calcolatrice.includes('<SezioneAlimentazione titolo="CALCOLATRICE MACRO">'));
assert.ok(alimentazioneUi.includes("border: `2px solid ${BORDEAUX}`,\n  borderRadius: 8,"), 'riquadro sezione bordeaux 2px');
assert.ok(calcolatrice.includes('<IntestazionePasto'), 'intestazione pasto unica Calcolatrice');
// Punto 11: +Aggiungi pasto/+Crea alimento grigi, h30, non h44.
assert.equal(calcolatrice.split('variante="grigio"').length - 1, 2);
assert.ok(tastoAggiungi.includes("border: '2px dashed #888'"), 'dashed grigio di sistema');
assert.ok(!alimentazioneUi.includes('stileBtnAggiungi'), 'vecchio token aggiungi eliminato');
assert.ok(alimentazioneUi.includes("const lettera = { color: BORDEAUX, fontWeight: 800 }"), 'lettere KCPG bordeaux 800 uniche');
assert.equal(calcolatrice.split('<ValoriKCPG valori={totalePasto} />').length - 1, 2);

// Calcolatrice: al posto del vecchio REPORT GENERALE in basso c'è
// SALVA DIARIO SU DATA identico al Generatore (stesso tasto e stesso
// PopupSalvaDiario unico); REPORT solo, basso e adattato al contenuto,
// nel TOTALE GIORNATA tra titolo e Na/K, stessa funzione report.
const tastoSalvaData = '<BtnAzione variante="secondario" data-bounce="1" className="btn secondario" style={{ flex: 1 }} onClick={() => setModoDiarioCorrente(\'DATA\')}>SALVA DIARIO<br />SU DATA</BtnAzione>';
assert.ok(generatore.includes(tastoSalvaData));
assert.ok(calcolatrice.includes(`{onSalvaDiario && ${tastoSalvaData}}`));
assert.equal(calcolatrice.includes('>REPORT GENERALE</button>'), false);
assert.ok(calcolatrice.includes("import GiornateSalvate, { PopupSalvaDiario } from './GiornateSalvate';"));
assert.ok(calcolatrice.includes('<PopupSalvaDiario\n          giornata={giornataCorrente()}\n          modoIniziale={modoDiarioCorrente}'));
assert.equal(calcolatrice.split('giornataCorrente()').length - 1, 2, 'giornata corrente unica: giornate salvate e diario su data');
const titoloTotale = calcolatrice.indexOf('>TOTALE GIORNATA</strong>');
const tastoReport = calcolatrice.indexOf('>REPORT</button>');
const sodioPotassio = calcolatrice.indexOf('<strong>Na</strong>');
assert.ok(titoloTotale >= 0 && titoloTotale < tastoReport && tastoReport < sodioPotassio, 'REPORT tra titolo TOTALE GIORNATA e Na/K');
assert.ok(calcolatrice.includes("onClick={() => setReportAperto(true)} aria-expanded={reportAperto} style={{ flex: '0 0 auto', width: 'auto'"));
assert.ok(calcolatrice.includes("borderRadius: 6, padding: '2px 8px', fontWeight: 700, fontSize: 10.5, lineHeight: 1"), 'A17 REPORT basso radius 6');
assert.equal(calcolatrice.split('setReportAperto(true)').length - 1, 1, 'un solo tasto report, nessuna vecchia posizione');

console.log('test-virgola-decimale-e-totali ok');
