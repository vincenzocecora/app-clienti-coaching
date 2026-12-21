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

assert.ok(editor.includes("background: 'transparent'"));
assert.ok(editor.includes("border: 'none', boxShadow: 'none'"));
assert.ok(editor.includes("fill={popUpPennello?.pi === pi"));
