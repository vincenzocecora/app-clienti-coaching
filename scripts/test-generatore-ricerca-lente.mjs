// Punto 5 Generatore (Vincenzo 2026-12-30): tasto + del pasto
// e pop-up centrale Aggiungi eliminati del tutto (componente,
// sessione bozza, anteprima, stili morti). Barcode nello slot
// sinistro ex + con la stessa funzione scanner; lente piccola
// con + a destra dentro la barra ricerca: pallida/trasparente
// a barra vuota, bordeaux piena (contorno/manico/+ bordeaux,
// interno bianco, 19px) digitando. Click lente solo con testo:
// pop-up sul posto sotto la barra, scroll interno, TUTTI i
// risultati cercaAlimenti senza limite 8, sopra la tastiera e
// sotto TOTALE GIORNATA visibile; x/fuori chiude senza
// inserire, click risultato inserisce come ricerca normale
// (MANUALE ultima grammatura selezionata, AUTOMATICO immediato) e svuota
// la ricerca (lente di nuovo pallida). Suggerimenti normali
// (limite 8), web, barcode e fascia TOTALE invariati.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { cercaAlimenti } from '../lib/ricerca-alimenti.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const generatore = leggi('components/GeneratoreUnico.js');
const codice = leggi('components/CodiceABarre.js');
const campo = leggi('components/CampoRicerca.js');
const tastoAggiungi = leggi('components/TastoAggiungi.js');
const lampadina = leggi('components/LampadinaIstruzioni.js');
const componenteLente = leggi('components/PopupRisultatiRicerca.js');
const ricercaLib = leggi('lib/ricerca-alimenti.js');

// Firma verificata: limite default 8, senza limite = tutti.
assert.ok(ricercaLib.includes('export function cercaAlimenti(ricerca, alimenti, limite = 8)'), 'firma cercaAlimenti con limite default 8');
const finti = Array.from({ length: 20 }, (_, i) => ({ nome: `Pollo variante ${i + 1}` }));
assert.equal(cercaAlimenti('pollo', finti).length, 8, 'suggerimenti normali: limite 8 di default');
assert.equal(cercaAlimenti('pollo', finti, finti.length).length, 20, 'elenco lente: tutti i risultati, nessun limite 8');
assert.ok(generatore.includes('cercaAlimenti(testoRicerca, tuttiAlimenti, 8)'), 'suggerimenti sotto barra invariati a 8');
assert.ok(generatore.includes('cercaAlimenti(testoRicercaCompleta, tuttiAlimenti, tuttiAlimenti.length)'), 'lente: cercaAlimenti senza limite 8');

// Vecchio + / pop-up centrale / bozza eliminati completamente.
assert.equal(existsSync(new URL('components/PopupAggiungiAlimento.js', radice)), false, 'componente pop-up Aggiungi cancellato');
for (const morto of [
  'PopupAggiungiAlimento', 'sessionePopup', 'anteprimaPopup', 'apriPopupPiu',
  'daPopupPiu', 'InSessione', 'copiaProfonda', 'stileTastoAggiungiPiu',
  'conCodiceABarre', 'Fatto · Chiudi', 'Aggiunti a',
]) {
  assert.ok(!generatore.includes(morto), `Generatore senza riferimento morto: ${morto}`);
}
assert.ok(!tastoAggiungi.includes('stileTastoAggiungiPiu'), 'stile tasto + morto eliminato da TastoAggiungi');
assert.ok(!campo.includes('conCodiceABarre'), 'vecchia prop barcode in barra eliminata');
assert.ok(generatore.includes('const totaleGiornata = calcolaReport(\n    pasti.flatMap'), 'TOTALE dai pasti veri, nessuna bozza');
assert.ok(generatore.includes('className="totale-giornata-fisso">'), 'fascia TOTALE senza zIndex pop-up');
assert.ok(generatore.includes("pointerEvents: 'auto', flex: '0 0 auto'"), 'REPORT sempre cliccabile');
assert.ok(!generatore.includes('requestAnimationFrame') && !generatore.includes("window.addEventListener('scroll'"), 'fascia TOTALE invariata: niente frame/scroll listener nel Generatore');

