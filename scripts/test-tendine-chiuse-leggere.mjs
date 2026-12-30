// Punto 5: contenuti tendine chiuse non montati/focusabili
// (select alimenti Calcolatrice ~1320 option per pasto), caricati
// all'apertura, stato/comportamento identici, animazione tendina
// mantenuta.
// Punto 20: tendine calendario/promemoria una sola aperta anche
// con tocchi rapidi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const tendina = leggi('components/Tendina.js');
const css = leggi('app/globals.css');
const coach = leggi('app/coach/page.js');
const calcolatrice = leggi('components/GeneratoreUnico.js');

// Chiusa: contenuto fuori dal DOM; aperta: montato; chiusura:
// smontato solo a animazione finita (durata dinamica misurata
// sull'altezza reale + 10 ms).
assert.ok(tendina.includes('{montato ? children : null}'));
assert.ok(tendina.includes('const [montato, setMontato] = useState(aperto);'));
assert.ok(tendina.includes('setTimeout(() => { setMontato(false); onChiusuraCompletaRef.current?.(); }, durata + 10)'));
assert.ok(css.includes('.tendina-griglia { display: grid; grid-template-rows: 0fr; transition: grid-template-rows var(--durata-tendina) ease; }'));
assert.ok(css.includes('.tendina-griglia.aperta { grid-template-rows: 1fr; }'));
// Apertura animata da 0fr: classe aperta dopo il primo layout.
assert.ok(tendina.includes('void ref.current.offsetHeight;'));
assert.ok(tendina.includes('setClasseAperta(true);'));
// Non focusabile da chiusa/in chiusura.
assert.ok(tendina.includes('ref.current.inert = !aperto;'));
assert.ok(tendina.includes('aria-hidden={!aperto}'));
// Generatore: contenuto pasto dentro la tendina; la lente apre
// l'elenco completo sul posto, nessuna lista lunga montata e
// nessun pop-up centrale Aggiungi (eliminato 2026-12-30).
assert.ok(calcolatrice.includes('<Tendina aperto={aperto}>'));
assert.ok(calcolatrice.includes('PopupRisultatiRicerca') && !calcolatrice.includes('PopupAggiungiAlimento'));
assert.ok(!calcolatrice.includes('alimentiOrdinati'));
// Stato identico alla riapertura: calendario e promemoria tengono
// vista/selezione in memoria di modulo allo smontaggio.
const calendario = leggi('components/CalendarioCoach.js');
assert.ok(calendario.includes('let vistaCalendarioInMemoria = null;'));
assert.ok(calendario.includes('vistaCalendarioInMemoria = { meseVista, giornoSel, aggiunta, elencoAperto };'));
const promemoria = leggi('components/PromemoriaPesoCoach.js');
assert.ok(promemoria.includes('let selezionePromemoriaInMemoria = null;'));
assert.ok(promemoria.includes('selezionePromemoriaInMemoria = { giorno: giornoSel, ora: oraSel, clienteSel };'));

// Punto 20: handler unico, un solo timer di apertura ritardata,
// annullato a ogni nuovo tocco; mai entrambe aperte.
assert.ok(coach.includes('const alternaTendinaBarra = (quale) => {'));
assert.ok(coach.includes("onClick={() => alternaTendinaBarra('calendario')}"));
assert.ok(coach.includes("onClick={() => alternaTendinaBarra('promemoria')}"));
assert.ok(coach.includes('clearTimeout(tendinaBarraTimerRef.current);'));
assert.ok(coach.includes('if (inAttesa === quale) return;'));
assert.ok(!coach.includes('setTimeout(() => setCalendarioAperto(true), 280)'));
assert.ok(!coach.includes('setTimeout(() => setPromemoriaPesoAperto(true), 280)'));
assert.ok(coach.includes('if (riapri) { setPromemoriaPesoAperto(false); setCalendarioAperto(true); }'));

console.log('test-tendine-chiuse-leggere: ok');
