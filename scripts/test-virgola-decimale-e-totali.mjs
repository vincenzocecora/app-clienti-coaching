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
assert.ok(generatore.includes('formattaInteroPreciso(risultato.totali.kcal)'));
assert.ok(generatore.includes('formattaScartoPreciso(risultato.totali.c - target.c)'));

// 1 — alimenti creati: nome bianco, valori #e8d6d6, × bianca, riga bordeaux radiale.
const creati = calcolatrice.slice(calcolatrice.indexOf('ALIMENTI CREATI'));
assert.ok(creati.includes("background: GRADIENTE,"));
assert.ok(creati.includes("whiteSpace: 'nowrap', color: '#fff' }}>{a.nome}"));
assert.ok(creati.includes("color: '#e8d6d6', whiteSpace: 'nowrap' }}>K{a.kcal} C{a.c} P{a.p} G{a.g}"));
assert.ok(creati.includes("color: '#fff', fontWeight: 800, cursor: 'pointer', padding: 0 }}>×"));

// 7 — visualizzatore: verticale alto #4d0000 basso #330000, niente radiale.
assert.equal(visualizzatore.includes('radial-gradient'), false);
assert.equal(visualizzatore.split("background: 'linear-gradient(180deg, #4d0000 0%, #330000 100%)'").length - 1, 2);

// 8 — sfumatura grigio/bianco solo interno, contorno grigio esistente.
const sfumatura = "background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)'";
assert.ok(generatore.includes(`${sfumatura}, border: '1px solid #b4b4b4', borderRadius: 6, padding: 9`));
const calendario = calcolatrice.slice(calcolatrice.indexOf('totaleDataCalendario'));
// Il box del totale calendario (ancorato alla data) ha la sfumatura...
assert.ok(calcolatrice.includes(`${sfumatura}, border: '1px solid #b4b4b4', borderRadius: 7, padding: '3px 9px', minHeight: 31, boxSizing: 'border-box', marginTop: 10 }}>\n                  <strong style={{ color: '#4d0000', fontSize: 13 }}>{formattaData(dataCalendario)}</strong>`));
assert.ok(calendario.includes('testoValori(totaleDataCalendario)'));
// ...mentre il box "Kcal calcolate" resta grigio pieno come prima.
assert.equal(calcolatrice.split("background: '#e6e6e6', border: '1px solid #b4b4b4', borderRadius: 7").length - 1, 1);
// Totale pasto invariato; TOTALE GIORNATA con contorno grigio.
assert.ok(calcolatrice.includes("<strong style={{ color: '#4d0000', fontSize: 12.5 }}>Totale pasto</strong>"));
assert.ok(calcolatrice.includes("background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)',\n          border: '1px solid #b4b4b4',"));
assert.equal(calcolatrice.includes("border: '2px solid transparent'"), false);

// 23 — contorno grigio arrotondato intorno a ciascun pasto, riga pasto+ricerca dentro.
const selezione = generatore.slice(generatore.indexOf('SELEZIONE ALIMENTI'), generatore.indexOf('Alimento non in lista?'));
const contorno = selezione.indexOf('style={contornoPasto}');
assert.ok(contorno >= 0);
assert.ok(generatore.includes("const contornoPasto = { marginBottom: 10, border: '1px solid #b4b4b4', borderRadius: 10, padding: 6 }"));
const generata = generatore.slice(generatore.indexOf('GIORNATA GENERATA'));
assert.ok(generata.includes('style={contornoPasto}'));
assert.ok(selezione.indexOf('{pasto}</div>') > contorno);
assert.ok(selezione.indexOf('Cerca alimento…') > contorno);
assert.equal(selezione.includes("border: '2px solid #4d0000', borderRadius: 10"), false);

// Tabelle pasti Calcolatrice: intestazione colore Generatore, bordi grigi,
// tasti trasparenti contorno/testo grigi, KCPG grassetto bordeaux.
assert.ok(calcolatrice.includes("const riquadro = { border: '2px solid #b4b4b4'"));
assert.ok(calcolatrice.includes("background: 'linear-gradient(90deg,#bebebe 0%,#fff 22%,#fff 78%,#bebebe 100%)', color: '#4d0000', display: 'flex'"));
assert.equal(calcolatrice.split("background: 'transparent',\n            color: '#666',\n            border: '2px dashed #8f8f8f'").length - 1, 2);
assert.ok(calcolatrice.includes("const lettera = { color: '#4d0000', fontWeight: 800 }"));
assert.equal(calcolatrice.split('<ValoriTotali valori={totalePasto} />').length - 1, 2);

// Calcolatrice: al posto del vecchio REPORT GENERALE in basso c'è
// SALVA DIARIO SU DATA identico al Generatore (stesso tasto e stesso
// PopupSalvaDiario unico); REPORT solo, basso e adattato al contenuto,
// nel TOTALE GIORNATA tra titolo e Na/K, stessa funzione report.
const tastoSalvaData = '<button type="button" data-bounce="1" className="btn secondario" style={{ flex: 1, fontSize: 12, padding: \'10px 4px\' }} onClick={() => setModoDiarioCorrente(\'DATA\')}>SALVA DIARIO<br />SU DATA</button>';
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
assert.ok(calcolatrice.includes("onClick={() => setReportAperto(true)} style={{ flex: '0 0 auto', width: 'auto'"));
assert.ok(calcolatrice.includes("borderRadius: 7, padding: '2px 8px', fontWeight: 700, fontSize: 10.5, lineHeight: 1"));
assert.equal(calcolatrice.split('setReportAperto(true)').length - 1, 1, 'un solo tasto report, nessuna vecchia posizione');

console.log('test-virgola-decimale-e-totali ok');