// Barcode slot sinistro ex +, stessa funzione scanner.
const rigaPasto = generatore.slice(generatore.indexOf('Barcode nello slot sinistro'), generatore.indexOf('<CodiceABarre aperto'));
assert.ok(rigaPasto.indexOf('<IconaCodiceABarre') < rigaPasto.indexOf('<CampoRicerca'), 'barcode a sinistra della barra, nello slot ex +');
assert.ok(rigaPasto.includes('slotSinistro'), 'slot sinistro barcode');
assert.ok(rigaPasto.includes('setCodiceAperto(codiceAperto[indicePasto] ? {} : { [indicePasto]: true })'), 'stessa funzione scanner di prima');
assert.ok(codice.includes('width: 36, height: 31, minHeight: 31, flex: \'0 0 36px\''), 'slot barcode 36x31 come ex +');
assert.ok(codice.includes("background: 'transparent', border: 'none'") && !codice.includes('dashed'), 'barcode solo barre, niente cerchio tratteggiato');
assert.ok(codice.includes('<svg width="26" height="20"'), 'barre barcode 26x20 invariate');
assert.ok(generatore.includes('<CodiceABarre aperto={!!codiceAperto[indicePasto]}'), 'pannello scanner invariato sotto la riga');
assert.equal((generatore.match(/usaAlimentoEsterno\(indicePasto, alimento, salva\)/g) || []).length, 2, 'web/barcode percorso invariato');

// Lente dentro la barra a destra: pallida vuota, bordeaux piena.
assert.ok(rigaPasto.includes('conIconaDestra') && rigaPasto.includes('<TastoLenteRicerca'), 'lente a destra dentro la barra');
assert.ok(campo.includes('paddingRight: conIconaDestra ? 66 : 30'), 'spazio testo per x svuota + lente');
assert.ok(campo.includes('right: conIconaDestra ? 38 : 4'), 'x svuota a sinistra della lente');
const lente = componenteLente.slice(componenteLente.indexOf('export function TastoLenteRicerca'), componenteLente.indexOf('export default function PopupRisultatiRicerca'));
assert.ok(lente.includes('disabled={!attiva}'), 'lente cliccabile solo con testo');
assert.ok(lente.includes("const colore = attiva ? BORDEAUX : '#b4b4b4'"), 'vuota pallida, digitando bordeaux');
assert.ok(lente.includes("fill={attiva ? '#fff' : 'transparent'}"), 'interno bianco da attiva, trasparente da vuota');
assert.ok(lente.includes('opacity: attiva ? 1 : 0.45'), 'lente vuota pallida');
assert.ok(lente.includes('<svg width="19" height="19"'), 'lente piccola 19px');
assert.ok(lente.includes('M10.5 7.5v6M7.5 10.5h6'), '+ dentro la lente');
assert.ok(lente.includes('M15.5 15.5L21 21'), 'manico lente');
assert.ok(lente.includes("position: 'absolute', right: 4"), 'lente a destra dentro la barra');
assert.ok(lente.includes('onPointerDown={(e) => e.preventDefault()}'), 'tocco lente non ruba focus/tastiera alla ricerca');
assert.ok(rigaPasto.includes('attiva={!!testoRicerca}'), 'lente attiva solo con testo digitato');
assert.ok(rigaPasto.includes('if (!testoRicerca) return;'), 'click lente senza testo: nessuna apertura');

