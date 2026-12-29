// Unico ordine Dati 2026-12-24: editor/cliente/pop-up D uguali,
// unità fisse, B.M.I. automatico + range 2 righe, BIA manuale
// bilancia esterna con Massa magra automatica, audit Punti
// 1,5,6,7,8,9,10,11 (2,3,4 rifiutati: nessuna scritta metodo,
// B.M.I. non autonomo). Correzione 2026-12-24: nel riquadro
// Massa grassa in alto al posto di Massa magra % e BMI-RANGE
// in basso nel riquadro; MASSAGRASSA-RANGE M/F in fondo alla
// sezione BIA, sotto tutti i valori. Entrambe scorrevoli piccole.
// Data di nascita
// da sola in riga sopra in editor e visualizzazione cliente,
// campo data iOS contenuto nel riquadro senza sovrapporsi;
// sotto Età · Sesso e Altezza · Peso.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  BIA_CAMPI, BIA_CAMPI_CLIENTE, BIA_LABEL, BIA_UNITA, CIRCONFERENZE_LABEL, PLICHE, PLICHE_LABEL,
  calcolaBMI, calcolaEta, jacksonPollock, massaMagraBIA,
} from '../lib/scheda.js';
import { formattaNumeroEsatto } from '../lib/numeri-non-negativi.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const editor = leggi('components/SchedaEditor.js');
const vista = leggi('components/SchedaView.js');
const dati = leggi('components/DatiScheda.js');
const css = leggi('app/globals.css');

assert.deepEqual(PLICHE, ['tricipite', 'sottoscapolare', 'petto', 'ascella', 'sovrailiaca', 'addome', 'coscia']);
assert.deepEqual(PLICHE.map((k) => PLICHE_LABEL[k]),
  ['Tricipitale', 'Sottoscapolare', 'Pettorale', 'Ascellare', 'Sovrailiaca', 'Addominale', 'Mediana coscia']);
assert.equal(CIRCONFERENZE_LABEL.braccioRilassato, 'Braccio rilassato');
assert.equal(CIRCONFERENZE_LABEL.braccioContratto, 'Braccio contratto');
assert.deepEqual(BIA_CAMPI, ['fm', 'lbm', 'acqua', 'densitaOssea', 'bmr', 'etaMetabolica', 'grassoViscerale']);
assert.deepEqual(BIA_CAMPI.map((k) => BIA_LABEL[k]),
  ['Massa grassa', 'Massa magra', 'Acqua totale', 'Massa ossea', 'Metabolismo basale (BMR)', 'Età metabolica', 'Grasso viscerale']);
assert.deepEqual(BIA_CAMPI.map((k) => BIA_UNITA[k]), ['%', 'kg', '%', 'kg', 'kcal', 'anni', '']);
// Solo visualizzazione cliente: BMR ultimo a riga intera.
assert.deepEqual(BIA_CAMPI_CLIENTE, ['fm', 'lbm', 'acqua', 'densitaOssea', 'etaMetabolica', 'grassoViscerale', 'bmr']);

// Calcoli: B.M.I. 82,5 / 1,78^2 = 26,0; Massa magra BIA da fm manuale.
assert.equal(Math.round(calcolaBMI('82,5', '178') * 10) / 10, 26);
assert.equal(calcolaBMI('82,5', ''), null);
assert.equal(Math.round(massaMagraBIA('82,5', '11,3') * 10) / 10, 73.2);
assert.equal(massaMagraBIA('', '11,3'), null);
assert.equal(massaMagraBIA('82,5', ''), null);
// Età pop-up D alla data precedente.
assert.equal(calcolaEta('1990-12-25', '2026-12-24'), 35);
assert.equal(calcolaEta('1990-12-25', '2026-12-25'), 36);
// Punto 9 B esatto pulito.
assert.equal(formattaNumeroEsatto('82.55'), '82,55');
assert.equal(formattaNumeroEsatto('178.0'), '178');
assert.equal(formattaNumeroEsatto('10,50'), '10,5');
assert.equal(formattaNumeroEsatto('34,00'), '34');
// Jackson-Pollock invariato con nuovo ordine chiavi.
const jp = jacksonPollock(Object.fromEntries(PLICHE.map((k) => [k, '10,5'])), 'Uomo', 30, '80,5');
assert.equal(jp.somma, 73.5);

// Editor: pallini accanto Età, niente SceltaDue, unità nei campi,
// BIA automatica, macro g, Kcal solo numero.
assert.ok(editor.includes('sesso-pallini-editor') && !editor.includes('SceltaDue'));
assert.ok(editor.indexOf("etichetta: 'Età'") < editor.indexOf('sesso-pallini-editor')
  && editor.indexOf('sesso-pallini-editor') < editor.indexOf("etichetta: 'Altezza'"), 'editor: Sesso accanto Età, prima di Altezza · Peso');
assert.ok(editor.includes('massaMagraBIA') && editor.includes("automatica: true"));
assert.ok(editor.includes('pulisciAllUscita'));
assert.equal((editor.match(/<span className="unita-fissa" aria-hidden="true">g<\/span>/g) || []).length, 3);
assert.ok(editor.includes('<th>Kcal</th>') && editor.includes('Kcal e macronutrienti'));

