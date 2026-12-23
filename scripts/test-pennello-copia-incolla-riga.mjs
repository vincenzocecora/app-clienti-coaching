// Tasto pennello in editor: quadrato accanto a ogni esercizio,
// pop-up Copia/Incolla sul posto, copia tutta la riga tranne il
// nome, incolla preservando il nome, chiusura automatica 3 secondi.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const editor = readFileSync(new URL('../components/SchedaEditor.js', import.meta.url), 'utf8');
assert.ok(editor.includes('Copia o incolla la riga'));
assert.ok(editor.includes('width: 26, height: 26'));
assert.ok(!editor.includes('setTimeout(() => setPopUpPennello(null), 3000)'));
assert.ok(editor.includes('const { nome, kg, repChiuse, settimane, ...resto } = esercizio;'));
assert.ok(editor.includes('nome: nomeAttuale'));
assert.ok(editor.includes('const { nome, kg, repChiuse, settimane, ...valoriRiga } = incollata;'));
assert.ok(editor.includes('>Copia</button>'));
assert.ok(editor.includes('>Incolla</button>'));

console.log('test-pennello-copia-incolla-riga: ok');

assert.ok(editor.includes('if (popUpPennello?.pi === pi && popUpPennello?.ei === ei)'));

// Audit B7/B8: da aperto fondo bianco con segno bordeaux e
// icona sempre visibile (mai bianca su trasparente), senza
// ombra; pop-up sulla regola unica PopupSulPosto contesto coach.
assert.ok(editor.includes("background: popUpPennello?.pi === pi && popUpPennello?.ei === ei ? '#fff' : 'transparent'"));
assert.ok(editor.includes('fill="#4d0000"'));
assert.ok(!editor.includes('drop-shadow'));
assert.ok(editor.includes('contesto="coach"'));
assert.ok(!editor.includes('createPortal'));
