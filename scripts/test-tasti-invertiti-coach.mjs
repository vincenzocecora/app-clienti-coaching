// Pannello ed editor coach: inversione dei soli colori dei tasti.
// Primari bordeaux/bianchi -> bianchi/bordeaux, secondari
// bianchi/bordeaux -> bordeaux/bianchi, pericolo -> bordeaux/bianco.
// Salva e campanella invariati; anteprima/scheda cliente non toccate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');
const pannello = leggi('app/coach/page.js');
const editorPagina = leggi('app/coach/scheda/[id]/page.js');
const editor = leggi('components/SchedaEditor.js');
const note = leggi('components/NoteGenerali.js');
const campanella = leggi('components/CampanellaNotifiche.js');
const schedaCliente = leggi('components/SchedaView.js');
const tastoAggiungi = leggi('components/TastoAggiungi.js');

assert.ok(css.includes('.pannello-coach .btn, .barra-editor .btn, .scheda-editor .btn, .btn.btn-invertito-coach { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; }'), 'primari pannello/editor bianchi/bordeaux');
assert.ok(css.includes('.pannello-coach .btn.secondario, .barra-editor .btn.secondario, .scheda-editor .btn.secondario, .btn.btn-invertito-coach.secondario { background: var(--gradiente-argento); color: var(--bordeaux); border: 1px solid var(--bordeaux); }'), 'secondari pannello/editor bordeaux/bianchi');
assert.ok(css.includes('.pannello-coach .btn.pericolo, .barra-editor .btn.pericolo, .scheda-editor .btn.pericolo, .btn.btn-invertito-coach.pericolo { background: var(--gradiente-argento); color: var(--bordeaux); border: 1px solid var(--bordeaux); }'), 'pericolo pannello bordeaux/bianco');
assert.ok(css.includes('.btn.secondario { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; }'), 'base cliente/resto invariata');

// Anteprima approvata pannello: "+ Nuova" a sinistra con fondo
// trasparente, testo bordeaux e bordo bordeaux tratteggiato;
// Programmazione bianco, Invia bianco senza più fondo bordeaux
// inline. "+ Nuova"
// sta nel gruppo sinistro (dopo Riattiva per i disattivati), mentre
// Rinomina/Disattiva/Elimina restano nel gruppo destro.
assert.ok(pannello.includes('<TastoAggiungi onClick={() => nuovaScheda(cliente)}>+ Nuova</TastoAggiungi>'), '+ Nuova dal componente unico Punto 11');
assert.ok(tastoAggiungi.includes("background: 'transparent'") && tastoAggiungi.includes("border: '2px dashed #4d0000'"), '+ Nuova trasparente bordeaux tratteggiata');
assert.ok(!css.includes('btn-nuova-coach'), 'vecchia regola + Nuova eliminata');
assert.ok(!pannello.includes('>Nuova scheda</button>'), 'vecchia dicitura Nuova scheda rimossa');
assert.ok(!pannello.includes('>Nuova</button>'), 'dicitura Nuova senza + rimossa');
const gruppoSinistro = pannello.indexOf("{cliente.stato === 'disabled' && <button className=\"btn\" onClick={() => impostaStato(cliente.id, 'approved')}>Riattiva</button>}");
const tastoNuova = pannello.indexOf('onClick={() => nuovaScheda(cliente)}>+ Nuova</TastoAggiungi>');
const gruppoDestro = pannello.indexOf("justifyContent: 'flex-end', marginLeft: 'auto'", tastoNuova);
const tastoRinomina = pannello.indexOf('>Rinomina</button>', gruppoDestro);
assert.ok(gruppoSinistro !== -1 && gruppoSinistro < tastoNuova && tastoNuova < gruppoDestro && gruppoDestro < tastoRinomina, '+ Nuova a sinistra, Rinomina a destra');
assert.ok(pannello.includes('className="btn secondario btn-bianco-coach" style={{ textDecoration:'), 'Programmazione bianco');
// Titolo "Schede" eliminato e tasto "Apri" rinominato
// "Programmazione" (anteprima approvata); resto invariato.
assert.ok(!pannello.includes('<h4>Schede</h4>'), 'titolo Schede rimosso');
assert.ok(pannello.includes('lineHeight: 1 }}>Programmazione</Link>'), 'tasto Programmazione');
assert.ok(!pannello.includes('>Apri</Link>'), 'vecchia dicitura Apri rimossa');
// Solo le date delle schede accanto a Programmazione sono in
// grassetto: stessa dimensione/colore/posizione, nessun altro
// testo toccato.
assert.ok(pannello.includes('<span style={{ fontSize: 12, fontWeight: 700 }}>{formattaData(s.dati?.dataScheda)}</span>'), 'data scheda accanto a Programmazione in grassetto, font corpo audit B6');
assert.ok(pannello.includes("{s.dati?.clienteNome || 'Scheda'} — {formattaData(s.dati?.dataScheda)}"), 'data nel Cestino invariata');
// Tasto Duplica eliminato dalle righe scheda (anteprima approvata):
// Programmazione, data in grassetto ed Elimina restano invariati.
assert.ok(!pannello.includes('>Duplica</button>'), 'tasto Duplica rimosso');
assert.ok(!pannello.includes('duplicaScheda'), 'funzione duplicaScheda rimossa');
assert.ok(pannello.includes('>Elimina</button>'), 'Elimina scheda invariato');
assert.ok(pannello.includes('height: 26, minHeight: 26'), 'Invia dettaglio 26 audit B5, disabilitato .55 da regola unica');
assert.ok(!pannello.includes("background: GRADIENTE_BORDEAUX, color: '#fff', opacity: chatInInvio"), 'Invia non più bordeaux');
assert.equal(pannello.split("{ background: '#fff', color: '#4d0000', border: '1px solid #4d0000' }").length - 1, 3, 'calendario/bilancia/ordina aperti bianchi');
// Punto 3: eliminazioni importanti pop-up centrale, conseguenza
// nel sottotitolo, tasto sempre Elimina.
assert.equal(pannello.split('<ConfermaEliminaCentrale').length - 1, 5, 'cliente/scheda cestino+definitiva+svuota centrali');
assert.ok(!pannello.includes('→ Cestino') && !pannello.includes('Conferma elimina definitiva') && !pannello.includes('Elimina tutto'), 'vecchie diciture eliminate');

