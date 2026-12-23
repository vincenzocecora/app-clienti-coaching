import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  alimentiPersonalizzatiCanonici,
  erroreNomeAlimentoCreato,
  modificaAlimentoPersonalizzato,
  normalizzaAlimentiPersonalizzati,
} from '../lib/alimenti-personalizzati.js';

// Nome già nel database base: vietato, anche con maiuscole/spazi diversi.
assert.match(erroreNomeAlimentoCreato('  petto   DI pollo ', []), /già un alimento.*database.*Petto di pollo/i);
// Nome già creato dal cliente: vietato case-insensitive.
assert.match(
  erroreNomeAlimentoCreato('SKYR BIANCO', [{ nome: 'Skyr bianco', kcal: 60, c: 4, p: 10, g: 0 }]),
  /già un alimento creato.*Skyr bianco/i,
);
// Nome nuovo libero; in modifica il proprio nome è escluso, un altro no.
assert.equal(erroreNomeAlimentoCreato('Skyr bianco', []), '');
assert.equal(
  erroreNomeAlimentoCreato('skyr bianco', [{ nome: 'Skyr bianco' }], { escludiNome: 'Skyr bianco' }),
  '',
);
assert.match(
  erroreNomeAlimentoCreato('Avena', [{ nome: 'Skyr bianco' }], { escludiNome: 'Skyr bianco' }),
  /database.*Avena/i,
);
assert.match(erroreNomeAlimentoCreato('   ', []), /Scrivi il nome/);

// Normalizzazione: niente doppioni per nome, vince la prima copia.
assert.deepEqual(
  normalizzaAlimentiPersonalizzati([
    { nome: ' Skyr  bianco ', kcal: 60 },
    { nome: 'skyr bianco', kcal: 99 },
    { nome: '', kcal: 1 },
    null,
  ]).map((a) => [a.nome, a.kcal]),
  [['Skyr bianco', 60]],
);

// Migrazione senza revisione: unione di tutte le programmazioni.
const migrazione = alimentiPersonalizzatiCanonici([
  { id: 2, dati: { alimentiPersonalizzati: [{ nome: 'Nuovo', kcal: 10, c: 1, p: 1, g: 0 }] } },
  { id: 1, dati: { alimentiPersonalizzati: [{ nome: 'Vecchio', kcal: 20, c: 2, p: 2, g: 0 }] } },
]);
assert.deepEqual(migrazione.alimenti.map((a) => a.nome), ['Nuovo', 'Vecchio']);
assert.equal(migrazione.daPropagare, true);
assert.ok(migrazione.meta.revisione > 0);

// Revisione più alta vince: eliminazione/modifica non ricompaiono
// da programmazione vecchia o Cestino con revisione più bassa.
const canonico = alimentiPersonalizzatiCanonici([
  {
    id: 3,
    dati: {
      alimentiPersonalizzati: [{ nome: 'Skyr bianco', kcal: 65, c: 4, p: 11, g: 0 }],
      alimentiPersonalizzatiMeta: { versione: 1, revisione: 2000 },
    },
  },
  {
    id: 2,
    dati: {
      alimentiPersonalizzati: [
        { nome: 'Skyr bianco', kcal: 60, c: 4, p: 10, g: 0 },
        { nome: 'Eliminato', kcal: 1, c: 0, p: 0, g: 0 },
      ],
      alimentiPersonalizzatiMeta: { versione: 1, revisione: 1000 },
    },
  },
]);
assert.deepEqual(canonico.alimenti.map((a) => [a.nome, a.kcal]), [['Skyr bianco', 65]]);
assert.equal(canonico.meta.revisione, 2000);
assert.equal(canonico.daPropagare, true);

// Modifica valori/nome: kcal vuote calcolate, negativi rifiutati.
const modificato = modificaAlimentoPersonalizzato(
  { nome: 'Skyr bianco', kcal: 60, c: 4, p: 10, g: 0, zuccheri: 4 },
  { nome: 'Skyr proteico', kcal: '', c: '3,5', p: 11, g: 0 },
);
assert.equal(modificato.alimento.nome, 'Skyr proteico');
assert.equal(modificato.alimento.kcal, 58);
assert.equal(modificato.alimento.c, 3.5);
assert.ok(modificato.alimento.zuccheri <= 3.5);
assert.match(
  modificaAlimentoPersonalizzato({ nome: 'X' }, { nome: 'X', kcal: '', c: -1, p: 1, g: 1 }).errore,
  /non negativi/,
);

// UI/percorso: MOD e X solo creati, pop-up centrali unici, regola
// doppioni in creazione manuale e salvataggio web/barcode, handler
// unico con propagazione revisionata a tutte le programmazioni.
const database = readFileSync(new URL('../components/DatabaseAlimenti.js', import.meta.url), 'utf8');
assert.match(database, /creato && onModifica[\s\S]*?<TastoMod suBordeaux/);
assert.match(database, /creato && onElimina[\s\S]*?<TastoX suBordeaux/);
assert.match(database, /titolo="Modifica alimento"[\s\S]*sottotitolo="Valori per 100g\. La modifica vale in tutte le programmazioni\."/);
assert.match(database, /titolo="Eliminare l’alimento\?"[\s\S]*testoConferma="Elimina"/);
assert.doesNotMatch(database, /data-bounce/);

for (const file of ['GeneratoreAlimentare.js', 'CalcolatriceMacro.js']) {
  const codice = readFileSync(new URL(`../components/${file}`, import.meta.url), 'utf8');
  assert.match(codice, /erroreNomeAlimentoCreato\(alimento\.nome/, file);
  assert.match(codice, /erroreNomeAlimentoCreato\((personalizzato|nuovoAlimento)\.nome/, file);
}
const confermaWeb = readFileSync(new URL('../components/ConfermaAlimentoWeb.js', import.meta.url), 'utf8');
assert.match(confermaWeb, /typeof esito === 'string'[\s\S]*setErrore\(esito\)/);

const paginaCliente = readFileSync(new URL('../app/cliente/scheda/[id]/page.js', import.meta.url), 'utf8');
assert.match(paginaCliente, /alimentiPersonalizzatiCanonici\(priorita\)/);
assert.match(paginaCliente, /sincronizzaCondivisiAltreSchede/);
assert.match(paginaCliente, /propagazioneNecessaria\(revisioneAlimentiPersonalizzati\(attuale\.dati\),/); // regola unica revisioni punto 13
assert.doesNotMatch(paginaCliente, /onAlimentiPersonalizzati=\{aggiornaAlimentiPersonalizzati\}/);
const alimentazione = readFileSync(new URL('../components/AlimentazioneUnica.js', import.meta.url), 'utf8');
assert.match(alimentazione, /<ConsigliDatabase[^>]*onAlimentiPersonalizzati=\{aggiornaAlimentiPersonalizzati\}/);

const offline = readFileSync(new URL('../lib/offline.js', import.meta.url), 'utf8');
assert.match(offline, /revisioneAlimentiPersonalizzati\(server\) >= revisioneAlimentiPersonalizzati\(locale\)/);

console.log('test-alimenti-personalizzati: ok');
