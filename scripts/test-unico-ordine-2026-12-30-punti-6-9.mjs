// Unico ordine 2026-12-30, punti 6-9:
// 6) Gap HOME unico 10px tra tutte le sezioni, invariato chiuse/
//    aperte/nuovi messaggi; sopra Programmazioni 22, contatti 18.
// 7) Tendine HOME una alla volta: chiude completa la vecchia, poi
//    apre la nuova (callback chiusura finita); Andamento pagina
//    subito e ritorno tutte chiuse; bolle/read Chat invariati;
//    invio messaggio passa dalla stessa coda.
// 8) Via parola PROGRAMMA: sola lettera grande centrata nella
//    larghezza ex parola, box 42/font 34, niente cerchio,
//    cliente/editor/PDF, editor inverti invariato.
// 9) Settimana selezionata pillola bordeaux in rilievo rientrata
//    2px, altri numeri invariati, cliente/editor/PDF.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const home = leggi('app/cliente/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const tendina = leggi('components/Tendina.js');
const cliente = leggi('components/SchedaView.js');
const editor = leggi('components/SchedaEditor.js');
const css = leggi('app/globals.css');

// --- Punto 6: gap unico invariato ---
assert.ok(home.includes("display: 'flex', flexDirection: 'column', gap: 10, marginTop: 22"), 'gap 10 tra tutte, sopra 22');
assert.ok(!home.includes('gap: chatAperta') && !home.includes('? 14 : 32'), 'vecchio gap condizionale Chat eliminato');
assert.ok(home.includes('className="contatti-propri" style={{ marginTop: 18 }}'), 'contatti 18 sotto Chat');
assert.ok(!home.includes('contatti-propri" style={{ marginTop: 30 }}'), 'vecchi contatti 30 eliminati');

// --- Punto 7: stato unico + coda chiusura completa ---
assert.ok(home.includes("const [tendinaAperta, setTendinaAperta] = useState(null);"), 'stato unico tendina HOME, tutte chiuse in partenza');
assert.ok(home.includes("const progAperto = tendinaAperta === 'programmazioni';"), 'Programmazioni dallo stato unico');
assert.ok(home.includes("const alimentazioneAperta = tendinaAperta === 'alimentazione';"), 'Alimentazione dallo stato unico');
assert.ok(home.includes("const chatAperta = tendinaAperta === 'chat';"), 'Chat dallo stato unico');
assert.ok(!home.includes('setProgAperto') && !home.includes('setChatAperta'), 'vecchi stati separati eliminati');
assert.ok(alimentazione.includes('export function CardAlimentazioneHome({ schede, aperto, onToggle, onChiusuraCompleta, onApri, gestioneCoach = false })'), 'Alimentazione controllata dall esterno');
assert.ok(!alimentazione.includes('const [aperto, setAperto] = useState(false);'), 'vecchio stato interno Alimentazione eliminato');
// Aprendo una nuova: vecchia in chiusura, nessuna aperta, nuova in coda.
assert.ok(home.includes('prossimaTendinaRef.current = nome;\n      impostaTendinaInChiusura(tendinaApertaRef.current);\n      impostaTendinaAperta(null);'), 'nuova in coda, vecchia chiude, istante tutte chiuse');
// La nuova parte solo dal callback di chiusura completa.
assert.ok(home.includes('const chiusuraTendinaHomeCompleta = (nome) => {'), 'callback chiusura completa');
assert.ok(home.includes('if (prossima) impostaTendinaAperta(prossima);'), 'apre la prossima solo a chiusura finita');
assert.ok(tendina.includes('onChiusuraCompletaRef.current?.(); }, durata + 10)'), 'callback dopo durata reale misurata');
assert.ok(tendina.includes('if (aperto || !montato) return undefined;'), 'niente callback spurio da tendina mai aperta');
for (const nome of ['programmazioni', 'alimentazione', 'chat']) {
  assert.ok(home.includes(`onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('${nome}')}`), `callback chiusura ${nome}`);
  assert.ok(home.includes(`alternaTendinaHome('${nome}')`), `tocco ${nome} dalla regola unica`);
}
assert.ok(alimentazione.includes('<Tendina aperto={aperto} onChiusuraCompleta={onChiusuraCompleta}>'), 'Alimentazione passa il callback alla Tendina');
// Tocchi rapidi: ultimo vince, ritocco sulla prossima annulla la coda.
assert.ok(home.includes('if (prossimaTendinaRef.current === nome) {\n      prossimaTendinaRef.current = null;'), 'ritocco annulla la prossima in coda');
// Andamento: pagina subito, ritorno tutte chiuse.
assert.ok(home.includes("onClick={() => { chiudiTutteTendineHome(); apriVista('peso'); }}"), 'Andamento subito, tendine azzerate');
// Bolle/read/numerino Chat invariati.
assert.ok(home.includes('{!chatAperta && nuoviCoach.length > 0 && ('), 'bolle nuovi messaggi a Chat chiusa');
assert.ok(home.includes('if (!chatAperta || !userId || modalitaCoach) return;'), 'read solo a Chat davvero aperta');
assert.ok(home.includes('impostaNumerino(messaggi.filter'), 'numerino invariato');
// Invio messaggio: stessa coda, mai apertura diretta.
assert.equal((home.match(/apriTendinaHome\('chat'\);/g) || []).length, 3, 'invio offline/coach/online dalla stessa coda');

