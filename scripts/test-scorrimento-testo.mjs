// Audit D scorrimento: TestoScorrevole con rAF solo attivo+overflow
// (pause a timer), reset al cambio children, drag manuale che blocca
// l'automatico finché il dito/mouse non viene rilasciato e ripresa
// dopo 500ms; esercizio Attivazione/Defaticamento scorrevole come
// note e esercizi Allenamento, layout invariato.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const testo = leggi('components/TestoScorrevole.js');
const scheda = leggi('components/SchedaView.js');
const css = leggi('app/globals.css');

const segmento = (sorgente, inizio, fine) => {
  const da = sorgente.indexOf(inizio);
  assert.ok(da >= 0, `marcatore presente: ${inizio}`);
  const a = fine ? sorgente.indexOf(fine, da) : sorgente.length;
  assert.ok(a > da, `marcatore presente: ${fine}`);
  return sorgente.slice(da, a);
};

// Pause di 500ms e velocità di scorrimento invariata.
assert.ok(testo.includes('const PAUSA_MS = 500;'), 'pausa 500ms');
assert.ok(testo.includes('const VELOCITA_PX_MS = 0.035;'), 'velocita invariata');

// rAF solo in fase di scorrimento: due soli punti (avvio e passo),
// nessuno nell'effect, e l'avvio e' gated da attivo+overflow.
assert.equal((testo.match(/requestAnimationFrame\(/g) || []).length, 2, 'rAF solo avvio+passo');
const effect = segmento(testo, 'useEffect(() => {', 'const iniziaTrascinamento');
assert.ok(!effect.includes('requestAnimationFrame'), 'nessun rAF incondizionato nell effect');
assert.ok(testo.includes('const puoScorrere = () => attivo && statoRef.current.massimo > 0;'), 'gate attivo+overflow');
const avvia = segmento(testo, 'const avviaScorrimento', 'const vaiRipresa');
assert.ok(avvia.indexOf('if (!puoScorrere())') < avvia.indexOf('requestAnimationFrame'), 'rAF dopo gate attivo+overflow');
const passo = segmento(testo, 'const passo', 'const avviaScorrimento');
assert.ok(passo.includes("if (stato.fase !== 'scorrimento' || !puoScorrere()) return;"), 'passo gated da fase+attivo+overflow');
assert.ok(passo.includes('if (stato.posizione >= stato.massimo) vaiPausaFine();'), 'fine testo -> pausa fine');

// Overflow reale misurato; senza overflow tutto fermo e azzerato,
// overflow comparso da fermo avvia il ciclo.
const misura = segmento(testo, 'const misura', '// Cambio children');
assert.ok(misura.includes('testo.scrollWidth - contenitore.clientWidth'), 'overflow misurato reale');
assert.ok(misura.includes('stato.massimo = attivo && eccedenza > 1 ? eccedenza : 0;'), 'massimo solo attivo+overflow reale');
assert.ok(misura.includes('fermaAnimazione();'), 'senza overflow ferma rAF e timer');
assert.ok(misura.includes("stato.fase = 'fermo';"), 'senza overflow fase fermo');
assert.ok(misura.includes("} else if (stato.fase === 'fermo') {"), 'overflow comparso da fermo');
assert.ok(misura.includes('vaiPausaInizio();'), 'overflow comparso -> pausa iniziale');

// Reset posizione al cambio children (e attivo): azzera prima di
// misurare, ciclo riparte con pausa iniziale.
assert.ok(effect.includes('}, [attivo, children]);'), 'effect su attivo e children');
assert.ok(effect.indexOf('stato.posizione = 0;') < effect.indexOf('misura();'), 'reset posizione prima della misura');
assert.ok(effect.includes("stato.fase = 'fermo';"), 'reset fase al cambio children');
assert.ok(effect.includes('fermaAnimazione();'), 'reset ferma rAF e timer precedenti');
assert.ok(effect.includes('new ResizeObserver(misura)'), 'rimisura su resize');

// Sequenza automatica: pausa inizio 500ms -> scorrimento; pausa
// fine 500ms -> torna inizio -> pausa inizio 500ms -> riparte.
const pausaInizio = segmento(testo, 'const vaiPausaInizio', 'const vaiPausaFine');
assert.ok(pausaInizio.includes('}, PAUSA_MS);'), 'pausa inizio 500ms a timer');
assert.ok(pausaInizio.includes('avviaScorrimento();'), 'dopo pausa inizio scorre');
const pausaFine = segmento(testo, 'const vaiPausaFine', 'const passo');
assert.ok(pausaFine.includes('}, PAUSA_MS);'), 'pausa fine 500ms a timer');
assert.ok(
  pausaFine.indexOf('stato.posizione = 0;') < pausaFine.indexOf('vaiPausaInizio();'),
  'dopo pausa fine torna inizio poi pausa inizio',
);

// Drag manuale: alla presa ferma rAF e timer (tenuto fermo non
// riprende), trascina clampato, al rilascio ripresa dopo 500ms
// dalla posizione; a fine testo torna inizio + pausa 500ms.
const inizia = segmento(testo, 'const iniziaTrascinamento', 'const trascina');
assert.ok(inizia.includes('if (!attivo || stato.massimo <= 0 || !e.isPrimary) return;'), 'drag solo attivo+overflow, puntatore primario');
assert.ok(inizia.indexOf('fermaAnimazione();') < inizia.indexOf("stato.fase = 'trascinamento';"), 'presa ferma automatico');
assert.ok(inizia.includes('setPointerCapture'), 'cattura puntatore per rilascio fuori elemento');
const trascina = segmento(testo, 'const trascina', 'const fineTrascinamento');
assert.ok(trascina.includes("stato.fase !== 'trascinamento' || e.pointerId !== stato.pointerId"), 'move solo del puntatore in drag');
assert.ok(trascina.includes('const delta = stato.ultimoX - e.clientX;'), 'drag incrementale segue dito');
assert.ok(trascina.includes('stato.ultimoX = e.clientX;'), 'ultimoX aggiornato anche ai limiti: inversione immediata');
assert.ok(trascina.includes('Math.min(stato.massimo, Math.max(0, stato.posizione + delta))'), 'drag clampato limiti');
const fine = segmento(testo, 'const fineTrascinamento', 'return (');
assert.ok(fine.includes('vaiRipresa();'), 'rilascio -> ripresa');
const ripresa = segmento(testo, 'const vaiRipresa', '// Misura');
assert.ok(ripresa.includes('}, PAUSA_MS);'), 'ripresa dopo pausa 500ms');
assert.ok(
  ripresa.indexOf('if (stato.posizione >= stato.massimo)') < ripresa.indexOf('stato.posizione = 0;')
    && ripresa.indexOf('stato.posizione = 0;') < ripresa.indexOf('vaiPausaInizio();'),
  'rilascio a fine testo: inizio + pausa 500ms',
);
assert.ok(ripresa.includes('avviaScorrimento();'), 'rilascio a meta: riparte dalla posizione');
for (const handler of ['onPointerDown={iniziaTrascinamento}', 'onPointerMove={trascina}', 'onPointerUp={fineTrascinamento}']) {
  assert.ok(testo.includes(handler), `handler ${handler}`);
}
assert.ok(testo.includes("touchAction: scorrevole ? 'none' : 'pan-y'"), 'overflow: gesto tutto del testo, niente presa browser');
assert.ok(testo.includes("data-no-pull-refresh={scorrevole ? '1' : undefined}"), 'overflow reale: niente pull-refresh dal testo; senza overflow invariato');
assert.ok(!testo.includes('onPointerCancel={fineTrascinamento}'), 'pointercancel non e rilascio');
assert.ok(!testo.includes('onLostPointerCapture={fineTrascinamento}'), 'perdita cattura non e rilascio');
assert.ok(testo.includes("window.addEventListener('pointerup', rilascia)"), 'solo pointerup rilascia');
assert.ok(testo.includes("contenitore.addEventListener('touchmove', bloccaScroll, { passive: false })"), 'touchmove bloccato durante presa');
assert.ok(testo.includes("WebkitTouchCallout: 'none'"), 'niente callout long-press iOS');
assert.ok(testo.includes('onContextMenu={(e) => e.preventDefault()}'), 'niente menu pressione lunga');
assert.ok(testo.includes('onClickCapture={bloccaClicDopoTrascinamento}'), 'click dopo trascinamento soppresso: niente attivazione tasto contenitore');
assert.ok(testo.includes('Math.abs(e.clientX - stato.inizioX) > 4'), 'soppressione solo trascinamento vero oltre 4px, tocco semplice invariato');

// SchedaView: esercizio Attivazione/Defaticamento scorrevole
// automatico+manuale come note (gia') ed esercizi Allenamento,
// stessa classe/peso e stesse larghezze colonne.
assert.ok(
  scheda.includes('<td><TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{r.tipo === \'cardio\' ? (r.attrezzo || \'—\') : r.nome}</TestoScorrevole></td>'),
  'esercizio Attivazione/Defaticamento scorrevole',
);
assert.ok(scheda.includes('<td><TestoScorrevole className="tecnica-scorrevole">{r.nota || \'\'}</TestoScorrevole></td>'), 'nota Attivazione/Defaticamento invariata');
assert.ok(scheda.includes('<TestoScorrevole className="tecnica-scorrevole" style={{ fontWeight: 700 }}>{maiuscolaIniziale(e.nome)}</TestoScorrevole>'), 'esercizio Allenamento invariato');
assert.ok(
  scheda.includes("<colgroup><col style={{ width: '32%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '38%' }} /></colgroup>"),
  'SET REP REC uguali, spazio a ESERCIZIO, NOTE invariata',
);
for (const campo of ['r.set', 'r.rep', 'r.rec', 'e.set', 'e.rep', 'e.rec']) {
  assert.ok(scheda.includes(`<TestoScorrevole className="tecnica-scorrevole">{`) && scheda.includes(campo), `SET/REP/REC scorrevole: ${campo}`);
}
assert.ok(!scheda.includes('<span className="tecnica-scorrevole">{e.set'), 'niente span statico SET programma');
assert.ok(!scheda.includes('<span className="tecnica-scorrevole">{r.tipo'), 'niente span statico SET/REP/REC attivazione/defaticamento');
assert.equal((scheda.match(/<TestoScorrevole/g) || []).length, 9, 'nove usi TestoScorrevole in SchedaView');
assert.ok(css.includes('.tecnica-scorrevole, .tecnica-scorrevole * { white-space: normal !important; overflow: visible !important; transform: none !important; }'), 'stampa/PDF: testo intero, niente posizione intermedia');

console.log('test-scorrimento-testo: ok');
