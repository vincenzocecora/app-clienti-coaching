// Batch 2026-12-24 confermato da Vincenzo: COACH nel pannello
// grande e centrata in verticale (21px, grigio sfumato), mai in
// editor; tasto < editor con angolo aperto; barra editor < +
// Salva a sinistra, aggiorna
// e undo a destra; Esporta PDF accanto a Incolla a fondo editor;
// feedback macro e andamento peso fuori dal PDF, riquadri PDF
// continui senza spazi di fine pagina; tendina Andamento peso in
// editor sotto il feedback; MASSAGRASSA-RANGE M/F e BMI-RANGE
// unici righe scorrevoli.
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

// COACH grande e centrata: unica regola h1 pannello 21px,
// gradiente invariato, vecchia dimensione 15px eliminata,
// nessuna scritta in editor.
assert.ok(!coach.includes('titolo-coach-pannello'), 'vecchia classe ingrandimento eliminata');
assert.ok(coach.includes("backgroundImage: 'var(--gradiente-testo)'") && coach.includes('>COACH</h1>'));
assert.ok(css.includes('.pannello-coach h1 { font-size: 21px; line-height: 1;'), 'COACH 21px unica regola');
assert.ok(!css.includes('.pannello-coach h1 { font-size: 15px;'), 'vecchia dimensione COACH eliminata');
assert.ok(!css.includes('titolo-coach-pannello') && !css.includes('clamp(15px, 6.2vw, 30px)'), 'vecchie regole COACH eliminate');
assert.ok(!editorPagina.includes('>COACH<'), 'nessuna scritta COACH in editor');

// Barra editor: ordine <, Salva, poi a destra aggiorna, undo.
const barra = editorPagina.slice(editorPagina.indexOf('barra-editor'), editorPagina.indexOf('SchedaEditor dati='));
assert.ok(barra.indexOf('TastoIndietro variante="editor"') < barra.indexOf('>Salva</button>'), '< prima di Salva');
assert.ok(barra.indexOf('>Salva</button>') < barra.indexOf('PulsanteRefresh variante="editor"'), 'aggiorna a destra');
assert.ok(barra.indexOf('PulsanteRefresh variante="editor"') < barra.indexOf('aria-label="Annulla operazione"'), 'aggiorna prima di undo');
assert.ok(barra.includes("marginLeft: 'auto'"), 'aggiorna/undo attaccati a destra');
assert.ok(!editorPagina.includes('>exp</button>'), 'exp eliminato');
assert.ok(tasto.includes('aria-label="Torna al pannello"') && tasto.includes('viewBox="0 0 20 30"') && tasto.includes('d="M16 2 L4 15 L16 28"'), '< con angolo aperto');
assert.ok(!tasto.includes('&lt;</button>'), 'vecchio < testuale eliminato');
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

// MASSAGRASSA-RANGE in fondo BIA e BMI-RANGE nel riquadro:
 // unici righe TestoScorrevole, vecchie due righe e vecchia
 // etichetta via. In stampa/PDF la stessa classe .riga-range va
 // a capo e mostra i testi interi.
assert.ok(dati.includes('<TestoScorrevole className="riga-range riga-range-bordeaux">BMI-RANGE:'));
assert.ok(dati.includes('<TestoScorrevole className="riga-range riga-range-bia">{testoMassaGrassaRange(sesso)}</TestoScorrevole>'));
assert.ok(editor.includes('<RigaMassaGrassaRange sesso={dati.sesso} />'), 'editor: riga in fondo BIA');
assert.ok(dati.indexOf('visualizzazioneCliente ? BIA_CAMPI_CLIENTE : BIA_CAMPI') < dati.indexOf('{conRange && <RigaMassaGrassaRange'),
  'anteprima cliente PDF: riga BIA sotto tutti i valori, BMR ultimo incluso');
assert.ok(dati.includes('MASSAGRASSA-RANGE (M): <8% Atleta · 8–14% Fitness · 14–18% Normale · 18–24% Alta · >24% Elevata'));
assert.ok(dati.includes('MASSAGRASSA-RANGE (F): <14% Atleta · 14–18% Fitness · 18–24% Normale · 24–33% Alta · >33% Elevata'));
assert.ok(!dati.includes('B.M.I.-range') && !css.includes('B.M.I.-range'), 'vecchia etichetta B.M.I.-range eliminata');
assert.ok(css.includes('.riga-range, .riga-range * { white-space: normal !important; overflow: visible !important; transform: none !important; }'), 'PDF/stampa: entrambe le righe range intere a capo');
assert.ok(dati.includes('25,0–29,9 sovrappeso · 30,0–34,9 obesità I'));
assert.ok(!css.includes('.bmi-range') && !dati.includes('bmi-range'), 'vecchia classe bmi-range eliminata');
assert.ok(css.includes('.riga-range, .riga-range * { font-size: 8px;'), 'righe range piccole, anche testo interno anteprima');
assert.ok(css.includes('.riga-range-bordeaux, .riga-range-bordeaux * { color: var(--grigio-testo-secondario); }'), 'BMI-RANGE #D8D8D8 su bordeaux');
assert.ok(css.includes('.riga-range-bia, .riga-range-bia * { color: var(--grigio-testo-secondario); }'), 'MASSAGRASSA-RANGE #555 su fondo chiaro BIA');
assert.ok(css.includes('-webkit-text-size-adjust: none; text-size-adjust: none; }'), 'righe range carattere bloccato uguale editor/cliente, niente ingrandimento automatico');
assert.ok(dati.includes('Massa grassa: <strong className="numero-massa-grassa-percentuale">') && !dati.includes('Massa grassa %:') && !dati.includes('Massa magra %'), 'Massa grassa in alto nel riquadro, % solo unità');
console.log('test-editor-barra-pdf-peso-bmi-coach: OK');
