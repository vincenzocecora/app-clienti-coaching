// Pannello coach: tendina cliente aperta si chiude cliccando in
// qualsiasi punto fuori dalla sua card, stessa logica del ritocco
// sul nome. Dentro la card i comandi restano funzionanti.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const coach = readFileSync(new URL('../app/coach/page.js', import.meta.url), 'utf8');

// Card aperta e tasto nome marcati, una sola definizione ciascuno.
assert.equal((coach.match(/data-tendina-cliente-aperta=/g) || []).length, 1, 'marcatore card aperta unico');
assert.ok(coach.includes('data-tendina-cliente-aperta={aperta ? cliente.id : undefined}'), 'marcata solo la card aperta');
assert.equal((coach.match(/data-tendina-cliente-nome=/g) || []).length, 1, 'marcatore nome unico');

// Unico ascolto click sul documento, rimosso allo smontaggio.
// Solo click: scorrere la lista col dito non chiude la tendina.
assert.equal((coach.match(/addEventListener\('click'/g) || []).length, 1, 'un solo listener click');
assert.ok(coach.includes("document.addEventListener('click', gestisci)"), 'ascolto click documento');
assert.ok(coach.includes("document.removeEventListener('click', gestisci)"), 'listener rimosso');
assert.ok(!coach.includes("addEventListener('pointerdown'"), 'niente chiusura a pressione/scroll');
assert.ok(!coach.includes("addEventListener('touchstart'"), 'niente chiusura a tocco/scroll');

// Fuori vero chiude riusando apriChiudiSezione (segna letti e
// azzera sotto-tendine); dentro card, nome altro cliente (tendina
// singola: chiude questa e apre la sua), pop-up centrali modali e
// pop-up sul posto (portal su body, fuori dalla card: audit21
// punto 14) non chiudono e non segnano letti da questo percorso.
assert.ok(coach.includes("closest?.('[data-tendina-cliente-aperta], [data-tendina-cliente-nome], [data-popup-centrale=\"1\"], [data-popup-sul-posto]')"), 'esclusioni dentro/nome/centrale/sul-posto');
assert.ok(coach.includes('clienteApertoId(sezioniAperteRef.current)'), 'cliente aperto dallo stato corrente');
assert.ok(coach.includes('apriChiudiSezioneRef.current?.(cliente)'), 'chiusura stessa logica del nome');
assert.ok(coach.includes('apriChiudiSezioneRef.current = apriChiudiSezione'), 'logica sempre aggiornata');
// Apertura in attesa annullata da un click fuori.
assert.ok(coach.includes('clearTimeout(timerSezioneRef.current); timerSezioneRef.current = null;'), 'apertura in attesa annullabile');

console.log('test-tendina-cliente-chiudi-ovunque: ok');
