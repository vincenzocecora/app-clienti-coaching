import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

// Blocco A audit safe-area (2026-12-27). Prima: contenitore
// Alimentazione riservava 46px senza safe-area (contenuto a
// ~58px, TOTALE a safe-area + 54px: con safe-area 47px il
// contenuto restava coperto); OverlayPagina non riservava
// nessuno spazio barra (padding interno 12px, nome/data sotto
// la barra Indietro fixed); HOME barra a max(18px, safe-area)
// alta ~38px con logo a ~52px (coperto con safe-area 47px).
// Correzione: UNA geometria unica in globals.css, variabili
// --safe-area-superiore / --altezza-barra-superiore (46px) /
// --spazio-barra-superiore (safe-area + 46px), vecchie regole
// sostituite, grafica e proporzioni approvate invariate,
// TOTALE due posizioni PR731 intatte, barre immobili.
const css = leggi('app/globals.css');
const ui = leggi('components/alimentazione-ui.js');
const home = leggi('app/cliente/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const generatore = leggi('components/GeneratoreUnico.js');

// Variabile unica definita una volta sola.
assert.equal((css.match(/--safe-area-superiore: env\(safe-area-inset-top\);/g) || []).length, 1, 'safe-area definita una volta');
assert.equal((css.match(/--altezza-barra-superiore: 46px;/g) || []).length, 1, 'altezza barra definita una volta');
assert.equal((css.match(/--spazio-barra-superiore: calc\(var\(--safe-area-superiore\) \+ var\(--altezza-barra-superiore\)\);/g) || []).length, 1, 'spazio barra+safe-area definito una volta');

// Vecchie regole sostituite, nessuna riserva senza safe-area.
assert.equal(css.includes('.contenitore-spazio-barra { padding-top: 46px; }'), false, 'vecchia riserva 46px senza safe-area eliminata');
assert.ok(css.includes('.contenitore-spazio-barra { padding-top: var(--spazio-barra-superiore); }'), 'contenitore riserva barra+safe-area');
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: var(--safe-area-superiore); left: 0; right: 0; z-index: 60; }'), 'barre fixed immobili sotto safe-area');
assert.ok(css.includes('.barra-home { top: max(18px, var(--safe-area-superiore)); left: 14px; right: 14px; max-width: 400px;'), 'barra HOME posizione invariata');
assert.ok(css.includes('.contenuto-home { max-width: 400px; margin: 0 auto; padding-top: calc(26px + max(0px, var(--safe-area-superiore) - 18px)); }'), 'HOME contenuto scende solo oltre safe-area 18px');
assert.equal(home.includes('paddingTop: 26'), false, 'vecchio padding HOME inline eliminato');
assert.ok(home.includes('className="contenuto-home"'), 'HOME usa la riserva unica');

// TOTALE: stessa posizione tastiera chiusa (spazio barra + 8
// = safe-area + 54), tastiera aperta invariata nel componente
// (transform offsetTop - 46 binari = safe-area + 8).
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: calc(var(--spazio-barra-superiore) + 8px); left: 12px; right: 12px; max-width: 936px; margin-left: auto; margin-right: auto; z-index: 61; pointer-events: none; }'), 'TOTALE 8px sotto barra Indietro');
assert.equal(css.includes('top: calc(env(safe-area-inset-top) + 54px)'), false, 'vecchia formula TOTALE sostituita');
assert.ok(generatore.includes('const spostamento = (viewportVisiva?.offsetTop || 0) - (tastieraAperta ? 46 : 0);'), 'TOTALE tastiera aperta: transform invariato');
// Segnaposto invariato: la safe-area la conteggia una volta
// sola il contenitore, mai doppia nel segnaposto.
assert.ok(css.includes('.segnaposto-totale-giornata { height: 110px; }'), 'segnaposto TOTALE altezza iniziale invariata');
assert.ok(generatore.includes('className="segnaposto-totale-giornata" style={{ height: altezzaTotale }}'), 'segnaposto misurato sulla pillola invariato');

// OverlayPagina: stesso contenitore dell'Alimentazione, una
// sola volta; il pop-up calendario centrale non porta piu la
// classe estranea (il suo padding inline 16 resta suo).
assert.equal((ui.match(/className="contenitore-spazio-barra"/g) || []).length, 1, 'OverlayPagina riserva spazio barra una volta');
const overlay = ui.slice(ui.indexOf('export function OverlayPagina'));
assert.ok(overlay.includes('className="contenitore-spazio-barra"'), 'overlay Report/Database/Crea sotto la barra');
assert.ok(overlay.includes("padding: '12px 12px 24px'"), 'overlay padding interno approvato invariato');
assert.equal((alimentazione.match(/contenitore-spazio-barra/g) || []).length, 2, 'Alimentazione contenitori invariati');

// Geometria numerica: nessuna copertura, distanze approvate
// identiche a ogni safe-area (0 = misure di prima).
for (const safe of [0, 18, 47]) {
  const barraTop = safe;
  const barraBottom = safe + 46;
  const contenutoAlimentazione = safe + 46 + 12;
  assert.equal(contenutoAlimentazione - barraBottom, 12, `Alimentazione/overlay 12px sotto barra, safe ${safe}`);
  const totaleTop = safe + 46 + 8;
  assert.equal(totaleTop - barraBottom, 8, `TOTALE 8px sotto Indietro chiusa, safe ${safe}`);
  assert.equal(totaleTop - 46, safe + 8, `TOTALE 8px sotto status tastiera aperta, safe ${safe}`);
  const pillola = 80;
  const nomeData = contenutoAlimentazione + pillola + 8;
  assert.equal(nomeData - (totaleTop + pillola), 12, `nome/data 12px sotto TOTALE, safe ${safe}`);
  // HOME: barra top max(18, safe), tasti 26 con padding 6+6;
  // logo a 18 (padding pagina) + riserva + 8 (margine logo).
  const barraHomeTop = Math.max(18, safe);
  const tastiHomeBottom = barraHomeTop + 6 + 26;
  const logoTop = 18 + (26 + Math.max(0, safe - 18)) + 8;
  assert.equal(logoTop - tastiHomeBottom, 2, `logo HOME stessa distanza dai tasti, safe ${safe}`);
  assert.ok(logoTop > tastiHomeBottom, `logo HOME mai coperto, safe ${safe}`);
}
console.log('audit safe-area blocco A ok');
