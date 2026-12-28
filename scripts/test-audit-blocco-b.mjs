// Audit PR735 Blocco B (locale, conferma Vincenzo):
// 1) avvisoTarget azzerato a cambio giorno e a riga target completo;
// 2) FIX svuotato non diventa 0 g confermato in AUTOMATICO
//    (ricalcolo bloccato finché un campo grammi è vuoto/invalido);
// 3) swipe Elimina/FIX su identità stabile dopo il ritardo,
//    striscia Elimina cliccabile solo aperta;
// 4) VisualizzatorePdf lazy/decoding async/onError fallback,
//    frecce desktop senza cambiare swipe/zoom;
// 5) dead code certo: ramo titoloEsatto push-server, alternativa
//    quark irraggiungibile, #888888 -> #888. Le alternative
//    barretta proteica/panna da cucina/mais dolce nelle regex NON
//    sono morte: valgono per nomi non esatti (creati/snapshot
//    vecchi senza alimentoBase), quindi restano.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applicaAdAlimento, idStabileAlimento } from '../lib/giornate-salvate.js';
import { grammiInModifica, limitiAlimento } from '../lib/generatore-giornata.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreUnico.js');
const swipe = leggi('components/SwipeElimina.js');
const viewer = leggi('components/VisualizzatorePdf.js');
const pushServer = leggi('lib/push-server.js');

// --- 2) Grammi in modifica: vuoto/invalido blocca, zero digitato no.
const pastoCon = (grammi, extra = {}) => [{ nome: 'PRANZO', alimenti: [{ nome: 'Riso', grammi, ...extra }] }];
assert.equal(grammiInModifica(pastoCon('')), true, 'FIX svuotato: in modifica');
assert.equal(grammiInModifica(pastoCon('', { fissato: true, grammiFissati: '' })), true);
assert.equal(grammiInModifica(pastoCon('  ')), true);
assert.equal(grammiInModifica(pastoCon(',')), true);
assert.equal(grammiInModifica(pastoCon(undefined)), true);
assert.equal(grammiInModifica(pastoCon(0)), false, 'zero vero: valido');
assert.equal(grammiInModifica(pastoCon('0')), false, 'zero digitato conferma 0 g');
assert.equal(grammiInModifica(pastoCon('123,5')), false);
assert.equal(grammiInModifica([{ nome: 'CENA', alimenti: [] }]), false);
assert.equal(grammiInModifica([]), false);
// Il blocco sta nella generazione unica (giornata vera e bozza
// pop-up), sui pasti correnti allo scadere del timer.
assert.ok(generatore.includes('if (grammiInModifica(pastiInput)) return null;'), 'ricalcolo bloccato con grammi vuoti');
assert.ok(
  generatore.indexOf('if (grammiInModifica(pastiInput)) return null;')
    < generatore.indexOf('const generati = generaGiornata(perPasto, targetRef.current);'),
  'blocco prima della generazione: nessun 0 g confermato',
);
// Swipe FIX su grammi vuoti non fissa uno zero mai digitato.
assert.ok(generatore.includes('if (!Number.isFinite(grammiCorrenti) || grammiCorrenti < 0) return alimento;'));

// --- 3) Identità stabile: dopo cambi di lista colpisce la stessa
// voce, mai il vicino di posizione; assente = nessuna azione.
const voce = (nome, grammi, extra = {}) => {
  const a = { nome, kcal: 100, c: 10, p: 5, g: 2, grammi, ...extra };
  return { ...a, id: idStabileAlimento(a) };
};
const riso = voce('Riso', 100);
const pollo = voce('Pollo', 150);
const olioPranzo = voce('Olio EVO', 10);
const olioCena = voce('Olio EVO', 12);
const pasti = [
  { nome: 'PRANZO', alimenti: [riso, pollo, olioPranzo] },
  { nome: 'CENA', alimenti: [olioCena] },
];
// Il vicino prima di Pollo sparisce durante il ritardo: l'indice
// di Pollo cambia, l'identità no.
const senzaRiso = applicaAdAlimento(pasti, 'PRANZO', riso.id, () => null);
assert.deepEqual(senzaRiso[0].alimenti.map((a) => a.nome), ['Pollo', 'Olio EVO']);
const senzaPollo = applicaAdAlimento(senzaRiso, 'PRANZO', pollo.id, () => null);
assert.deepEqual(senzaPollo[0].alimenti.map((a) => a.nome), ['Olio EVO'], 'eliminato Pollo, non il vicino');
// Stesso alimento in due pasti: conta anche il pasto.
const senzaOlioCena = applicaAdAlimento(pasti, 'CENA', olioCena.id, () => null);
assert.equal(senzaOlioCena[0].alimenti.length, 3, 'olio pranzo intatto');
assert.equal(senzaOlioCena[1].alimenti.length, 0);
// Identità già sparita: nessuna azione sul vicino.
assert.equal(applicaAdAlimento(senzaPollo, 'PRANZO', pollo.id, () => null), null);
assert.equal(applicaAdAlimento(pasti, 'COLAZIONE', pollo.id, () => null), null, 'pasto sbagliato: nessuna azione');
// Trasforma che ritorna la stessa voce: nessuna modifica.
assert.equal(applicaAdAlimento(pasti, 'PRANZO', pollo.id, (a) => a), null);
// FIX per identità dopo riordino.
const riordinati = [{ nome: 'PRANZO', alimenti: [olioPranzo, pollo, riso] }, pasti[1]];
const fissati = applicaAdAlimento(riordinati, 'PRANZO', pollo.id,
  (a) => ({ ...a, fissato: true, grammiFissati: a.grammi }));
