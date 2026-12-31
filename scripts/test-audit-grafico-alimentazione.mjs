// Audit grafico 2026-12-22, punti A11-A24 area Alimentazione
// approvati da Vincenzo: componenti/token unici in
// components/alimentazione-ui.js, vecchie regole locali sostituite
// (niente override/doppioni), grigi rimappati ai 4 ruoli
// #555/#888/#D8D8D8/#F2F2F2 con eccezioni #b4b4b4 bordo
// pasto/totale/campo e stop argento. Intoccabili: precisione
// Generatore, box barcode piccolo, giornate salvate, spuntini
// extra, Totale pasto, bottoni aggiungi trasparenti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const ui = leggi('components/alimentazione-ui.js');
const generatore = leggi('components/GeneratoreUnico.js');
const calcolatrice = leggi('components/GeneratoreUnico.js');
const giornate = leggi('components/GiornateSalvate.js');
const database = leggi('components/DatabaseAlimenti.js');
const report = leggi('components/ReportGenerale.js');
const cercaWeb = leggi('components/CercaSulWeb.js');
const barcode = leggi('components/CodiceABarre.js');
const confermaWeb = leggi('components/ConfermaAlimentoWeb.js');
const tastoAggiungi = leggi('components/TastoAggiungi.js');
const campoRicerca = leggi('components/CampoRicerca.js');
const area = [generatore, calcolatrice, giornate, database, report, cercaWeb, barcode, confermaWeb];

// Gradienti: riferimento unico in lib/gradiente-bordeaux.js,
// nessun fallback letterale duplicato.
assert.ok(ui.includes("GRADIENTE_ARGENTO, GRADIENTE_BORDEAUX, GRADIENTE_BORDEAUX_VERTICALE } from '../lib/gradiente-bordeaux'"), 'gradienti dal riferimento unico');
assert.ok(!ui.includes('var(--gradiente-argento,'), 'vecchio fallback argento eliminato');
assert.ok(ui.includes("BORDO = 'var(--bordo)'"), '--bordo senza fallback duplicato');

// A11: riquadro sezione bordeaux 2px, contorno pasto grigio 2px.
assert.ok(ui.includes('border: `2px solid ${BORDEAUX}`'), 'A11 sezione bordeaux 2px');
for (const [nome, codice] of [['Generatore', generatore], ['Calcolatrice', calcolatrice], ['Report', report]]) {
  assert.ok(codice.includes('<SezioneAlimentazione'), `A11 ${nome} sezione unica`);
}
assert.ok(giornate.includes('className="giornate-salvate tendina-pillola-riquadro"'), 'A11 Giornate contenitore unico pillola-riquadro');
assert.ok(leggi('app/globals.css').includes('.pasto-generatore { --radius-tendina-chiusa: 20px; --radius-tendina-aperta: 8px; border: 2px solid #b4b4b4;'), 'A11 pasto grigio 2px pillola-riquadro');
assert.ok(database.includes('border: `2px solid ${BORDO_PASTO}`'), 'A11 card Database bordo coerente');
assert.ok(!generatore.includes("border: '1px solid #b4b4b4', borderRadius: 10"), 'A11 vecchio contorno pasto 1px Generatore eliminato');
assert.ok(!calcolatrice.includes("border: '2px solid #b4b4b4'"), 'A11 vecchio riquadro Calcolatrice grigio eliminato');

// A12: IntestazionePasto unica argento 14/800, integrata nel contenitore pillola-riquadro.
assert.ok(ui.includes('background: GRADIENTE_ARGENTO') && ui.includes("textTransform: 'uppercase'"), 'A12 intestazione argento stampatello');
assert.ok(calcolatrice.includes('totale={<span') && !calcolatrice.includes('totale={!aperto'), 'A12 totale a fianco nome aperto e chiuso');
assert.ok(ui.includes('aria-expanded={aperto}'), 'A12 tendina aria-expanded');

// A13: lettere KCPG bordeaux 800 solo totali, box radius 8, scarto #888.
assert.ok(ui.includes('const lettera = { color: BORDEAUX, fontWeight: 800 }'), 'A13 lettere totali bordeaux 800');
assert.ok(giornate.includes('<ValoriKCPG valori={giornata.totali}'), 'A13 Giornate totali KCPG');
assert.ok(generatore.includes("color: '#D8D8D8', fontSize: 11, marginTop: 6") && generatore.includes('Scarto: K'), 'scarto grigio chiaro su bordeaux in AUTOMATICO');
assert.ok(ui.includes('borderRadius: 8,\n  padding: 9,'), 'A13 box totali radius 8');