// Pop-up sul posto sotto barra: scroll interno, sopra tastiera,
// sotto TOTALE, chiudi x/fuori senza inserire.
const popup = componenteLente.slice(componenteLente.indexOf('export default function PopupRisultatiRicerca'));
assert.ok(popup.includes("position: 'fixed'"), 'pop-up sul posto fixed ancorato alla barra');
assert.ok(popup.includes('rettangolo.bottom + 6'), 'sotto la barra ricerca');
assert.ok(popup.includes('fondoTotale + 8'), 'mai sopra TOTALE GIORNATA: almeno 8px sotto la fascia');
assert.ok(popup.includes('Math.max(rettangolo.bottom + 6, fondoTotale + 8)'), 'una sola regola top: sotto barra e sotto TOTALE');
assert.ok(popup.includes('altezzaVisiva - 8 - topVisivo'), 'altezza massima sopra la tastiera (viewport visiva)');
assert.ok(popup.includes('viewportVisiva?.offsetTop') && popup.includes('viewportVisiva?.offsetLeft'), 'coordinate viewport visiva convertite una volta sola');
assert.ok(popup.includes('zIndex: 60'), 'sotto la fascia TOTALE (61), sopra il contenuto');
assert.ok(popup.includes("overflowY: 'auto'") && popup.includes("overscrollBehavior: 'contain'"), 'scroll interno risultati');
assert.ok(popup.includes('data-lista-risultati-ricerca="1"'), 'lista risultati identificata');
assert.ok(popup.includes('aria-label="Chiudi tutti i risultati"') && popup.includes('onClick={onChiudi}'), 'x chiude senza inserire');
assert.ok(popup.includes('if (!e.target.closest?.(`[data-ricerca-completa="${indicePasto}"]`)) onChiudi();'), 'click fuori da barra/pop-up chiude');
assert.ok(rigaPasto.includes('data-ricerca-completa={indicePasto}'), 'barra marcata: scrivere/lente non chiudono a meta gesto');
assert.ok(popup.includes("if (e.key === 'Escape') onChiudi()"), 'Escape chiude come x');
assert.ok(!popup.includes('setRicerca'), 'chiusura x/fuori non svuota la ricerca ne inserisce');

// Scelta risultato = ricerca normale: MANUALE ultima grammatura selezionata,
// AUTOMATICO immediato; dopo inserimento ricerca vuota/lente pallida.
assert.ok(generatore.includes('onScegli={(nome) => scegliRisultatoRicerca(ricercaCompletaAperta, nome)}'), 'click risultato: stesso percorso dei suggerimenti');
assert.ok(generatore.includes("if (modalitaRef.current !== 'manuale')"), 'AUTOMATICO inserisce immediato');
assert.ok(generatore.includes('flushSync(() => aggiungiAlimento(indicePasto, alimento));'), 'MANUALE inserisce nel gesto con ultima grammatura');
assert.ok(generatore.includes('campo.focus();') && generatore.includes('campo.select();'), 'MANUALE grammi selezionati');
const aggiungi = generatore.slice(generatore.indexOf('const aggiungiAlimento ='), generatore.indexOf('const scegliRisultatoRicerca'));
assert.ok(aggiungi.includes("setRicerca({ ...ricerca, [indicePasto]: '' });"), 'dopo inserimento ricerca svuotata, lente pallida');
assert.ok(aggiungi.includes('setRicercaCompletaAperta((aperto) => (aperto === indicePasto ? null : aperto));'), 'dopo inserimento elenco completo chiuso');
assert.ok(generatore.includes('if (!testo.trim() && ricercaCompletaAperta === indicePasto) setRicercaCompletaAperta(null);'), 'svuotare la ricerca chiude l elenco');
assert.ok(generatore.includes('<CercaSulWeb ricerca={testoRicerca}'), 'ricerca web sotto barra invariata');

// Lampadina aggiornata: via tasto +/pop-up, lente + barcode sinistra.
assert.ok(!lampadina.includes('il tasto +'), 'lampadina senza tasto +');
assert.ok(lampadina.includes('la lente a destra nella barra per vedere tutti i risultati'), 'lampadina: lente tutti i risultati');
assert.ok(lampadina.includes('timer effimero a sinistra nella barra, accanto al codice a barre'), 'lampadina: timer accanto barcode a sinistra');

console.log('test-generatore-ricerca-lente ok');
