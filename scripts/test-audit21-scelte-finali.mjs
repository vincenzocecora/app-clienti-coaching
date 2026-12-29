// Scelte finali Vincenzo audit21 (2026-12-25), sviluppo locale
// non online: grafica punto 19, P cliente e sesso mancante punto
// 21, verifiche 7 giorni profilo / TARGET prima riga / database
// 1991 / niente scritta Ciclo 2. Comportamento dove la logica è
// pura, sorgente dove è solo presentazione.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { jacksonPollock, nuovaSchedaVuota, PLICHE } from '../lib/scheda.js';
import { SCADENZA_CACHE_PROFILO_MS } from '../lib/cache-profilo.js';
import { arricchisciDiarioConTarget, snapshotTargetMacro } from '../lib/diario-condiviso.js';
import { ALIMENTI } from '../lib/alimenti.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const css = leggi('app/globals.css');
const pannello = leggi('app/coach/page.js');
const menu = leggi('app/cliente/scheda/[id]/page.js');

// --- Niente scritta Ciclo 2 in Allenamento (cicli separati restano).
for (const cartella of ['app', 'components', 'lib']) {
  for (const voce of readdirSync(new URL(`${cartella}/`, radice), { recursive: true })) {
    if (!String(voce).endsWith('.js')) continue;
    assert.ok(!leggi(`${cartella}/${voce}`).includes('Ciclo 2'), `${cartella}/${voce}: niente scritta Ciclo 2`);
  }
}

// --- Database 2310 con integratori, niente +9.
assert.equal(ALIMENTI.length, 2310);

// --- Barra COACH variante B: normale invariato, stretti nowrap.
assert.ok(css.includes('.pannello-coach h1 { font-size: 21px;'), 'COACH normale 21px');
assert.ok(pannello.includes('barra-pannello barra-coach-audit21'));
assert.ok(css.includes('@media (max-width:389px)'));
assert.ok(css.includes('.barra-coach-audit21{flex-wrap:nowrap}'));
assert.ok(css.includes('.gruppo-barra-coach-sinistra,.gruppo-barra-coach-destra{gap:4px}'));
assert.ok(css.includes('.pannello-coach .barra-coach-audit21 h1{font-size:19px}'));
assert.ok(css.includes('@media (max-width:339px)'));
assert.ok(css.includes('button:not(.tasto-esci-coach){width:30px!important;height:30px!important'));
assert.ok(pannello.includes('altezza={34} contornoPieno'), 'campanella normale invariata');

// --- TOTALE GIORNATA fascia attaccata zero stacco.
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: var(--spazio-barra-superiore); left: 0; right: 0;'));
assert.ok(!css.includes('+ 62px)'), 'vecchio ancoraggio 62 eliminato');

// --- DATA/ORA pillole uguali 72px, valori centrati; ON/OFF invariati.
assert.ok(menu.includes("gridTemplateColumns: '104px 104px'"));
assert.ok(menu.includes('className="pillola-argento pillola-data-ora">DATA'));
assert.ok(menu.includes('className="pillola-argento pillola-data-ora">ORA'));
assert.ok(menu.includes("textAlign: 'center'"));
assert.ok(css.includes('.pillola-data-ora{width:72px!important;min-width:72px!important}'));
assert.ok(css.includes('.pillola-argento{display:inline-block!important;justify-self:center!important;min-width:44px!important'), 'ON/OFF/TARGET invariati');