// A14: RigaMacro pillola radius unico, bordo 1px sempre, inset 5px,
// aria-pressed, lettere nere.
assert.ok(ui.includes("borderRadius: 'var(--radius-tasto)',\n        padding: '6px 9px',\n        minHeight: 38,"), 'A14 RigaMacro pillola stessa altezza/spazi');
assert.ok(ui.includes('boxShadow: selezionata ? `inset 0 0 0 5px ${BORDEAUX}`'), 'A14 selezionata inset 5px');
assert.ok(ui.includes('aria-pressed={selezionata}'), 'A14 aria-pressed');
assert.ok(!generatore.includes('6px solid') && !calcolatrice.includes('6px solid'), 'A14 vecchio bordo 6px eliminato');
assert.ok(generatore.includes('<RigaMacro') && calcolatrice.includes('<RigaMacro'), 'A14 RigaMacro entrambe');

// A15/A16/A24: CalendarioCliente unico, scocca argento, chevron 32.
assert.ok(giornate.includes('<CalendarioCliente') && calcolatrice.includes('<CalendarioCliente'), 'A15 calendario unico varianti');
assert.ok(!giornate.includes('radial-gradient') && !calcolatrice.includes('radial-gradient'), 'A16 radiale calendario sostituito');
assert.ok(ui.includes('export function FrecciaNavigazione') && ui.includes('width: 32'), 'A24 chevron nudo area 32');
assert.ok(calcolatrice.includes('ariaLabel="Settimana precedente"'), 'A24 frecce settimana');
assert.ok(giornate.includes('frecceNelTitolo'), 'A15 frecce Salva DATA sopra riga titolo');
assert.ok(calcolatrice.includes('testoChiusura="Chiudi"') && giornate.includes('testoChiusura="Annulla"'), 'A15 Chiudi/Annulla bianchi');
assert.ok(!calcolatrice.includes('Cerca data') && calcolatrice.includes('Giornata compilata'), 'A15 ricerca data eliminata, legenda Calcolatrice resta');
assert.ok(giornate.includes('useSwipeMese(cambiaMese)') && calcolatrice.includes('iniziaSlideCalendario'), 'A15 swipe invariati');

// A17: btn-azione h44 pillola padding 10x4 font 12; REPORT pillola;
// DATABASE h44; aggiungi dashed bassi non h44.
assert.ok(ui.includes("height: 44,\n  borderRadius: 'var(--radius-tasto)',\n  padding: '10px 4px',\n  fontSize: 12,"), 'A17 btn-azione unico');
assert.ok(calcolatrice.includes("borderRadius: 'var(--radius-tasto)', padding: '2px 8px'"), 'A17 REPORT basso pillola');
assert.ok(database.includes('variante="argento"'), 'A17 DATABASE ALIMENTI btn-azione');
assert.ok(ui.includes('argento: { background: GRADIENTE_ARGENTO, color: BORDEAUX, border: `1px solid ${BORDO_PASTO}` }'), 'A17 DATABASE ALIMENTI contorno grigio di sistema #b4b4b4');
assert.ok(!ui.includes("argento: { background: GRADIENTE_ARGENTO, color: BORDEAUX, border: '1px solid #fff' }"), 'A17 vecchio contorno bianco DATABASE ALIMENTI eliminato');
assert.equal(calcolatrice.split('variante="grigio"').length - 1, 2, 'Punto 11 pasto/crea alimento grigi');
assert.ok(tastoAggiungi.includes('height: 30,\n  minHeight: 30,'), 'Punto 11 aggiungi h30 non h44');
assert.ok(!ui.includes('stileBtnAggiungi'), 'vecchio token aggiungi eliminato');

// A18: campo unico h31 font13 padding 2x8 bordo #b4b4b4 radius 6.
assert.ok(ui.includes("height: 31,\n  fontSize: 13,\n  padding: '2px 8px',"), 'A18 campo unico');
assert.ok(ui.includes('border: `1px solid ${BORDO_PASTO}`'), 'A18 bordo campo #b4b4b4');
assert.ok(campoRicerca.includes('paddingRight: conIconaDestra ? 66 : 30') && generatore.includes('conIconaDestra') && calcolatrice.includes('conIconaDestra'), 'Punto 12/5: padding destro x + lente nel campo unico');
assert.ok(!calcolatrice.includes('ricercaData') && !ui.includes('ricerca data'), 'A18 ricerca data eliminata anche dai commenti');

