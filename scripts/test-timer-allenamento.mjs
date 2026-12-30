import assert from 'node:assert/strict';
import fs from 'node:fs';
import { avviaTimer, formattaTimer, fotoTimer, impostaMinutiPausaTimer, impostaPosizionePopupTimer, impostaTimer, minutiSecondiTimer, normalizzaSecondiTimer, normalizzaTimerSalvato, pausaTimer, posizionePopupDaSwipe, SECONDI_TIMER, secondiRimasti, valoriSecondiRotellaTimer } from '../lib/timer-allenamento.js';

const adesso = 1_700_000_000_000;
// Conteggio reale da scadenza: background/sospensione non allungano.
assert.equal(secondiRimasti({ stato: 'in-corso', scadenza: adesso + 90_000 }, adesso), 90);
assert.equal(secondiRimasti({ stato: 'in-corso', scadenza: adesso + 90_000 }, adesso + 89_500), 1);
assert.equal(secondiRimasti({ stato: 'in-corso', scadenza: adesso - 5_000 }, adesso), 0);
assert.equal(secondiRimasti({ stato: 'pausa', rimastiMs: 45_000 }, adesso), 45);
assert.equal(secondiRimasti({ stato: 'fermo', minuti: 1, secondi: 15 }, adesso), 75);
assert.equal(formattaTimer(75), '01:15');
assert.equal(formattaTimer(0), '00:00');
// Solo rotelle: fermo = tempo impostato; corso/pausa/finito =
// countdown sulle stesse rotelle, secondo per secondo.
assert.deepEqual(minutiSecondiTimer({ stato: 'fermo', minuti: 1, secondi: 30, rimasti: 90 }), { minuti: 1, secondi: 30 });
assert.deepEqual(minutiSecondiTimer({ stato: 'in-corso', minuti: 1, secondi: 30, rimasti: 89 }), { minuti: 1, secondi: 29 });
assert.deepEqual(minutiSecondiTimer({ stato: 'pausa', minuti: 1, secondi: 30, rimasti: 85 }), { minuti: 1, secondi: 25 });
assert.deepEqual(minutiSecondiTimer({ stato: 'finito', minuti: 1, secondi: 30, rimasti: 0 }), { minuti: 0, secondi: 0 });
// Secondi selezionabili solo 00-15-30-45 (minuti invariati):
// valori fuori dai quarti riportati al quarto più vicino, anche
// da salvato vecchio e da impostazione diretta.
assert.deepEqual(SECONDI_TIMER, [0, 15, 30, 45]);
assert.equal(normalizzaSecondiTimer(0), 0);
assert.equal(normalizzaSecondiTimer(7), 0);
assert.equal(normalizzaSecondiTimer(8), 15);
assert.equal(normalizzaSecondiTimer(25), 30);
assert.equal(normalizzaSecondiTimer(50), 45);
assert.equal(normalizzaSecondiTimer(59), 45);
assert.equal(normalizzaTimerSalvato({ minuti: 1, secondi: 25 }, adesso).secondi, 30);
assert.equal(normalizzaTimerSalvato({ minuti: 1, secondi: 45 }, adesso).secondi, 45);
// Pausa esatta (video Vincenzo): pausa a 58 resta 58 e a 42
// resta 42, niente snap a 45; la rotella in pausa include il
// secondo preciso tra i quarti, da fermo solo quarti, in corso
// tutti i 60. Ripresa dal restante esatto.
assert.deepEqual(valoriSecondiRotellaTimer('pausa', 58), [0, 15, 30, 45, 58]);
assert.deepEqual(valoriSecondiRotellaTimer('pausa', 42), [0, 15, 30, 42, 45]);
assert.deepEqual(valoriSecondiRotellaTimer('pausa', 45), [0, 15, 30, 45]);
assert.deepEqual(valoriSecondiRotellaTimer('fermo', 58), [0, 15, 30, 45]);
assert.equal(valoriSecondiRotellaTimer('in-corso', 58).length, 60);
assert.deepEqual(minutiSecondiTimer({ stato: 'pausa', minuti: 1, secondi: 0, rimasti: 58 }), { minuti: 0, secondi: 58 });
assert.deepEqual(minutiSecondiTimer({ stato: 'pausa', minuti: 2, secondi: 45, rimasti: 162 }), { minuti: 2, secondi: 42 });
// Scaduto ad app chiusa: resta finito, non si perde né riparte.
assert.deepEqual(
  normalizzaTimerSalvato({ minuti: 2, secondi: 30, stato: 'in-corso', scadenza: adesso - 1 }, adesso),
  { minuti: 2, secondi: 30, stato: 'finito', scadenza: null, rimastiMs: 0, posizionePopup: 'basso', suonatoInApp: false, finitoInPrimoPiano: false, scadenzaFinito: adesso - 1 },
);
assert.equal(normalizzaTimerSalvato({ minuti: 99, secondi: 7, stato: 'boh' }, adesso).minuti, 10);
assert.equal(normalizzaTimerSalvato(null, adesso).minuti, 1);
// Posizione iniziale in basso; scelta swipe salvata resta;
// valori ignoti/assenti tornano in basso.
assert.equal(normalizzaTimerSalvato(null, adesso).posizionePopup, 'basso');
assert.equal(normalizzaTimerSalvato({ posizionePopup: 'basso' }, adesso).posizionePopup, 'basso');
assert.equal(normalizzaTimerSalvato({ posizionePopup: 'alto' }, adesso).posizionePopup, 'alto');
assert.equal(normalizzaTimerSalvato({ posizionePopup: 'centro' }, adesso).posizionePopup, 'basso');
// Partenza nuova da fermo: anche con vecchia posizione in alto,
// il pop-up riparte dal basso (swipe resta disponibile dopo).
impostaPosizionePopupTimer('alto');
avviaTimer();
assert.equal(fotoTimer().posizionePopup, 'basso');
// Swipe giù = bordo inferiore, su = bordo superiore, tocco = nulla.
assert.equal(posizionePopupDaSwipe(80), 'basso');
assert.equal(posizionePopupDaSwipe(-80), 'alto');
assert.equal(posizionePopupDaSwipe(10), null);
assert.equal(posizionePopupDaSwipe(-10), null);
// Impostazione diretta: secondi sempre su un quarto, minuti liberi.
impostaTimer(2, 50);
assert.deepEqual({ minuti: fotoTimer().minuti, secondi: fotoTimer().secondi, stato: fotoTimer().stato }, { minuti: 2, secondi: 45, stato: 'fermo' });
impostaTimer(10, 15);
assert.deepEqual({ minuti: fotoTimer().minuti, secondi: fotoTimer().secondi }, { minuti: 10, secondi: 15 });
// Pausa/ripresa esatte sul restante vero: 58 resta 58 e riparte
// da 58; 2:42 resta 42 e riparte da 2:42. Rotella minuti in
// pausa conserva il secondo preciso.
impostaTimer(1, 0);
avviaTimer();
pausaTimer();
impostaMinutiPausaTimer(0, 58);
assert.deepEqual({ stato: fotoTimer().stato, rimasti: fotoTimer().rimasti }, { stato: 'pausa', rimasti: 58 });
avviaTimer();
assert.equal(fotoTimer().rimasti, 58);
pausaTimer();
impostaMinutiPausaTimer(2, 42);
assert.deepEqual({ stato: fotoTimer().stato, rimasti: fotoTimer().rimasti }, { stato: 'pausa', rimasti: 162 });
avviaTimer();
assert.equal(fotoTimer().rimasti, 162);
pausaTimer();

