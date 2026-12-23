// Punto 21 audit anomalie 2026-12-23 (approvato da Vincenzo):
// date con un solo formattatore (lib/date-orari.js) e una sola
// regola per tipo: solo data gg-mm-aaaa, data e ora
// gg-mm-aaaa · hh:mm, calendari mese/giorno per esteso con anno.
// Chat e pesi inviati con anno e senza secondi; andamento peso
// con trattini; macro feedback nuovi registrano e mostrano
// s{n} · gg-mm-aaaa · hh:mm, i vecchi restano solo con la
// settimana (data mai inventata). Vecchie formule eliminate.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import {
  formattaData, formattaDataOra, formattaGiornoEsteso, formattaMeseAnno,
} from '../lib/date-orari.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
function fileSorgente(dir) {
  return readdirSync(new URL(dir, radice)).flatMap((nome) => {
    const percorso = `${dir}/${nome}`;
    if (statSync(new URL(percorso, radice)).isDirectory()) return fileSorgente(percorso);
    return /\.(js|css)$/.test(nome) ? [percorso] : [];
  });
}
const sorgenti = ['app', 'components', 'lib'].flatMap(fileSorgente);
assert.ok(sorgenti.length > 50, 'scansione su tutta l’app');

// Formattatore unico: valori esatti.
assert.equal(formattaData('2026-12-23'), '23-12-2026', 'solo data gg-mm-aaaa');
assert.equal(formattaData('2028-02-29'), '29-02-2028', '29 febbraio bisestile');
assert.equal(formattaData('2027-02-29'), '', 'data inesistente mai mostrata');
assert.equal(formattaData('2026-02-31'), '', '31 febbraio mai mostrato');
assert.equal(formattaData('23/12/2026'), '23-12-2026', 'vecchia barra normalizzata');
assert.equal(formattaData(''), '');
assert.equal(formattaData(null), '');
assert.equal(formattaData('testo'), '', 'valore non data mai mostrato grezzo');
const locale = new Date(2026, 11, 23, 10, 52, 17);
assert.equal(formattaData(locale), '23-12-2026', 'Date solo data');
assert.equal(formattaDataOra(locale), '23-12-2026 · 10:52', 'data e ora, niente secondi');
assert.equal(formattaDataOra('2026-12-23T10:52:17'), '23-12-2026 · 10:52', 'timestamp senza secondi');
assert.equal(formattaDataOra('2026-12-23'), '', 'senza ora registrata niente data-ora');
assert.equal(formattaDataOra(''), '');
assert.equal(formattaDataOra(undefined), '', 'vecchio macro feedback senza data');
assert.equal(formattaMeseAnno('2026-12-01'), 'Dicembre 2026', 'titolo mese calendario');
assert.equal(formattaMeseAnno(locale), 'Dicembre 2026');
assert.equal(formattaGiornoEsteso('2026-12-23'), 'Mercoledì 23 dicembre 2026', 'giorno esteso con anno');
assert.equal(formattaGiornoEsteso('2027-02-29'), '', 'giorno inesistente mai mostrato');

// Nessuna vecchia formula di visualizzazione fuori dal formattatore.
for (const percorso of sorgenti) {
  const testo = leggi(percorso);
  assert.ok(!testo.includes('toLocaleDateString'), `${percorso}: niente toLocaleDateString`);
  assert.ok(!/new Date\([^)]*\)\.toLocaleString/.test(testo), `${percorso}: niente data dal formato del telefono`);
  assert.ok(!testo.includes("split('-').reverse()"), `${percorso}: niente inversione data a mano`);
  if (percorso !== 'lib/date-orari.js') {
    assert.ok(!/function formattaData\(/.test(testo), `${percorso}: formattaData definita solo nel formattatore unico`);
    assert.ok(!/function formattaDataOra\(/.test(testo), `${percorso}: formattaDataOra definita solo nel formattatore unico`);
    assert.ok(!testo.includes("'Gennaio'"), `${percorso}: nomi mese solo nel formattatore unico`);
  }
}

// Migrazioni, posto per posto.
const chat = leggi('components/ChatUnica.js');
assert.ok(chat.includes('{formattaDataOra(data)}'), 'chat gg-mm-aaaa · hh:mm');

const coach = leggi('app/coach/page.js');
assert.ok(coach.includes('<strong>{formattaDataOra(k.created_at)}</strong>'), 'pesi inviati come la chat, senza secondi');
assert.ok(coach.includes("formattaDataOra(f.dataOra) ? ` · ${formattaDataOra(f.dataOra)}` : ''"), 'macro feedback pannello s{n} · data · ora, vecchi solo settimana');

const cliente = leggi('app/cliente/page.js');
assert.ok(cliente.includes('{formattaDataUnica(p.data)}'), 'andamento peso gg-mm-aaaa');
assert.ok(cliente.includes('formattaDataUnica(punti[0].data)'), 'asse grafico data completa');
assert.ok(!cliente.includes('const fmtData'), 'vecchia data corta grafico eliminata');

const calendarioCoach = leggi('components/CalendarioCoach.js');
assert.ok(calendarioCoach.includes('const titoloGiorno = formattaGiornoEsteso;'), 'giorno COACH esteso con anno');
assert.ok(calendarioCoach.includes('formattaMeseAnno(isoDaDataUnica(new Date(meseVista.anno, meseVista.mese, 1)))'), 'mese COACH dal formattatore unico');
assert.ok(!calendarioCoach.includes('const MESI'), 'vecchia lista mesi COACH eliminata');

const giornate = leggi('components/GiornateSalvate.js');
assert.ok(giornate.includes('titolo={formattaMeseAnno(mese)}'), 'Salva diario mese anno unico');
assert.ok(giornate.includes('formattaData(conferma)'), 'Salva diario oggi gg-mm-aaaa');
assert.ok(giornate.includes('formattaData(dataPronta)'), 'Salva diario data gg-mm-aaaa');

const calcolatrice = leggi('components/CalcolatriceMacro.js');
assert.ok(calcolatrice.includes('const meseAnno = formattaMeseAnno(dataCorrente);'), 'striscia date mese anno unico');
assert.ok(calcolatrice.includes('const meseCalendarioTesto = formattaMeseAnno(meseCalendarioData);'), 'calendario macro mese anno unico');

// Macro feedback nuovi: dataOra registrata cliente ed editor,
// mostrata nelle note; vecchi senza dataOra restano sett{n}.
const schedaCliente = leggi('app/cliente/scheda/[id]/page.js');
assert.ok(schedaCliente.includes('{ id, settimana, testo, dataOra: new Date().toISOString() }'), 'cliente registra dataOra feedback');
const editor = leggi('components/SchedaEditor.js');
assert.ok(editor.includes('{ settimana, testo, dataOra: new Date().toISOString() }'), 'editor registra dataOra feedback');
const note = leggi('components/NoteGenerali.js');
assert.ok(note.includes('conFame && formattaDataOra(n?.dataOra)'), 'note feedback mostrano data solo se registrata');

// Scheda/programmazione/prossimo check e promemoria: stessa
// regola, definita una volta sola.
const scheda = leggi('lib/scheda.js');
assert.ok(scheda.includes("export { formattaData } from './date-orari.js';"), 'scheda re-export dal formattatore unico');
const promemoria = leggi('lib/promemoria-check-testo.js');
assert.ok(promemoria.includes('export const formattaDataCheck = formattaData;'), 'promemoria check stessa data unica');

console.log('test-punto21-date: ok');