assert.equal(fissati[0].alimenti[1].fissato, true);
assert.equal(fissati[0].alimenti[0].fissato, undefined);
assert.equal(fissati[0].alimenti[2].fissato, undefined);
// Componente: cattura data+pasto+id, applica ai pasti correnti.
assert.ok(generatore.includes('onElimina={() => eliminaAlimento(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}'));
assert.ok(generatore.includes('onDestra={() => commutaFissaggio(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}'));
assert.ok(!generatore.includes('eliminaAlimento(indicePasto'), 'niente indice per Elimina');
assert.ok(!generatore.includes('commutaFissaggio(indicePasto'), 'niente indice per FIX');
assert.ok(generatore.includes('applicaAdAlimento(pastiPrima, nomePasto, idAlimento, trasforma)'));
assert.ok(generatore.includes('diarioRef.current[data]'), 'azione sulla data catturata, diario corrente');
// Striscia Elimina cliccabile solo aperta (stato esplicito,
// pillola sopra primo piano area piena, pointerup robusto).
assert.ok(swipe.includes("pointerEvents: pillolaAttiva ? 'auto' : 'none'"), 'striscia non cliccabile chiusa/parziale');
assert.ok(swipe.includes('apertoRef.current && !eliminandoRef.current'), 'tap Elimina solo aperta, anti-doppio');
assert.ok(swipe.includes('tabIndex={pillolaAttiva ? 0 : -1}'), 'tastiera solo aperta');
// Swipe completo e destra invariati (decisione pura testata).
assert.ok(swipe.includes('decisioneFineSwipe({ finale, larghezza: g.larghezza, conDestra: !!onDestra })'));
assert.ok(swipe.includes("if (decisione === 'elimina')") && swipe.includes("if (decisione === 'destra')"));