// Cablaggio: pop-up globale nel layout, normale in Allenamento,
// pop-up ai bordi dell'app senza riferimento a barre, sopra ogni cosa.
const layout = fs.readFileSync(new URL('../app/layout.js', import.meta.url), 'utf8');
assert.match(layout, /TimerAllenamentoPopup/);
const componente = fs.readFileSync(new URL('../components/TimerAllenamento.js', import.meta.url), 'utf8');
assert.doesNotMatch(componente, /data-barra-sezione|header\.header|getBoundingClientRect/);
assert.match(componente, /timer-allenamento-popup-basso/);
assert.match(componente, /onPointerDown=\{inizioGesto\}/);
assert.match(componente, /onPointerMove=\{muoviGesto\}/);
assert.match(componente, /impostaPosizionePopupTimer\(posizione\)/);
assert.match(componente, /touchAction: 'none'/);
assert.match(componente, /data-no-pull-refresh="1"/);
assert.match(componente, /overscrollBehavior: 'none'/);
assert.match(componente, /zIndex: 1000/);
assert.match(componente, /normaleVisibile/);
// Switch unico play/pausa in barra e pop-up, niente stop: play
// parte e mostra pausa, pausa ferma ai secondi e mostra play;
// pausa SVG in rilievo come play; pop-up in pausa resta, col
// reset scompare.
assert.match(componente, /TastoPlayPausa/);
assert.match(componente, /rilievoIcona/);
assert.match(componente, /<rect x="5" y="4" width="5" height="16"/);
assert.match(componente, /<path d="M7 4\.5v15l13-7\.5z" \/>/);
assert.doesNotMatch(componente, /■|Stop timer|fermaTimer/);
assert.equal((componente.match(/<TastoPlayPausa/g) || []).length, 2);
// Barra Allenamento: solo rotelle regolabili/countdown, niente
// numero separato; riquadri e tasti alti 34px centrati nella
// barra 42px, numeri selezionati grandi 18 su righe 24 quasi a
// riempire il riquadro, simboli grandi (icona 20, reset 20);
// spazio secondi-play uguale a minuti-secondi (due punti larghi
// 8, marginLeft 12 sul play), play/reset vicini bordeaux con
// contorno e simboli bianchi; pop-up invariato (tasto 28,
// icona 15 di default).
assert.match(componente, /width: 42, height: 34, overflowY: bloccata \? 'hidden' : 'auto'/);
assert.match(componente, /height: 24, lineHeight: '24px'[^}]*fontSize: n === evidenziato \? 18 : 9\.5/);
assert.match(componente, /scrollTop \/ 24/);
assert.match(componente, /height: 42, margin: '-10px 0'/);
assert.match(componente, /const \{ minuti, secondi \} = minutiSecondiTimer\(timer\)/);
// Rotella secondi: quarti 00-15-30-45 in impostazione, tutti i
// 60 da bloccata per il countdown, in pausa quarti più secondo
// esatto rimasto (58/42 restano, niente snap a 45); reimposta
// solo scorrendo fino a un quarto. Minuti invariati 0-10, in
// pausa conservano il secondo preciso. Allineamento da codice
// ignora gli scroll intermedi: non reimposta il tempo in pausa.
assert.match(componente, /valori=\{valoriSecondiRotellaTimer\(timer\.stato, secondi\)\}/);
assert.match(componente, /if \(SECONDI_TIMER\.includes\(v\)\) impostaTimer\(minuti, v\)/);
assert.match(componente, /impostaMinutiPausaTimer\(v, secondi\)/);
assert.match(componente, /if \(e\.currentTarget\.scrollTop === allineamento\.current\) allineamento\.current = null;\s+return;/);
assert.match(componente, /valori=\{\[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10\]\} etichetta="Minuti timer"/);
assert.match(componente, /allineamento\.current = destinazione/);
assert.match(componente, /bloccata=\{bloccate\}/);
assert.doesNotMatch(componente, /minWidth: 42[^}]*formattaTimer\(timer\.rimasti\)/);
assert.equal((componente.match(/formattaTimer\(timer\.rimasti\)/g) || []).length, 2);
assert.match(componente, /<TastoPlayPausa stato=\{timer\.stato\} altezza=\{34\} dimensioneIcona=\{20\} stile=\{\{ \.\.\.btnBarra, marginLeft: 12 \}\} coloreIcona="#fff" \/>/);
assert.match(componente, /altezza = 28, dimensioneIcona = 15/);
assert.match(componente, /const btnBarra = \{ \.\.\.btn, background: GRADIENTE_BORDEAUX, color: '#fff', border: '1\.5px solid #fff'/);
assert.match(componente, /fontSize: 16, lineHeight: 1, width: 8, textAlign: 'center'/);
assert.match(componente, /\.\.\.btnBarra, height: 34, fontSize: 20/);
assert.doesNotMatch(componente, /height: 48|fontSize: 14, fontWeight: 800, color: n === valore/);
assert.match(componente, /timer\.stato === 'in-corso' \|\| timer\.stato === 'pausa' \|\| timer\.stato === 'finito'/);
const pullRefresh = fs.readFileSync(new URL('../components/PullRefresh.js', import.meta.url), 'utf8');
assert.match(pullRefresh, /\[data-no-pull-refresh\]/);
const lib = fs.readFileSync(new URL('../lib/timer-allenamento.js', import.meta.url), 'utf8');
assert.match(lib, /export const SECONDI_TIMER = \[0, 15, 30, 45\]/);
assert.match(lib, /secondi: normalizzaSecondiTimer\(secondi\)/);
assert.match(lib, /export function alternaTimer/);
assert.match(lib, /export function pausaTimer/);
assert.match(lib, /export function impostaPosizionePopupTimer/);
assert.match(lib, /posizionePopup/);
assert.doesNotMatch(lib, /fermaTimer/);
const scheda = fs.readFileSync(new URL('../app/cliente/scheda/[id]/page.js', import.meta.url), 'utf8');
assert.doesNotMatch(scheda, /data-barra-sezione/);
// Tutte le sezioni (Dati, Macro, Allenamento): abbassando la
// pagina, sopra Indietro/timer bordeaux continuo colore barra,
// niente bianco; niente più regola solo Allenamento.
assert.match(scheda, /className="no-stampa" data-barra-superiore="1"/);
assert.ok(scheda.includes('<span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />'), 'estensione bordeaux nella barra sezioni');
assert.equal(scheda.includes('barra-allenamento-scroll'), false, 'vecchia regola solo Allenamento eliminata');
assert.match(scheda, /sezione === 'allenamento' && <TimerAllenamento \/>/);
const css = fs.readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');
assert.match(css, /timer-allenamento-flash/);
assert.ok(css.includes('.barra-bordeaux-scroll{position:absolute;left:calc(50% - 50dvw);right:calc(50% - 50dvw);bottom:100%;height:100dvh;background-color:#4d0000;pointer-events:none}'), 'regola unica bordeaux continuo sopra le barre superiori abbassando la pagina');
assert.equal(css.includes('barra-allenamento-scroll'), false, 'vecchia regola solo Allenamento eliminata dal CSS');
assert.match(css, /\.timer-allenamento-popup \{ top: calc\(env\(safe-area-inset-top\) \+ 6px\)/);
assert.match(css, /\.timer-allenamento-popup-basso \{[^}]*100dvh - 46px - env\(safe-area-inset-bottom\)/);
// Fondo riquadri minuti/secondi grigio chiaro chiaro #F2F2F2;
// numeri, play/reset bordeaux e pop-up invariati.
assert.match(componente, /background: '#F2F2F2', borderRadius: 6/);
assert.ok(!componente.includes("background: '#fff', borderRadius: 6"), 'vecchio fondo bianco riquadri timer eliminato');
console.log('test-timer-allenamento ok');

// Punto 21: reload durante il countdown riprogramma i beep alla
// scadenza salvata. Primo piano+suono = ack, background = push.
assert.match(lib, /riprogrammaBeepCountdown/);
assert.match(lib, /Reload durante il countdown/);
assert.match(lib, /suonatoInApp: finitoInPrimoPiano && suonato/);
assert.match(lib, /visibilityState === 'visible'/);
// Pausa sul finito: pop-up visibile sull'ultimo countdown
// selezionato (01:30), pronto play, non 00:00.
assert.match(lib, /rimastiMs: \(stato\.minuti \* 60 \+ stato\.secondi\) \* 1000/);
assert.deepEqual(minutiSecondiTimer({ stato: 'pausa', minuti: 1, secondi: 30, rimasti: 90 }), { minuti: 1, secondi: 30 });
