// Generatore unico AUTOMATICO/MANUALE (2026-12-23): Calcolatrice
// eliminata come sezione, modalità conservata refresh stesso
// giorno, generazione dopo
// 500 ms, FIX in MANUALE e AUTOMATICO, restano in entrambe le direzioni, calendario unico,
// totale giornata REPORT, tasti in basso approvati.
// Regola Vincenzo 2026-12-25: ogni cambio giorno parte MANUALE,
// anche tornando a oggi; nessun ricalcolo automatico della
// giornata appena aperta.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { generaGiornata } from '../lib/generatore-giornata.js';
import { normalizzaPastiDiario } from '../lib/giornate-salvate.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const componente = leggi('components/GeneratoreUnico.js');
const home = leggi('components/AlimentazioneUnica.js');
const cliente = leggi('app/cliente/page.js');

assert.equal(existsSync(new URL('components/CalcolatriceMacro.js', radice)), false, 'Calcolatrice eliminata');
assert.equal(existsSync(new URL('components/GeneratoreAlimentare.js', radice)), false, 'vecchio Generatore separato eliminato');
assert.ok(!home.includes('CALCOLATRICE<br />MACRO/DIARIO'), 'HOME senza tasto Calcolatrice');
assert.ok(home.includes('GENERATORE<br />MACRO') && home.includes('CONSIGLI E<br />DATABASE'), 'HOME due tasti');
assert.ok(cliente.includes("vistaUrl === 'calcolatrice' ? 'generatore'"), 'vecchio link -> Generatore unico');