// Editor: Salva contorno bianco come gli altri tasti bordeaux,
// Mostra/Copia/Incolla bianchi. Eccezione approvata Punto 11: gli
// Aggiungi usano TastoAggiungi bordeaux tratteggiato, non
// l'inversione secondaria bordeaux.
assert.ok(editorPagina.includes('className="btn btn-salva-invariato" onClick={salva}>Salva</button>'), 'Salva con classe invariata');
assert.ok(css.includes('.barra-editor .btn.btn-salva-invariato { background: var(--gradiente-argento); color: var(--bordeaux); border: 1px solid #fff; height: 34px; min-height: 34px;'), 'Salva contorno bianco e alto 34 come gli altri tasti barra');
assert.ok(editorPagina.includes('className="btn btn-invertito-coach" style={{ height: 32, minHeight: 32') && editorPagina.includes('aria-expanded={anteprimaClienteVisibile}'), 'Mostra/Nascondi bianco tasto 32 audit B5');
assert.match(editorPagina, /className="btn btn-invertito-coach"[^>]*onClick=\{copiaProgrammi\}[^>]*>Copia<\/button>/, 'Copia bianco');
assert.ok(editorPagina.includes('className="btn btn-invertito-coach"') && editorPagina.includes('onClick={incollaProgrammi}') && editorPagina.includes('>Incolla</button>'), 'Incolla bianco');
assert.match(editorPagina, /className="btn btn-invertito-coach"[^>]*onClick=\{apriPopUpInvia\}[^>]*>Invia<\/button>/, 'Invia bianco');
assert.ok(editor.includes('className="scheda-editor"'), 'editor scoped');
assert.equal(editor.split('<TastoAggiungi').length - 1, 5, 'Aggiungi editor dal componente unico');
assert.ok(tastoAggiungi.includes("border: '2px dashed #4d0000'"), 'Aggiungi bordeaux tratteggiato, eccezione all inversione');
assert.ok(!css.includes('btn-aggiungi-editor'), 'vecchia regola Aggiungi editor eliminata');

// Conferma nota/feedback: pop-up centrale unico approvato (Annulla
// bianco/nero, Elimina sfumato) sia cliente sia editor, via
// ConfermaCentrale; intestazione Note generali invariata.
assert.ok(note.includes('<ConfermaEliminaCentrale'), 'conferma nota pop-up centrale unico');
assert.ok(!css.includes('conferma-nota-editor'), 'inversione conferma editor rimossa');
assert.ok(css.includes('.popup-centrale-annulla { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; }'), 'Annulla bianco/nero');
assert.ok(css.includes('.popup-centrale-conferma { background: var(--gradiente-argento); color: var(--bordeaux); border: 1px solid #fff; }'), 'Elimina sfumato/rigo bianco');
assert.ok(note.includes("coachInAlto ? 'transparent'"), 'barra note generali bianca bordeaux');

// Campanella invariata: tasto senza classe btn, stessi stili inline;
// eventuale SI/NO ripristinato ai colori originali nel pannello.
assert.ok(campanella.includes("border: contornoPieno ? '1px solid #fff' : '1px solid rgba(255,255,255,.5)'"), 'campanella contorno pieno solo con prop pannello, cliente invariata');
assert.ok(css.includes('.pannello-coach .richiesta-notifiche .btn.secondario { background: var(--gradiente-bordeaux); color: #fff; border: 1px solid #fff; }'), 'richiesta notifiche invariata');

// Anteprima cliente/scheda cliente fuori dallo scope invertito.
assert.ok(!schedaCliente.includes('btn-invertito-coach'), 'scheda cliente non invertita');
assert.ok(!css.includes('.scheda-view .btn'), 'nessuno scope scheda cliente');

console.log('test-tasti-invertiti-coach: ok');
