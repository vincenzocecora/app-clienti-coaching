// Alimenti recenti per pasto (Vincenzo 2026-12-30): ogni pasto
// i suoi recenti dal diario, nascosti dietro timer effimero
// 8 punti 13px accanto al barcode (secondo tocco chiude),
// max 8, badge sola
// grammatura (mai "Ultima"), ricerca normale e lente con la
// stessa ultima grammatura, MANUALE selezionata, AUTOMATICO
// parte dall'ultima e ricalcola senza FIX, dose integratori
// invariata, gia presenti esclusi dalla lista recenti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  alimentiRecentiPasto,
  grammiInserimentoAlimento,
  grammiRecentiPasto,
  MAX_RECENTI_PASTO,
} from '../lib/alimenti-recenti.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreUnico.js');
const popup = leggi('components/PopupRisultatiRicerca.js');
const ui = leggi('components/alimentazione-ui.js');
const lampadina = leggi('components/LampadinaIstruzioni.js');

const diario = {
  '2026-12-28': {
    pasti: [
      { nome: 'COLAZIONE', alimenti: [
        { nome: 'Avena', grammi: 50, kcal: 389, c: 66, p: 17, g: 7 },
        { nome: 'Latte', grammi: 200, kcal: 64, c: 5, p: 3, g: 3 },
      ] },
      { nome: 'PRANZO', alimenti: [{ nome: 'Avena', grammi: 999 }] },
    ],
  },
  '2026-12-29': {
    pasti: [
      { nome: 'COLAZIONE', alimenti: [
        { nome: 'Yogurt greco 0%', grammi: 170 },
        { nome: 'Avena', grammi: 60, fissato: true, grammiFissati: 60 },
        { nome: 'Vuoto', grammi: 0 },
        { nome: 'Senza grammi', grammi: '' },
      ] },
      { nome: 'CENA', alimenti: [{ nome: 'Pollo', grammi: 180 }] },
    ],
  },
  'data-non-valida': { pasti: [{ nome: 'COLAZIONE', alimenti: [{ nome: 'Fantasma', grammi: 10 }] }] },
};

// Separati per pasto, ultimo uso in alto, ultima grammatura.
const colazione = alimentiRecentiPasto(diario, 'COLAZIONE');
assert.deepEqual(colazione.map((r) => [r.nome, r.grammi]), [
  ['Avena', 60], ['Yogurt greco 0%', 170], ['Latte', 200],
], 'Colazione: solo suoi recenti, data recente e posizione in alto, ultima grammatura 60 non 50');
assert.equal(alimentiRecentiPasto(diario, 'PRANZO')[0].grammi, 999, 'Pranzo separato: Avena 999 non contamina Colazione');
assert.deepEqual(alimentiRecentiPasto(diario, 'SPUNTINO'), [], 'pasto mai usato: nessun recente');
assert.ok(!colazione.some((r) => r.nome === 'Fantasma'), 'date non ISO ignorate');
assert.ok(!colazione.some((r) => r.nome === 'Vuoto' || r.nome === 'Senza grammi'), 'grammi 0/vuoti non sono un uso');
// Snapshot reinseribile senza FIX del vecchio uso.
assert.equal(colazione[0].alimento.fissato, undefined, 'snapshot senza FIX');
assert.equal(colazione[0].alimento.grammi, undefined, 'snapshot senza grammi vecchi');

// Gia presenti esclusi, limite max 8.
assert.deepEqual(
  alimentiRecentiPasto(diario, 'COLAZIONE', { escludi: ['avena'] }).map((r) => r.nome),
  ['Yogurt greco 0%', 'Latte'],
  'gia presente escluso dai recenti',
);
const tanti = {
  '2026-12-29': { pasti: [{ nome: 'CENA', alimenti: Array.from({ length: 12 }, (_, i) => ({ nome: `Alimento ${i + 1}`, grammi: 10 + i })) }] },
};
assert.equal(MAX_RECENTI_PASTO, 8, 'max 8 recenti');
assert.equal(alimentiRecentiPasto(tanti, 'CENA', { limite: MAX_RECENTI_PASTO }).length, 8, 'lista tagliata a 8');
assert.equal(alimentiRecentiPasto(tanti, 'CENA')[0].nome, 'Alimento 12', 'ultimo in lista del giorno in alto');
assert.equal(grammiRecentiPasto(tanti, 'CENA').size, 12, 'mappa ricerca: anche oltre gli 8 mostrati');
assert.equal(grammiRecentiPasto(diario, 'colazione').get('avena'), 60, 'mappa per nome normalizzato, pasto case-insensitive');

// Grammatura d'ingresso: ultima, mai usato 100, dose invariata.
assert.equal(grammiInserimentoAlimento({ nome: 'Avena' }, 60), 60, 'ultima grammatura');
assert.equal(grammiInserimentoAlimento({ nome: 'Nuovo' }, undefined), 100, 'mai usato: 100 g');
assert.equal(grammiInserimentoAlimento({ nome: 'Creatina', classeDose: 'DOSE_FIX', doseGrammi: 5 }, 30), 5, 'dose integratore invariata anche con storico diverso');
assert.equal(grammiInserimentoAlimento({ nome: 'Avena' }, '12,5'), 12.5, 'decimali esatti conservati');