// A19/A23: RigaAlimento/Suggerimento unici, barra bordeaux tutti,
// badge CREATO solo creati con lookup anche Generatore/Calcolatrice.
assert.ok(ui.includes('export function RigaAlimento') && ui.includes('export function SuggerimentoAlimento'), 'A19 componenti unici');
assert.ok(ui.includes("textOverflow: 'ellipsis'"), 'A19 ellipsis');
assert.ok(generatore.includes('nomiCreati.has(') && calcolatrice.includes('nomiCreati.has('), 'A23 lookup creati Generatore e Calcolatrice');
assert.ok(ui.includes('<BadgeEtichetta>CREATO</BadgeEtichetta>'), 'A23 badge CREATO etichetta unica');
assert.ok(database.includes('<BadgeEtichetta>CREATO</BadgeEtichetta>'), 'A23 badge card Database');
assert.ok(ui.includes('border: fissato ? `2px solid ${BORDEAUX}` : `1px solid ${BORDO_PASTO}`'), 'grammi fissato bordeaux, libero grigio');
assert.ok(ui.includes("GRADIENTE_ALIMENTO = 'linear-gradient(90deg,#4d0000 0,#4d0000 3px,#bebebe 3px,transparent 33%,transparent 100%)'"), 'alimenti striscia sottile grigio primo terzo trasparente due terzi');
assert.ok(!ui.includes('#bebebe 3px,#fff 33%'), 'alimenti niente bianco nel fondo riga');
assert.ok(ui.includes("background: '#fff',\n        color: '#000',\n        border: fissato"), 'solo riquadro grammi bianco pieno');
assert.ok(ui.includes("color: fissato ? BORDEAUX : '#000'"), 'macro neri, solo fissato bordeaux');
assert.ok(generatore.includes('fissato={!!alimento.fissato}'), 'Generatore FIX contorno/macro bordeaux in MANUALE e AUTOMATICO');
assert.ok(database.includes('...stileFondoAlimento') && calcolatrice.includes('...stileFondoAlimento'), 'Database e Crea alimenti chiari');
assert.ok(ui.includes("backgroundOrigin: 'border-box'") && ui.includes("backgroundClip: 'border-box'") && ui.includes("backgroundSize: '100% 100%'") && ui.includes("backgroundRepeat: 'no-repeat'"), 'fondo alimento senza ripetizione: niente frammento striscia a destra');
assert.ok(calcolatrice.includes('data-bounce="1" onClick={() => setReportAperto(true)}'), 'bounce REPORT');
assert.ok(calcolatrice.includes('useEffettoLayout(() => {') && calcolatrice.includes('niente flash Colazione'), 'stato Calcolatrice prima del paint, niente flash');
assert.ok(calcolatrice.includes("background: 'linear-gradient(90deg,#D8D8D8 0%,#fff 100%)'"), 'mini-barra totale grigio chiaro sfuma bianco su bordeaux');
assert.ok(calcolatrice.includes('-1px 0 0 #888') && calcolatrice.includes('+{Math.round(eccesso)}'), 'oltre limite numero scontornato #888 e pillola eccesso');
assert.ok(!calcolatrice.includes('function BarraTarget'), 'vecchia barra target orizzontale eliminata');

// A20: token ×/matita. Punto 20: la × vive nel componente
// unico TastoX (riga 15, chiusura calendario 20 dichiarata).
// TastoMod resta solo per gli alimenti creati nel Database:
// nelle Giornate salvate MOD e eliminato, CARICA sta a destra
// al suo posto prima della X.
const tastoX = readFileSync(new URL('../components/TastoX.js', import.meta.url), 'utf8');
assert.ok(tastoX.includes('riga: 15') && tastoX.includes('chiusura: 20'), 'A20/Punto 20 × riga 15 chiusura 20');
assert.ok(ui.includes('export function TastoMod') && ui.includes('export function TastoMatita'), 'A20 MOD Database/matita unici');
assert.ok(giornate.includes('<TastoMatita') && !giornate.includes('<TastoMod') && giornate.includes('<TastoX'), 'Giornate: niente MOD, matita e X');
assert.ok(giornate.indexOf('<TastoMatita') < giornate.indexOf('<TastoUploadCarica') && giornate.indexOf('<TastoUploadCarica') < giornate.indexOf('<TastoX'), 'riga titolo: matita, CARICA a destra, X');
assert.ok(giornate.includes("style={{ marginLeft: 'auto', width: 34 }}"), 'CARICA spinto a destra al posto di MOD');
// Matita 20px grigia #555, box 1em centrato: in linea al
// centro della riga, mai spostata verso il basso.
const matita = ui.slice(ui.indexOf('export function TastoMatita'));
assert.ok(matita.includes('color: GRIGIO_SCURO') && ui.includes("export const GRIGIO_SCURO = '#555'"), 'matita grigia #555');
assert.ok(matita.includes('fontSize: 20') && matita.includes("width: '1em'") && matita.includes("height: '1em'"), 'matita 20px box 1em');
assert.ok(matita.includes("display: 'inline-flex'") && matita.includes("alignItems: 'center'") && matita.includes("justifyContent: 'center'"), 'matita glifo centrato nel box');
const rigaTitolo = giornate.slice(giornate.indexOf('Riga titolo:'), giornate.indexOf('lineHeight: 1.15'));
assert.ok(rigaTitolo.includes("alignItems: 'center', lineHeight: 1") && !/marginTop: \d/.test(rigaTitolo), 'riga titolo centrata, nessun marginTop che sposta in basso');