// --- 1) Avviso target: reset MANUALE unico lo azzera (cambio
// giorno compreso), blocco AUTOMATICO lo imposta dopo il reset,
// riga con target completo lo azzera.
assert.ok(generatore.includes(
  "const impostaManuale = () => {\n    modalitaRef.current = 'manuale';\n    setModalita('manuale');\n    setAvvisoTarget('');",
), 'reset MANUALE azzera avviso');
assert.ok(generatore.includes(
  'const cambiaGiorno = (nuovaData) => {\n    impostaManuale();\n    setDataSelezionata(nuovaData);\n  };',
), 'cambio giorno: MANUALE (e avviso azzerato) prima della nuova data');
assert.ok(generatore.includes(
  "if (targetMacroCompleto(targetDaRiga(righe[indice]))) {\n      setAvvisoTarget('');",
), 'riga target completo azzera avviso');
for (const blocco of generatore.matchAll(/impostaManuale\(\);\n(\s+)setAvvisoTarget\('Target incompleto/g)) {
  assert.ok(blocco, 'avviso impostato dopo il reset, resta visibile');
}
assert.ok((generatore.match(/setAvvisoTarget\('Target incompleto/g) || []).length >= 3, 'blocchi AUTOMATICO invariati');

// --- 4) Viewer: lazy/decoding/onError/frecce, swipe e zoom intatti.
assert.ok(viewer.includes("loading={Math.abs(i + 1 - pagina) <= 1 ? 'eager' : 'lazy'}"), 'slide lontane lazy, adiacenti eager');
assert.ok((viewer.match(/decoding="async"/g) || []).length >= 2, 'decoding async slide e zoom');
assert.ok(viewer.includes('onError={() => erroreSlide(i + 1)}'), 'onError slide');
assert.ok(viewer.includes('onError={() => erroreSlide(zoom)}'), 'onError zoom');
assert.ok(viewer.includes('function erroreSlide(n)'), 'fallback unico');
assert.ok(viewer.includes('Pagina {i + 1} non disponibile'), 'fallback testuale slide');
assert.ok(viewer.includes('URL.revokeObjectURL(slideAdattate[src])'), 'blob adattato fallito: torna originale');
assert.ok(viewer.includes("window.matchMedia('(hover: hover) and (pointer: fine)')"), 'frecce solo desktop');
assert.ok(viewer.includes('desktop && !zoom && pagine > 1'), 'frecce nascoste in zoom');
assert.ok(viewer.includes("aria-label={etichetta}"), 'frecce con etichetta');
assert.ok(viewer.includes("'Pagina precedente'") && viewer.includes("'Pagina successiva'"));
assert.ok(viewer.includes("e.key === 'ArrowLeft'") && viewer.includes("e.key === 'ArrowRight'"), 'frecce tastiera desktop');
assert.ok(viewer.includes("scrollSnapType: 'x mandatory'"), 'swipe/snap invariati');
assert.ok(viewer.includes('function fineTocco(e, contesto, azione)'), 'doppio tocco zoom invariato');
assert.ok(viewer.includes('dita.current.size === 2'), 'pinch invariato');

// --- 5) Dead code certo.
assert.equal(pushServer.includes('titoloEsatto'), true, 'commento sul wrapper separato');
assert.equal(/titoloEsatto\s*[?:=]/.test(pushServer), false, 'ramo titoloEsatto rimosso da push-server');
assert.ok(pushServer.includes('titolo: titoloPush(titolo)'), 'titolo sempre contestuale');
// Il check 20 conserva titolo esatto nel suo wrapper e nel SW.
assert.ok(leggi('lib/notifica-coach-check-20-dispositivi.js').includes('titoloEsatto: true'));
assert.ok(leggi('public/sw.js').includes('dati.titoloEsatto === true'));
assert.equal(generatore.includes('#888888'), false, '#888888 eliminato');
assert.ok(generatore.includes("background: '#888'"), 'barretta #888');
// Quark: alternativa nella regex fiocchiRicotta irraggiungibile
// (la regex yogurtGreco precedente cattura ogni "quark"): rimossa,
// categoria invariata.
assert.equal(limitiAlimento({ nome: 'Quark magro', c: 4, p: 12, g: 0.2, kcal: 66 }).categoria, 'yogurtGreco');
assert.equal(limitiAlimento({ nome: 'Fiocchi di latte', c: 3, p: 11, g: 4, kcal: 98 }).categoria, 'fiocchiRicotta');
assert.ok(!leggi('lib/generatore-giornata.js').includes('cottage|quark'), 'alternativa quark morta rimossa');
// Barretta proteica / panna da cucina / mais dolce: nome esatto =
// regola esplicita; nome non esatto (creato) raggiunge la regex
// generica con limiti diversi: NON morte, restano entrambe.
const esatta = (nome) => limitiAlimento({ nome, alimentoBase: nome, c: 10, p: 10, g: 10, kcal: 200 });
const creata = (nome) => limitiAlimento({ nome, c: 10, p: 10, g: 10, kcal: 200 });
assert.equal(esatta('Barretta proteica').categoria, 'barrette');
assert.equal(creata('Barretta proteica fatta in casa').categoria, 'dolci', 'regex barretta raggiungibile da creato');
assert.deepEqual(
  [esatta('Panna da cucina').min, esatta('Panna da cucina').idealeMin],
  [10, 20],
);
assert.deepEqual(
  [creata('Panna da cucina leggera mia').min, creata('Panna da cucina leggera mia').idealeMin],
  [5, 10],
  'regex panna raggiungibile da creato',
);
assert.equal(esatta('Mais dolce').idealeMin, 150);
assert.equal(creata('Mais dolce in scatola mio').idealeMin, 200, 'regex mais raggiungibile da creato');

console.log('test-audit-blocco-b: ok');
