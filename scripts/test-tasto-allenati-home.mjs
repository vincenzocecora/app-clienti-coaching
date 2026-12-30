import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { percorsoSchedaClienteCoach } from '../lib/home-cliente-coach.js';

const home = readFileSync(new URL('../app/cliente/page.js', import.meta.url), 'utf8');

// Tasto ALLENATI: cerchio argento 64 sotto INFO, bilanciere bordeaux,
// titolo sotto il cerchio, apre l'Allenamento dell'ultima programmazione.
assert.ok(home.includes("percorsoSchedaClienteCoach(primaScheda.id, userId, 'allenamento')"), 'casetta coach: ultima programmazione del cliente, sezione Allenamento');
assert.ok(home.includes('`/cliente/scheda/${primaScheda.id}?sezione=allenamento`'), 'cliente: ultima programmazione, sezione Allenamento');
assert.ok(home.includes('{primaScheda && ('), 'senza programmazione il tasto resta nascosto');
assert.ok(home.includes("width: 64, height: 64, borderRadius: '50%', backgroundImage: 'var(--gradiente-argento)'"), 'cerchio argento 64px');
assert.ok(home.includes('stroke="#4d0000"'), 'bilanciere bordeaux');
assert.ok(home.includes('>ALLENATI</span>'), 'titolo ALLENATI sotto il cerchio');
assert.ok(home.includes('data-bounce="1" aria-label="Allenati:'), 'bounce come gli altri tasti HOME');

// Percorso casetta con sezione: cliente resta, sezione aggiunta.
const id = '123e4567-e89b-12d3-a456-426614174000';
assert.equal(percorsoSchedaClienteCoach('scheda-1', id, 'allenamento'), `/cliente/scheda/scheda-1?cliente=${id}&sezione=allenamento`);
assert.equal(percorsoSchedaClienteCoach('scheda-1', id), `/cliente/scheda/scheda-1?cliente=${id}`);
console.log('test-tasto-allenati-home ok');

// Tasto MANGIA: stessa riga a destra, spia motore TARGET bordeaux,
// apre direttamente il Generatore, nascosto senza programmazione.
assert.ok(home.includes("onClick={() => { chiudiTutteTendineHome(); apriVista('generatore'); }}"), 'apre direttamente il Generatore, tendine azzerate');
assert.ok(home.includes('url(/logo-target-motore.png)'), 'spia motore esistente TARGET');
assert.ok(home.includes('>MANGIA</span>'), 'titolo MANGIA sotto il cerchio');
assert.ok(home.includes('right: 0, top: 44, width: 64') && home.includes('left: 0, top: 44, width: 64'), 'centro cerchi allineato centro logo (top 44), stessa riga simmetrica');
assert.equal((home.match(/\{primaScheda && \(/g) || []).length, 2, 'entrambi nascosti senza programmazione');
console.log('test-tasto-generatore-home ok');
