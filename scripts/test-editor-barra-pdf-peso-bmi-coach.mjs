// Batch 2026-12-24 confermato da Vincenzo: COACH più grande nello
// spazio tra i tasti; barra editor < + Salva a sinistra, aggiorna
// e undo a destra; Esporta PDF accanto a Incolla a fondo editor;
// feedback macro e andamento peso fuori dal PDF, riquadri PDF
// continui senza spazi di fine pagina; tendina Andamento peso in
// editor sotto il feedback; B.M.I.-range unico rigo scorrevole.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const coach = leggi('app/coach/page.js');
const editorPagina = leggi('app/coach/scheda/[id]/page.js');
const editor = leggi('components/SchedaEditor.js');
const vista = leggi('components/SchedaView.js');
const dati = leggi('components/DatiScheda.js');
const cliente = leggi('app/cliente/page.js');
const andamento = leggi('components/AndamentoPeso.js');
const tasto = leggi('components/TastoIndietro.js');
const css = leggi('app/globals.css');

// COACH adattato allo spazio disponibile, gradiente invariato.
assert.ok(coach.includes('className="titolo-coach-pannello"'));
assert.ok(coach.includes("backgroundImage: 'var(--gradiente-testo)'"));
assert.ok(css.includes('.pannello-coach .titolo-coach-pannello { flex: 1 1 auto;'));
assert.ok(css.includes('font-size: clamp(15px, 6.2vw, 30px)'));

// Barra editor: ordine <, Salva, poi a destra aggiorna, undo.
const barra = editorPagina.slice(editorPagina.indexOf('barra-editor'), editorPagina.indexOf('SchedaEditor dati='));
assert.ok(barra.indexOf('TastoIndietro variante="editor"') < barra.indexOf('>Salva</button>'), '< prima di Salva');
assert.ok(barra.indexOf('>Salva</button>') < barra.indexOf('PulsanteRefresh variante="editor"'), 'aggiorna a destra');
assert.ok(barra.indexOf('PulsanteRefresh variante="editor"') < barra.indexOf('aria-label="Annulla operazione"'), 'aggiorna prima di undo');
assert.ok(barra.includes("marginLeft: 'auto'"), 'aggiorna/undo attaccati a destra');
assert.ok(!editorPagina.includes('>exp</button>'), 'exp eliminato');
assert.ok(tasto.includes('aria-label="Torna al pannello"') && tasto.includes('&lt;</button>'), 'semplice <');
assert.ok(!tasto.includes('← Torna al pannello'), 'vecchia scritta eliminata');

// Fondo editor: Copia, Incolla, Esporta PDF, Invia.
const fondo = editorPagina.slice(editorPagina.indexOf('>Copia</button>'));
assert.ok(fondo.indexOf('>Copia</button>') < fondo.indexOf('>Incolla</button>'));
assert.ok(fondo.indexOf('>Incolla</button>') < fondo.indexOf('>Esporta PDF</button>'));
assert.ok(fondo.indexOf('>Esporta PDF</button>') < fondo.indexOf('>Invia</button>'));

// PDF: feedback escluso in vista ed editor, andamento escluso,
// niente break-inside avoid / spazi di fine pagina.
assert.ok(vista.includes('<div className="no-stampa">\n          <NoteGenerali titolo="Feedback su macro e kcal"'));
assert.ok(editor.includes('<div className="no-stampa">\n            <NoteGenerali compatta titolo="Feedback su macro e kcal"'));
assert.ok(andamento.includes('className="no-stampa"') && andamento.includes('Andamento peso'));
assert.ok(css.includes('.sezione { break-inside: auto; }'));
assert.ok(!css.includes('break-inside: avoid'), 'vecchia regola pagine eliminate');

// Andamento peso unico: editor sotto feedback, cliente riusa lo
// stesso contenuto, vecchia copia GraficoPeso cliente eliminata.
assert.ok(editor.indexOf('Feedback su macro e kcal') < editor.indexOf('<TendinaAndamentoPeso pesi={pesiCliente} />'));
assert.ok(editorPagina.includes("from('checks').select('peso, created_at')"));
assert.ok(editorPagina.includes('pesiCliente={pesiCliente}'));
assert.ok(cliente.includes('<ContenutoAndamentoPeso pesi={pesi}'));
assert.ok(!cliente.includes('function GraficoPeso'), 'grafico duplicato eliminato');
assert.ok(andamento.includes('export function GraficoPeso') && andamento.includes('Storico'));

// B.M.I.-range: unico rigo TestoScorrevole, vecchie due righe via.
assert.ok(dati.includes('<TestoScorrevole className="bmi-range">B.M.I.-range:'));
assert.ok(dati.includes('25,0–29,9 sovrappeso · 30,0–34,9 obesità I'));
assert.ok(!css.includes('.bmi-range > div'), 'vecchia regola due righe eliminata');
console.log('test-editor-barra-pdf-peso-bmi-coach: OK');
