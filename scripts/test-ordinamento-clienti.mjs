import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORDINAMENTI_CLIENTI, ordinaClienti, tempoUltimaProgrammazione } from '../lib/ordinamento-clienti.js';

const cliente = (id, nome, extra = {}) => ({ id, nome, stato: 'active', created_at: '2026-01-01T00:00:00Z', ...extra });
const scheda = (id, cliente_id, dataScheda, extra = {}) => ({
  id, cliente_id, created_at: extra.created_at || '2026-01-01T00:00:00Z',
  dati: { dataScheda, prossimoCheck: { data: extra.check || '' } },
});

const clienti = [
  cliente('vecchia', 'Zoe Vecchia'),
  cliente('nuova', 'Anna Nuova'),
  cliente('senza', 'Bruno Senza'),
  cliente('pari-b', 'Carlo Pari'),
  cliente('pari-a', 'Bea Pari'),
  cliente('invalida', 'Aldo Invalida'),
];
const schede = new Map([
  // Creata dopo ma datata prima: conta la data programmazione reale.
  ['vecchia', [scheda('s1', 'vecchia', '2026-11-01', { created_at: '2026-12-22T00:00:00Z' })]],
  ['nuova', [
    scheda('s2', 'nuova', '2026-10-01'),
    scheda('s3', 'nuova', '22-12-2026', { created_at: '2026-01-01T00:00:00Z' }),
  ]],
  ['pari-b', [scheda('s4', 'pari-b', '2026-12-01')]],
  ['pari-a', [scheda('s5', 'pari-a', '2026-12-01')]],
  ['invalida', [scheda('s6', 'invalida', '2026-02-31')]],
]);
assert.deepEqual(
  ordinaClienti(clienti, 'programmazione', schede).map((c) => c.id),
  ['nuova', 'pari-a', 'pari-b', 'vecchia', 'invalida', 'senza'],
  'ultima programmazione: recenti alto, vecchie basso, pari nome, senza/invalida fondo',
);
assert.equal(tempoUltimaProgrammazione(clienti[2], schede), null);
assert.equal(tempoUltimaProgrammazione(clienti[5], schede), null);

// Precedenze esistenti anche con la nuova opzione.
const precedenze = [
  cliente('pending-nuova', 'Pending', { stato: 'pending' }),
  cliente('spuntato-vecchio', 'Spuntato', { programmazione_da_sviluppare: true }),
  cliente('attivo-nuovo', 'Attivo'),
];
const schedePrecedenze = new Map([
  ['pending-nuova', [scheda('p1', 'pending-nuova', '2026-12-22')]],
  ['spuntato-vecchio', [scheda('p2', 'spuntato-vecchio', '2026-01-01')]],
  ['attivo-nuovo', [scheda('p3', 'attivo-nuovo', '2026-12-21')]],
]);
assert.deepEqual(
  ordinaClienti(precedenze, 'programmazione', schedePrecedenze).map((c) => c.id),
  ['spuntato-vecchio', 'attivo-nuovo', 'pending-nuova'],
);

// Opzioni esistenti invariate.
assert.deepEqual(ORDINAMENTI_CLIENTI.map((o) => o.etichetta), [
  'Data di iscrizione', 'Nome', 'Data prossimo check', 'Ultima programmazione',
]);
assert.deepEqual(
  ordinaClienti([cliente('b', 'Bruno'), cliente('a', 'Anna')], 'nome', new Map()).map((c) => c.id),
  ['a', 'b'],
);

// Cliente con icona notifica in alto; aperto con notifica resta
// in alto sopra gli altri notificati; alla chiusura (inAltoId
// azzerato, notifica letta) torna al suo posto nell'ordine scelto.
const elenco = [
  cliente('primo', 'Anna Primo'),
  cliente('notificato', 'Bruno Notificato'),
  cliente('aperto', 'Carlo Aperto'),
  cliente('ultimo', 'Zoe Ultimo'),
];
assert.deepEqual(
  ordinaClienti(elenco, 'nome', new Map(), { notificati: new Set(['notificato']) }).map((c) => c.id),
  ['notificato', 'primo', 'aperto', 'ultimo'],
  'notificato passa in alto, gli altri restano nell ordine scelto',
);
assert.deepEqual(
  ordinaClienti(elenco, 'nome', new Map(), { notificati: ['notificato', 'aperto'], inAltoId: 'aperto' }).map((c) => c.id),
  ['aperto', 'notificato', 'primo', 'ultimo'],
  'aperto con notifica resta in alto sopra gli altri notificati',
);
assert.deepEqual(
  ordinaClienti(elenco, 'nome', new Map(), { notificati: new Set(), inAltoId: null }).map((c) => c.id),
  ['primo', 'notificato', 'aperto', 'ultimo'],
  'chiusa la tendina e letta la notifica torna al suo posto',
);
// La notifica passa sopra anche spuntato e attesa; senza
// priorita le precedenze esistenti restano quelle di prima.
assert.deepEqual(
  ordinaClienti(precedenze, 'nome', new Map(), { notificati: new Set(['pending-nuova']) }).map((c) => c.id),
  ['pending-nuova', 'spuntato-vecchio', 'attivo-nuovo'],
);

const pagina = readFileSync(new URL('../app/coach/page.js', import.meta.url), 'utf8');
assert.ok(pagina.includes('const [clienteInAltoId, setClienteInAltoId] = useState(null);'), 'stato cliente in alto');
assert.ok(pagina.includes('setClienteInAltoId(haNotifica ? cliente.id : null);'), 'in alto solo se aperto con notifica');
assert.ok(pagina.includes('if (!aprendo) { setClienteInAltoId(null);'), 'chiusura torna al suo posto');
assert.ok(pagina.includes('inAlto: clienteInAltoId'), 'in alto ripristinato con la tendina dopo refresh');
assert.ok(pagina.includes('{ notificati: clientiConNotifica, inAltoId: clienteInAltoId }'), 'priorita passata alla regola unica');
assert.ok(pagina.includes("ORDINAMENTI_CLIENTI.some((o) => o.valore === oSalvato)"), 'scelta salvata include programmazione');
assert.ok(pagina.includes('ordinaClienti(clientiFiltrati.filter'), 'regola unica usata dal pannello');
assert.ok(pagina.includes('{ORDINAMENTI_CLIENTI.map((opzione, indice) =>'), 'nuova voce nel menu esistente');
assert.ok(!pagina.includes("if (ordinamento === 'check') { const diff = prossimoCheckCliente"), 'vecchia regola inline rimossa');

console.log('ordinamento clienti: ok');