// --- Larghezze PC residue: niente vw di larghezza in produzione
// (resta solo il font-size clamp dei cerchi MENÙ).
for (const cartella of ['app', 'components', 'lib']) {
  for (const voce of readdirSync(new URL(`${cartella}/`, radice), { recursive: true })) {
    if (!/\.(js|css)$/.test(String(voce))) continue;
    const sorgente = leggi(`${cartella}/${voce}`);
    assert.ok(!/(100|99|94|50)vw/.test(sorgente), `${cartella}/${voce}: residuo vw`);
  }
}
assert.ok(leggi('components/MenuSelezione.js').includes("calc(100dvw - 16px)"));
assert.ok(leggi('components/LampadinaIstruzioni.js').includes("min(94dvw, 420px)"));
assert.ok(leggi('components/SchedaView.js').includes("min(99dvw, 1100px)"));
assert.ok(leggi('components/SchedaEditor.js').includes("min(99dvw, 1100px)"));

// --- Focus tastiera solo :focus-visible, cerchi MENÙ e ricerca.
assert.ok(menu.includes('className="tasto-cerchio-menu"'));
assert.ok(!menu.includes("border: 'none', outline: 'none', boxShadow: '0 3px 8px"), 'vecchio outline none cerchi eliminato');
assert.ok(css.includes('.tasto-cerchio-menu:focus-visible { outline: 2px solid #fff;'));
assert.ok(css.includes('box-shadow: 0 0 0 4px #4d0000'));
assert.ok(!leggi('components/CampoRicerca.js').includes("outline: 'none'"), 'vecchio outline none ricerca eliminato');
assert.ok(css.includes('.campo-ricerca:focus { outline: none; }'));
assert.ok(css.includes('.campo-ricerca:focus-visible { outline: 2px solid var(--bordeaux);'));

// --- Contatti 9px+safe-area ovunque, senza doppi padding.
const contatti = leggi('components/Contatti.js');
assert.ok(contatti.includes("paddingBottom: 'calc(9px + env(safe-area-inset-bottom))'"));
assert.ok(leggi('components/FooterContatti.js').includes('container footer-contatti no-stampa'));
assert.ok(css.includes('.footer-contatti{padding-bottom:0}'));
assert.ok(css.includes('.contatti-propri{margin-bottom:-9px}'));
for (const f of ['app/cliente/page.js', 'app/info/page.js', 'app/login/page.js', 'app/privacy/page.js', 'app/registrati/page.js']) {
  assert.ok(leggi(f).includes('className="contatti-propri"'), f);
}
assert.ok(leggi('components/VisualizzatorePdf.js').includes("padding: '2px 0 0'"));

// --- Angoli scelti; eccezioni checkbox 3 / pennello 12; pesi 600 fermi.
assert.ok(leggi('components/GeneratoreUnico.js').includes('borderRadius: 8, zIndex: 1'), 'striscia giorni 8');
assert.ok(leggi('components/AlimentazioneUnica.js').includes('className="contenuto-home-interno"') && css.includes('.contenuto-home-interno{background-image:var(--gradiente-argento);margin:0 14px 14px;border-radius:8px;padding:10px}'), 'cornice interna unica Alimentazione Programmazioni Chat 14/8/10');
const ui = leggi('components/alimentazione-ui.js');
assert.ok(ui.includes('raggio={6}') && ui.includes('borderRadius: 6,'), 'chip alimento 6');
assert.ok(!ui.includes('chip ? 12 : 6'), 'vecchio chip 12 eliminato');
assert.ok(css.includes('.pagina-login .login-card { background: transparent; border-radius: 16px;'), 'login card 16');
assert.ok(pannello.includes('borderRadius: 3'), 'eccezione checkbox 3 dichiarata');
assert.ok(leggi('components/SchedaEditor.js').includes('borderRadius: 12'), 'eccezione pennello 12 dichiarata');
assert.ok(css.includes('.etichetta-campo-dati { font-size: 11px; font-weight: 600; }'), 'peso 600 invariato');
assert.ok(css.includes('label { font-size: 11px; font-weight: 600;'), 'peso label 600 invariato');