// --- Punto 8: sola lettera grande centrata, niente cerchio ---
for (const [nome, sorgente] of [['cliente/PDF', cliente], ['editor', editor]]) {
  assert.ok(!sorgente.includes('titolo-programma-parola'), `${nome}: parola PROGRAMMA eliminata`);
  assert.ok(sorgente.includes('aria-label={`Programma ${pr.nome}`}'), `${nome}: aria Programma lettera conservata`);
  assert.ok(sorgente.includes('className="titolo-programma-lettera"'), `${nome}: lettera presente`);
}
assert.ok(!css.includes('.titolo-programma-parola'), 'regola parola eliminata, nessuna sovrapposta');
assert.ok(css.includes('.riga-programma-settimana .titolo-programma { flex: 0 0 70px; width: 70px; display: flex; flex-direction: column; align-items: center; justify-content: center;'), 'centrata nella larghezza ex parola');
assert.ok(css.includes('.titolo-programma-lettera { display: flex; align-items: center; justify-content: center; height: 42px; font-size: 34px; font-weight: 800; line-height: 1; color: var(--bordeaux); }'), 'box 42 font 34 bordeaux, niente cerchio/fondo');
assert.ok(editor.includes('aria-label={`Inverti programma ${pr.nome}`}') && editor.includes('setPopUpInverti(popUpInverti === pi ? null : pi)'), 'editor inverti programmi invariato');

// --- Punto 9: ruota settimana, pillola bordeaux ferma al centro ---
assert.ok(css.includes('.selezione-settimana-pillola-ferma { position: absolute; left: 50%; top: 50%; z-index: 2; width: 54px; height: 30px; transform: translate(-50%, -50%); border-radius: 999px; background: var(--gradiente-bordeaux); box-shadow: inset 0 0 0 1px #330000, inset 0 2px 0 rgba(255,255,255,.35), inset 0 -2px 3px rgba(0,0,0,.35); pointer-events: none; }'), 'pillola bordeaux ferma al centro in rilievo');
assert.ok(!css.includes('.selezione-settimana-numero.attiva { background: var(--gradiente-bordeaux); color: #fff; border-radius: 6px; }'), 'vecchio rettangolo radius 6 eliminato');
assert.ok(css.includes('.selezione-settimana-numero { flex: 0 0 42px; width: 42px; height: 30px; min-height: 30px; padding: 0; border: none; background: transparent; color: var(--testo); font-size: 17px; font-weight: 800; line-height: 1; border-radius: 999px; display: flex; align-items: center; justify-content: center; scroll-snap-align: center;'), 'fuori dalla pillola solo numero nudo, passo 42');
assert.ok(!css.includes('.selezione-settimana-numero + .selezione-settimana-numero'), 'separatore eliminato');

console.log('unico ordine 2026-12-30 punti 6-9 ok');