// Cliente + pop-up D stesso componente; D senza range, età precedente.
assert.ok(vista.includes('<DatiSchedaCliente dati={dati} visualizzazioneCliente={visualizzazioneCliente} />'));
assert.ok(dati.includes('visualizzazioneCliente ? BIA_CAMPI_CLIENTE : BIA_CAMPI'));
const paginaCliente = leggi('app/cliente/scheda/[id]/page.js');
const paginaCoach = leggi('app/coach/scheda/[id]/page.js');
assert.ok(paginaCliente.includes('senzaIntestazione visualizzazioneCliente'));
assert.ok(paginaCoach.includes('<SchedaView dati={dati} senzaIntestazione visualizzazioneCliente settimaneSelezionate={settimaneSelezionate} onSettimaneSelezionateChange={setSettimaneSelezionate} />'), 'anteprima cliente editor come visione cliente vera: BMR ultimo, stessa settimana di editor/PDF');
assert.ok(editor.includes('BIA_CAMPI.map'), 'editor invariato: ordine BIA originale');
assert.ok(vista.includes('conRange={false} dataRiferimentoEta={d.dataScheda}'));
assert.ok(vista.includes('macroConGrammi'));
assert.ok(dati.includes('Massa grassa: <strong className="numero-massa-grassa-percentuale">') && !dati.includes('Massa grassa %:'), 'etichetta Massa grassa senza % nel nome, % resta unità del valore');
assert.ok(dati.includes('formattaNumero(jp.perc, 1, 1)') && !dati.includes('100 - jp.perc'), 'Massa grassa diretta, vecchia Massa magra % eliminata');
assert.ok(!dati.includes('Massa magra %') && !css.includes('numero-massa-magra-percentuale'), 'vecchia regola Massa magra % eliminata');
assert.ok(dati.includes('BMI-RANGE:') && dati.includes('≥40,0 obesità III'));
assert.ok(!dati.includes('B.M.I.-range') && !css.includes('B.M.I.-range') && !editor.includes('B.M.I.-range'), 'vecchia etichetta B.M.I.-range eliminata');
const rangeM = 'MASSAGRASSA-RANGE (M): <8% Atleta · 8–14% Fitness · 14–18% Normale · 18–24% Alta · >24% Elevata';
const rangeF = 'MASSAGRASSA-RANGE (F): <14% Atleta · 14–18% Fitness · 18–24% Normale · 24–33% Alta · >33% Elevata';
assert.ok(dati.includes(rangeM), 'testo esatto MASSAGRASSA-RANGE M, % attaccato a ogni range');
assert.ok(dati.includes(rangeF), 'testo esatto MASSAGRASSA-RANGE F, % attaccato a ogni range');
assert.ok(dati.includes("sesso === 'Donna' || sesso === 'F'"), 'separazione M/F dal sesso scheda, legacy non-F come Uomo');
assert.ok(editor.includes('<RiquadroPlicometria jp={jp} bmi={bmi} />'), 'riquadro plicometria senza MASSAGRASSA-RANGE');
assert.ok(dati.includes('<RiquadroPlicometria jp={jp} bmi={bmi} conRange={conRange} />'), 'cliente/anteprima/pop-up D stesso riquadro');
assert.ok(editor.includes('<RigaMassaGrassaRange sesso={dati.sesso} />'), 'editor passa il sesso mostrato in Anagrafica: cambio pallini aggiorna la riga BIA');
assert.ok(editor.indexOf('BIA_CAMPI.map') < editor.indexOf('<RigaMassaGrassaRange sesso={dati.sesso} />')
  && editor.indexOf('<RigaMassaGrassaRange sesso={dati.sesso} />') < editor.indexOf('{/* 2. Kcal e macro */}'),
  'editor: MASSAGRASSA-RANGE sotto tutti i valori BIA');
assert.ok(dati.includes('{conRange && <RigaMassaGrassaRange sesso={dati.sesso} />}'), 'cliente/anteprima riga BIA, pop-up D senza ripetizione');
assert.ok(dati.indexOf('visualizzazioneCliente ? BIA_CAMPI_CLIENTE : BIA_CAMPI') < dati.indexOf('{conRange && <RigaMassaGrassaRange'),
  'cliente/anteprima: MASSAGRASSA-RANGE sotto tutti i valori BIA, BMR ultimo incluso');