// A21: OverlayPagina unico argento anche Crea, aria-expanded trigger.
assert.ok(ui.includes('export function OverlayPagina'), 'A21 overlay unico');
assert.equal(calcolatrice.split('<OverlayPagina').length - 1, 2, 'A21 Report e Crea overlay unico');
assert.ok(database.includes('<OverlayPagina'), 'A21 Database overlay unico');
assert.ok(!calcolatrice.includes("background: '#fff' }}>"), 'A21 Crea bianco piatto sostituito');
assert.ok(database.includes('aria-expanded={aperto}') && calcolatrice.includes('aria-expanded={reportAperto}') && calcolatrice.includes('aria-expanded={creaAperto}'), 'A21 aria-expanded trigger');

// A22: PannelloEsterno #F2F2F2, risultati bianchi radius 6,
// margine barcode unico 5, sola-lettura bianca radius 6, trigger .55.
assert.ok(ui.includes('export function PannelloEsterno') && ui.includes('background: GRIGIO_FONDO'), 'A22 pannello #F2F2F2');
assert.ok(cercaWeb.includes('<PannelloEsterno>') && barcode.includes('<PannelloEsterno>'), 'A22 pannello cerca web e barcode');
assert.ok(!barcode.includes('marginTop: 5 }}>\n      {aperto'), 'A22 margine barcode unico, niente doppio');
assert.ok(confermaWeb.includes("background: '#fff'") && confermaWeb.includes('borderRadius: 6'), 'A22 sola-lettura bianca radius 6');
assert.ok(cercaWeb.includes('disabled={caricamento}') && !cercaWeb.includes('opacity: caricamento'), 'A22/punto 14 trigger disabilitato, opacita .55 dalla regola globale unica');

// A23: RigaNutriente unica densità Report 7x2, 14/12.
assert.ok(ui.includes("padding: '7px 2px'") && ui.includes('fontSize: sottovoce ? 12 : 14'), 'A23 RigaNutriente densità Report');
assert.ok(database.includes('<RigaNutriente') && report.includes('<RigaNutriente'), 'A23 RigaNutriente Database e Report');

// Grigi: niente vecchi grigi fuori ruolo nell'area (eccezioni:
// #b4b4b4 bordo pasto/totale/campo, stop argento in ui, bordeaux).
for (const codice of area) {
  for (const vecchio of ['#666', '#777', '#333', '#444', '#999', '#aaa', '#ccc', '#ddd', '#e6e6e6', '#d9d9d9', '#8f8f8f', '#bebebe', '#e2e2e2']) {
    assert.ok(!codice.includes(vecchio), `grigio fuori ruolo ${vecchio} rimappato`);
  }
  assert.ok(!codice.includes('linear-gradient(90deg,#bebebe'), 'gradiente argento letterale sostituito da var');
}

// Intoccabili.
assert.ok(barcode.includes('qrbox: { width: 240, height: 110 }'), 'barcode box piccolo intatto');
assert.ok(generatore.includes('value={testoCampoNumero(alimento.grammi)}'), 'precisione Generatore grammi esatti');
assert.ok(calcolatrice.includes('nomeSpuntinoExtra'), 'spuntini extra intatti');
assert.ok(!calcolatrice.includes('>Totale pasto</strong>') && calcolatrice.includes('<ValoriKCPG valori={totalePasto} />'), 'Totale pasto solo a fianco nome, riga sotto eliminata');

console.log('test-audit-grafico-alimentazione ok');