// UI: recenti nascosti, solo timer effimero li apre/chiude.
assert.ok(generatore.includes('const [recentiAperti, setRecentiAperti] = useState({});'), 'recenti nascosti di partenza');
assert.ok(generatore.includes('const recentiVisibili = recentiApertoPasto ? recentiDisponibili : [];'), 'lista solo se timer aperto');
assert.ok(generatore.includes('[indicePasto]: !recentiAperti[indicePasto]'), 'secondo tocco timer chiude');
assert.ok(generatore.includes('conIconaSinistra'), 'timer dentro barra a sinistra');
assert.ok(popup.includes('export function TastoTimerRecenti'), 'tasto timer effimero');
assert.ok(popup.includes('width="13" height="13"'), 'timer 13px come lente');
assert.equal((popup.match(/\[12, 3\]/g) || []).length, 1, 'punti timer definiti una volta');
assert.ok(popup.includes('[18.4, 5.6]') && popup.includes('[5.6, 18.4]'), '8 punti intorno alle lancette');
assert.ok(!popup.includes('[21, 5]'), 'niente 12 punti');
const campo = leggi('components/CampoRicerca.js');
assert.ok(campo.includes('paddingLeft: conIconaSinistra ? 32 : 8'), 'testo ricerca spostato, barra stessa misura');
assert.ok(campo.includes('height: 31'), 'barra ricerca 31px invariata');
// UI: header e scroll interno.
assert.ok(generatore.includes('RECENTI · {pasto.nome}'), 'header RECENTI per pasto');
assert.ok(generatore.includes('ultimo uso ↓'), 'ordine dichiarato ultimo uso');
assert.ok(generatore.includes('data-recenti-pasto={pasto.nome}'), 'lista recenti identificata per pasto');
assert.ok(generatore.includes('.slice(0, MAX_RECENTI_PASTO)'), 'max 8 in lista');
assert.ok(generatore.includes('!presenti.has(chiaveNomeAlimento(recente.nome))'), 'gia presenti esclusi in UI');
assert.ok(generatore.includes("maxHeight: 224, overflowY: 'auto'"), 'circa 5 visibili, resto scroll interno');
assert.ok(generatore.includes('onClick={() => scegliAlimento(indicePasto, alimento)}'), 'tocco recente inserisce');

// Badge sola grammatura, mai Ultima; valori su quella grammatura.
assert.ok(ui.includes('grammiBadge') && ui.includes('`${formattaNumeroEsatto(grammiBadge)} g`'), 'badge sola grammatura es. 60 g');
assert.ok(!ui.includes('Ultima'), 'mai la parola Ultima nel badge');
assert.ok(generatore.includes('grammiBadge={grammiBadge}'), 'badge recenti e ricerca normale');
assert.ok(generatore.includes('valori={valoriConGrammi(alimento, grammiBadge)}'), 'valori recenti sulla grammatura');
assert.ok(generatore.includes('valori={grammiBadge === undefined ? testoValoriAlimento(a) : valoriConGrammi(a, grammiBadge)}'), 'ricerca: valori su ultima grammatura, altrimenti per 100 g');
assert.ok(popup.includes('grammiBadge={grammiBadge}'), 'badge anche elenco completo lente');
assert.ok(generatore.includes('grammiBadge: grammiBadgePasto(pastoRicercaCompleta.nome, risultato.alimento)'), 'lente: grammatura del pasto aperto');

// Inserimento unico: ultima grammatura, MANUALE selezionata,
// AUTOMATICO libero che ricalcola, FIX solo dose.
const aggiungi = generatore.slice(generatore.indexOf('const aggiungiAlimento ='), generatore.indexOf('const scegliAlimento'));
assert.ok(aggiungi.includes('grammiInserimentoAlimento(alimento, grammiRecenti)'), 'ingresso con ultima grammatura del pasto');
assert.ok(aggiungi.includes('fissato: false, grammiFissati: null'), 'AUTOMATICO: nessun FIX automatico');
assert.ok(aggiungi.includes('programmaGenerazione();'), 'AUTOMATICO ricalcola dopo inserimento');
assert.ok(aggiungi.includes('fissato: true, grammiFissati: Number(grammiFinali)'), 'FIX solo dose etichetta');
assert.ok(!aggiungi.includes('grammi = 100'), 'vecchia regola 100 g fissi eliminata');
const scegli = generatore.slice(generatore.indexOf('const scegliAlimento'), generatore.indexOf('const scegliRisultatoRicerca'));
assert.ok(scegli.includes('flushSync(() => aggiungiAlimento(indicePasto, alimento));'), 'MANUALE inserisce nel gesto');
assert.ok(scegli.includes('campo.focus();') && scegli.includes('campo.select();'), 'MANUALE grammatura selezionata');

// Lampadina aggiornata, niente vecchia regola 100 g.
assert.ok(lampadina.includes('RECENTI di quel pasto sono nascosti'), 'lampadina: recenti nascosti');
assert.ok(lampadina.includes('timer effimero a sinistra nella barra, accanto al codice a barre'), 'lampadina: timer accanto barcode');
assert.ok(!lampadina.includes('A barra vuota trovi i RECENTI'), 'lampadina senza vecchia regola barra vuota');
assert.ok(lampadina.includes('grammatura usata l’ultima volta in quel pasto'), 'lampadina: ultima grammatura');
assert.ok(!lampadina.includes('entrano a 100 g'), 'lampadina senza vecchia regola');

console.log('test-generatore-alimenti-recenti ok');