const riquadro = dati.slice(dati.indexOf('export function RiquadroPlicometria('), dati.indexOf('function valoreBIA'));
const ordineRiquadro = ['numero-massa-grassa-percentuale', 'Massa grassa: <strong>{formattaNumero(jp.fm', 'Somma 7 pliche', 'BMI-RANGE:'].map((ago) => riquadro.indexOf(ago));
assert.ok(ordineRiquadro.every((pos, i) => pos >= 0 && (i === 0 || pos > ordineRiquadro[i - 1])), 'ordine riquadro: % Massa grassa, masse kg, B.M.I./Somma, BMI-RANGE');
assert.ok(!riquadro.includes('MASSAGRASSA-RANGE') && !riquadro.includes('testoMassaGrassaRange'), 'MASSAGRASSA-RANGE assente dal riquadro plicometria');
assert.equal((riquadro.match(/<TestoScorrevole className="riga-range riga-range-bordeaux">/g) || []).length, 1, 'nel riquadro resta solo BMI-RANGE');
assert.equal((dati.match(/<TestoScorrevole className="riga-range /g) || []).length, 2, 'due sole righe range, stesso TestoScorrevole/.riga-range');
assert.ok(riquadro.includes('{conRange && bmi != null && ('), 'BMI-RANGE escluso dal pop-up D con conRange=false');
assert.ok(!dati.includes('RISULTATO PLICOMETRIA'));
assert.equal((riquadro.match(/Massa grassa: <strong className="numero-massa-grassa-percentuale">/g) || []).length, 1, 'una sola Massa grassa grande nel riquadro');
assert.ok(dati.includes('Calcolo in attesa del sesso'), 'senza sesso calcolo fermo a —');
assert.ok(dati.includes("etichetta=\"Sesso\"") && dati.includes('sessoLettera'));
assert.ok(dati.includes("interaRiga={k === 'bmr'}"));
for (const titolo of ['ANAGRAFICA', 'PLICOMETRIA', 'CIRCONFERENZE', 'BIA']) {
  assert.ok(dati.includes(`>${titolo}</h3>`), titolo);
}
assert.ok(!dati.includes('BIA (bioimpedenza)') && !editor.includes('BIA (bioimpedenza)'));

// CSS: una griglia, un riquadro, basi in linea, vecchie regole via.
assert.ok(css.includes('.griglia-dati { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));'));
assert.ok(!css.includes('campo-dati-data-nascita') && !editor.includes('campo-dati-data-nascita') && !dati.includes('campo-dati-data-nascita'), 'vecchia classe Data di nascita eliminata');
assert.ok(editor.includes('<div className="campo-dati-editor campo-dati-intera-riga"><label>Data di nascita</label>'), 'editor: Data di nascita da sola in riga sopra');
assert.ok(dati.includes('<div className="campo-dati campo-dati-intera-riga">'), 'cliente/pop-up D: Data di nascita da sola in riga sopra');
assert.ok(css.includes('.campo-dati-intera-riga { grid-column: 1 / -1; }'), 'unica regola riga intera esistente riusata');
for (const sorgente of [editor, dati]) {
  const anagrafica = sorgente.slice(sorgente.indexOf('ANAGRAFICA'));
  const ordine = ['Data di nascita', 'Età', 'Sesso', 'Altezza', 'Peso'].map((nome) => anagrafica.indexOf(nome));
  assert.ok(ordine.every((pos, i) => pos >= 0 && (i === 0 || pos > ordine[i - 1])), 'ordine Anagrafica: Data di nascita, Età, Sesso, Altezza, Peso');
}
assert.ok(css.includes('.scheda-editor .griglia-dati input { font-size: 12.5px; min-height: 30px; padding: 3px 6px; min-width: 0; max-width: 100%; }'), 'barre Dati contenute nella colonna');
assert.ok(css.includes('.scheda-editor input[type="date"] { -webkit-appearance: none; appearance: none; min-width: 0; max-width: 100%; }'), 'unica regola campi data editor: larghezza minima iOS contenuta');
assert.ok(!css.includes('.griglia-cliente-data-editor input[type="date"]') && !css.includes('.griglia-prossimo-check-editor input[type="date"]'), 'vecchie regole data separate eliminate');
assert.ok(!editor.includes("style={{ width: '100%' }} value={dataValidaOvuota(dati.anagrafica?.dataNascita)}"), 'Data di nascita senza larghezza inline duplicata');
assert.ok(css.includes('.riga-riquadro-plicometria { display: flex; align-items: baseline;'));
assert.ok(css.includes('.riga-range, .riga-range * { font-size: 8px;'), 'righe range 8px anche nel testo interno, uguali editor/cliente/anteprima');
assert.ok(css.includes('.riga-range-bordeaux, .riga-range-bordeaux * { color: var(--grigio-testo-secondario); }'), 'BMI-RANGE #D8D8D8 su bordeaux');
assert.ok(css.includes('.riga-range-bia, .riga-range-bia * { color: var(--grigio-testo-secondario); }'), 'MASSAGRASSA-RANGE #555 su fondo chiaro BIA');
assert.ok(!css.includes('.bmi-range') && !dati.includes('bmi-range') && !editor.includes('bmi-range'), 'vecchia classe bmi-range eliminata');
for (const vecchia of ['griglia-anagrafica-editor', 'griglia-compatta-editor', 'sesso-plicometria-editor', 'risultato-jp-editor', '.anagrafica {']) {
  assert.ok(!css.includes(vecchia), `vecchia regola eliminata: ${vecchia}`);
}
console.log('test-dati-plicometria-bia-unico-ordine: OK');