// --- P cliente mostra Note generali precedenti come editor.
const vista = leggi('components/SchedaView.js');
const editor = leggi('components/SchedaEditor.js');
const rigaNote = "Note generali {lettera}: {vista.noteGenerali.map((n) => n.testo).filter(Boolean).join(' · ')}";
assert.ok(vista.includes(rigaNote), 'P cliente Note generali');
assert.ok(editor.includes(rigaNote), 'P editor Note generali invariata');

// --- Sesso mancante: niente Uomo assunto ovunque.
const pliche = Object.fromEntries(PLICHE.map((k) => [k, '10']));
assert.equal(jacksonPollock(pliche, '', 30, '80'), null);
assert.equal(jacksonPollock(pliche, null, 30, '80'), null);
assert.ok(jacksonPollock(pliche, 'Uomo', 30, '80'));
assert.ok(jacksonPollock(pliche, 'Donna', 30, '80'));
assert.equal(nuovaSchedaVuota().sesso, '');
assert.ok(pannello.includes("const corrente = valore === 'Donna' ? 'F' : valore === 'Uomo' ? 'M' : '—';"));
assert.ok(pannello.includes("? [{ valore: 'Uomo', etichetta: 'M' }, { valore: 'Donna', etichetta: 'F' }]"), 'pop-up M/F entrambi');
assert.ok(pannello.includes('valore={sessoClienteCoerente(cliente, mieSchede)}'), 'nessun fallback Uomo nel pannello');
const dati = leggi('components/DatiScheda.js');
assert.ok(dati.includes("return 'MASSAGRASSA-RANGE: —';"), 'range fermo senza sesso');
assert.ok(dati.includes('RiquadroPlicometriaSenzaSesso'), 'JP fermo senza sesso cliente');
assert.ok(editor.includes('RiquadroPlicometriaSenzaSesso'), 'JP fermo senza sesso editor');
assert.ok(editor.includes("aria-checked={dati.sesso === valore}"), 'editor nessun pallino senza sesso');

// --- Profilo offline valido 7 giorni esatti.
assert.equal(SCADENZA_CACHE_PROFILO_MS, 7 * 24 * 60 * 60 * 1000);

// --- TARGET nuova programmazione senza macro: niente eredità OFF,
// prima riga quando i macro arrivano.
{
  const righe = [
    { nome: 'ON', proteine: '100', carboidrati: '100', grassi: '50' },
    { nome: 'OFF', proteine: '80', carboidrati: '50', grassi: '50' },
  ];
  const vecchia = { id: 'set', created_at: '2026-09-01T00:00:00Z', dati: { dataScheda: '2026-09-01', kcal: righe } };
  const nuovaSenzaMacro = { id: 'dic', created_at: '2026-12-01T00:00:00Z', dati: { dataScheda: '2026-12-01', kcal: [] } };
  const diario = {
    '2026-12-10': {
      rigaNome: 'OFF', pasti: [],
      targetMacro: { versione: 1, schedaId: 'set', dataProgrammazione: '2026-09-01', dataInizioTarget: '2026-09-01', rigaNome: 'OFF', righe },
    },
  };
  const arricchito = arricchisciDiarioConTarget(diario, [vecchia, nuovaSenzaMacro]);
  assert.equal(arricchito['2026-12-10'].rigaNome, '', 'senza macro: OFF precedente non ereditato');
  assert.deepEqual(arricchito['2026-12-10'].targetMacro.righe, []);
  assert.equal(arricchito['2026-12-10'].targetMacro.dataProgrammazione, '2026-12-01');
  const nuovaConMacro = { ...nuovaSenzaMacro, dati: { dataScheda: '2026-12-01', kcal: righe } };
  const dopo = arricchisciDiarioConTarget(arricchito, [vecchia, nuovaConMacro]);
  assert.equal(dopo['2026-12-10'].rigaNome, 'ON', 'macro arrivati: prima riga');
  assert.equal(snapshotTargetMacro([vecchia, nuovaSenzaMacro], '2026-12-10', 'OFF').rigaNome, '');
}

console.log('test-audit21-scelte-finali: ok');