assert.ok(componente.includes("useState('manuale')"), 'partenza MANUALE senza stato salvato');
assert.ok(componente.includes("salvato.modalita === 'automatico'"), 'refresh stesso giorno: modalità salvata ripristinata');
assert.ok(componente.includes('JSON.stringify({ dataSelezionata, modalita, temporanei, apertiPerGiorno })'), 'modalità salvata con la giornata selezionata');
assert.ok(componente.includes('const impostaManuale = () => {'), 'unico reset MANUALE');
assert.ok(componente.includes("modalitaRef.current = 'manuale';\n    setModalita('manuale');\n    setAvvisoTarget('');\n    setAvvisoGeneratore('');\n    if (timerGenerazioneRef.current)"), 'reset MANUALE sincrono, avvisi azzerati e timer automatico annullato');
assert.ok(componente.includes('const cambiaGiorno = (nuovaData) => {\n    impostaManuale();\n    setDataSelezionata(nuovaData);\n  };'), 'cambio giorno: MANUALE prima della nuova data');
assert.ok(!componente.includes('Cambio data in AUTOMATICO: stessa modalità'), 'vecchia regola cambio data in AUTOMATICO eliminata');
assert.ok(!componente.includes('if (statoCaricato) programmaGenerazione();'), 'nessuna generazione automatica al cambio data');
assert.ok(componente.includes('cambiaGiorno(isoData(aggiungiGiorni(base, giorni)))'), 'striscia giorni: arrivo unico tocchi rapidi accumulati');
assert.ok(componente.indexOf('impostaManuale();\n    setAnimazioneGiorni(true);') < componente.indexOf('navigatoreGiorniRef.current.vai(giorni, dataCorrente)'), 'striscia giorni: MANUALE prima dell’animazione, timer annullato');
assert.ok(componente.includes('cambiaGiorno(iso);\n    chiudiCalendario();'), 'calendario/storico: cambio giorno MANUALE');
assert.ok(componente.includes("cambiaGiorno(isoData(aggiungiGiorni(dataCorrente, -7)))"), 'settimana precedente: cambio giorno MANUALE');
assert.ok(componente.includes("cambiaGiorno(isoData(aggiungiGiorni(dataCorrente, 7)))"), 'settimana successiva: cambio giorno MANUALE');
assert.ok(componente.includes('cambiaGiorno(oggi); setMeseCalendario(oggi);'), 'Torna ad oggi: cambio giorno MANUALE');
assert.equal((componente.match(/setDataSelezionata\(/g) || []).length, 1, 'data visualizzata cambia solo da cambiaGiorno (apertura sempre su oggi, mezzanotte inclusa)');
assert.ok(!componente.includes('setDataSelezionata(salvato.dataSelezionata)'), 'data salvata mai riaperta: apertura sempre sul giorno attuale');
assert.ok(componente.includes('const [oggi, setOggi] = useState(() => dataCivileRomaIso());'), 'oggi Europe/Rome allo stato, aggiornato a mezzanotte');
assert.ok(componente.includes('salvato.dataSelezionata === oggi'), 'modalità salvata ripristinata solo se lasciata oggi (refresh stesso giorno conserva AUTOMATICO)');
assert.ok(componente.includes('cambiaGiorno(nuovoOggi);'), 'mezzanotte/rientro: passa al nuovo giorno attuale MANUALE');
assert.ok(componente.includes("document.addEventListener('visibilitychange', controllaGiornoAttuale)"), 'rientro in primo piano dopo mezzanotte controllato');
assert.ok(!componente.includes('apriInModifica') && !componente.includes('onModifica='), 'MOD giornata salvata eliminato, resta solo CARICA');
assert.ok(componente.includes('if (data === dataSelezionata) impostaManuale();'), 'CARICA su data aperta resta MANUALE');
assert.ok(componente.includes('RITARDO_AUTOSAVE_MS'), 'generazione/autosave 500 ms');
assert.ok(!componente.includes('Genera giornata'), 'tasto Genera eliminato');
assert.ok(!componente.includes('TRASFERISCI'), 'trasferimento eliminato');
assert.ok(componente.includes("[['manuale', 'MANUALE'], ['automatico', 'AUTOMATICO']]"), 'selettore MANUALE sinistra, AUTOMATICO destra');
assert.ok(!componente.includes('MACRO DA SEGUIRE') && !componente.includes('titolo="GENERATORE MACRO"'), 'variante A: niente titoli Generatore/Macro');
assert.ok(componente.indexOf('aria-label="Modalità Generatore"') < componente.indexOf('<RigaMacro'), 'selettore sopra righe macro');
assert.ok(componente.indexOf('<RigaMacro') < componente.indexOf('aria-label="Apri calendario completo"'), 'righe macro sopra calendario');
assert.ok(componente.includes('className="separatore-generatore"'), 'barra separazione sotto calendario');
assert.ok(componente.indexOf('aria-label="Apri calendario completo"') < componente.indexOf('Torna ad oggi'), 'data a sinistra, Torna ad oggi a destra sulla riga data');
assert.ok(componente.indexOf('Torna ad oggi') > componente.indexOf('<RigaMacro'), 'Torna ad oggi sulla riga calendario');
assert.ok(componente.includes('fissato={!!alimento.fissato}'), 'FIX visibili in MANUALE e AUTOMATICO');
assert.ok(!componente.includes("modalita === 'automatico' && !!alimento.fissato"), 'nessuna regola FIX solo AUTOMATICO');
assert.ok(componente.includes('sottoNome={alimento.fissato ?'), 'badge FIX in entrambe le modalità');
assert.ok(componente.includes('onDestra={() => commutaFissaggio(dataSelezionata, pasto.nome, alimento.id || idStabileAlimento(alimento))}'), 'swipe destra commuta FIX sempre, entrambe le modalità');
assert.ok(componente.includes("etichettaDestra={alimento.fissato ? 'Annulla fissaggio' : 'Fissa FIX'}"), 'etichetta swipe destra secondo stato');
assert.ok(componente.includes('fissato: true, grammiFissati: grammiCorrenti'), 'swipe destra fissa ai grammi correnti');
assert.ok(componente.includes("if (modalitaRef.current === 'automatico')"), 'AUTOMATICO: cambio grammi fissa anche');
assert.ok(componente.includes('MANUALE: il FIX si imposta solo con swipe a destra'), 'MANUALE: FIX solo swipe destra');
assert.ok(!componente.includes("Correggere i grammi fissa l'alimento in entrambe"), 'vecchia regola cambio grammi fissa sempre eliminata');
assert.ok(!componente.includes('annullaFissaggio'), 'vecchia regola sblocco-only eliminata');
assert.ok(componente.includes('FIX · fissato a mano'), 'badge FIX');
assert.ok(componente.includes('>TOTALE GIORNATA</strong>') && componente.includes('>REPORT</button>'), 'totale giornata con REPORT');
assert.ok(componente.includes('function ColonnaTarget') && !componente.includes('function BarraTarget'), 'TOTALE GIORNATA variante 2: colonne, vecchia barra eliminata');
assert.ok(componente.includes("gridTemplateColumns: 'repeat(4, minmax(0, 1fr))'"), 'quattro colonne K/C/P/G');
assert.ok(componente.includes('principale = false') && componente.includes('target={target.kcal} principale'), 'KCAL colonna principale');
assert.ok(componente.includes('fontSize: principale ? 22 : 20') && componente.includes('fontSize: principale ? 11 : 15') && componente.includes('fontSize: principale ? 10.5 : 9.5'), 'macro leggermente più piccoli di KCAL');
assert.ok(componente.includes("{!principale && <span aria-hidden=\"true\"") && componente.includes("left: -4, top: 0, bottom: 0, width: 1, background: '#888'"), 'barretta verticale grigia tra KCAL e ogni macro');
assert.ok(componente.includes('background: GRADIENTE,') && componente.includes("color: '#fff', border: '1px solid #fff'"), 'sfondo bordeaux e REPORT bianco');
assert.ok(componente.includes('-2px 0 0 #888') && componente.includes('2px 2px 0 #888') && componente.includes('+{Math.round(eccesso)}'), 'oltre limite: numero scontornato spesso 2px grigio medio #888 e pillola eccesso');
assert.ok(componente.includes('etichetta="C"') && componente.includes('etichetta="P"') && componente.includes('etichetta="G"') && !componente.includes('etichetta="CARBOIDRATI"') && !componente.includes('etichetta="PROTEINE"') && !componente.includes('etichetta="GRASSI"'), 'etichette C P G, vecchie scritte eliminate');
assert.ok(componente.indexOf('{etichetta}</strong>') < componente.indexOf('+{Math.round(eccesso)}') && !componente.includes('height: 15'), 'numerino eccesso a destra etichetta, nessuno spazio riservato sotto');
assert.ok(componente.includes('height: 5, borderRadius: 999') && componente.includes('marginTop: 2') && componente.includes('position: \'absolute\', left: 0, top: 0'), 'TOTALE GIORNATA compatto, mini-barra sottile con riempimento dall\'inizio');
assert.ok(componente.includes('height: 18, display:') && componente.includes('height: 22,') && componente.includes('height: 13, display:') && !componente.includes('minHeight: 14') && !componente.includes('minHeight: 12'), 'righe fisse uguali: barre di riempimento allineate, numerini più in alto');
assert.ok(!componente.includes("position: 'sticky'") && !componente.includes('top: 50,') && !componente.includes('data-totale-giornata') && !componente.includes('data-segnaposto-totale') && !componente.includes('--spostamento-tastiera-totale') && !componente.includes('data-elemento-fisso') && !componente.includes('--spostamento-barre-tastiera'), 'TOTALE GIORNATA ancorato via classe CSS unica: nessuna ancora inline nel componente');
assert.ok(componente.includes('window.visualViewport') && componente.includes('viewportVisiva?.offsetTop') && componente.includes('totale.style.transform') && !componente.includes('getBoundingClientRect().top'), 'TOTALE compensazione offsetTop idempotente iOS solo sul proprio elemento, nessun feedback rettangolo');
assert.ok(!componente.includes('progressoTastiera') && !componente.includes('altezzaMassima'), 'TOTALE due stati binari, nessun progresso tastiera ne baseline mount');
assert.ok(!componente.includes('requestAnimationFrame'), 'TOTALE compensazione senza ritardo frame');
assert.ok(componente.includes("totale={<span style={{ color: '#000', fontSize: 10.5, whiteSpace: 'nowrap' }}><ValoriKCPG valori={totalePasto} /></span>}") && !componente.includes('>Totale pasto</strong>'), 'totale pasto solo a fianco nome in testata, aperto e chiuso, riga sotto eliminata');
const basso = componente.slice(componente.indexOf('+ Aggiungi pasto'));
assert.ok(basso.indexOf('+ Aggiungi pasto') < basso.indexOf('+ Crea alimento'), 'aggiungi poi crea');
assert.ok(basso.indexOf('+ Crea alimento') < basso.indexOf('aria-label="Salva in giornate"'), 'download SALVA a destra nella stessa riga');
assert.ok(basso.indexOf('aria-label="Salva in giornate"') < basso.indexOf('<GiornateSalvate'), 'Giornate salvate sotto la riga');
assert.ok(componente.includes('direzione="download"') && componente.includes('etichetta="SALVA"') && componente.includes('dimensioneIcona={17}') && componente.includes('dimensioneTesto={8}'), 'download SALVA piccolo stampatello');
assert.ok(componente.includes("height: 30") && componente.includes("width: 44, height: 44, marginTop: -7, marginBottom: -7"), 'riga visiva 30px intatta, tocco 44x44 invisibile');
assert.ok(!componente.includes('SALVA IN DATA') && !componente.includes('diarioCorrenteAperto') && !componente.includes('PopupSalvaDiario'), 'SALVA IN DATA funzione e tasto eliminati');
assert.ok(!componente.includes('SALVA DIARIO'), 'giornata corrente autosalvata');
assert.ok(!componente.includes('placeholder="g"'), 'campo grammi accanto alla ricerca eliminato');
assert.ok(!componente.includes('const [grammi, setGrammi]'), 'stato grammi ricerca eliminato');
assert.ok(componente.includes('grammiInserimentoAlimento(alimento, grammiRecenti)') && componente.includes('grammi: grammiFinali'), 'inserimento diretto ultima grammatura pasto, MANUALE senza pop-up');
assert.ok(componente.includes('programmaGenerazione();'), 'AUTOMATICO: ricalcolo dopo inserimento');

// FIX conservato nella normalizzazione diario: resta visibile e
// attivo passando MANUALE -> AUTOMATICO e AUTOMATICO -> MANUALE.
const pasti = normalizzaPastiDiario([
  { nome: 'PRANZO', alimenti: [{ nome: 'Olio EVO', kcal: 884, c: 0, p: 0, g: 100, grammi: 22, fissato: true, grammiFissati: 22 }] },
]);
assert.equal(pasti[0].alimenti[0].fissato, true);
assert.equal(pasti[0].alimenti[0].grammiFissati, 22);

// AUTOMATICO ricalcola anche spuntini extra distinti, FIX esatto.
const alimento = (nome, kcal, c, p, g, extra = {}) => ({ nome, kcal, c, p, g, grammi: 100, ...extra });
const generati = generaGiornata({
  COLAZIONE: [alimento('Avena', 389, 66, 17, 7)],
  PRANZO: [alimento('Riso', 360, 80, 7, 1), alimento('Pollo', 106, 0, 24, 1), alimento('Olio EVO', 884, 0, 0, 100, { grammi: 22, fissato: true, grammiFissati: 22 })],
  'SPUNTINO EXTRA +': [alimento('Yogurt greco', 97, 4, 9, 5)],
  CENA: [alimento('Patate', 77, 17, 2, 0), alimento('Merluzzo', 82, 0, 18, 1)],
}, { kcal: 2500, c: 300, p: 180, g: 70 });
assert.ok(generati.some((a) => a.pasto === 'SPUNTINO EXTRA +'), 'extra distinto ricalcolato');
assert.equal(generati.find((a) => a.nome === 'Olio EVO').grammi, 22, 'FIX esatto');
assert.ok(generati.filter((a) => !a.fissato).every((a) => Number.isInteger(a.grammi)), 'liberi interi uno a uno');

console.log('test-generatore-unico ok');
