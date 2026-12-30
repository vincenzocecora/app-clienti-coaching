// Barra logo eliminata completamente da tutta l'app, schermate di
// caricamento incluse: niente testata nel layout, niente
// componente/libreria dedicati, niente regole .header. I loghi
// dentro le pagine (login, HOME, INFO, scheda, filigrana) restano:
// è sparita solo la barra in alto.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const esiste = (p) => existsSync(new URL(`../${p}`, import.meta.url));

assert.equal(esiste('components/TestataLogo.js'), false, 'componente testata logo eliminato');
assert.equal(esiste('lib/testata-logo.js'), false, 'libreria testata logo eliminata');

const layout = leggi('app/layout.js');
assert.equal(layout.includes('TestataLogo'), false, 'layout senza testata logo');
assert.equal(layout.includes('logo-black.png'), false, 'layout senza barra logo');
// Le schermate di caricamento vivono dentro <main>: senza testata
// nel layout non possono più mostrarla.
assert.match(layout, /<main className="container">\{children\}<\/main>/);

const css = leggi('app/globals.css');
assert.equal(css.includes('.header'), false, 'niente regole .header');
assert.equal(css.includes('103px'), false, 'niente agganci alla vecchia barra logo');
assert.equal(css.includes('.menu-scheda'), false, 'niente regola menu-scheda');
// Contenuto sotto la safe-area anche in caricamento.
assert.match(css, /main\.container \{ padding-top: calc\(12px \+ env\(safe-area-inset-top\)\); \}/);
assert.match(css, /main\.container \{ padding-top: calc\(9px \+ env\(safe-area-inset-top\)\); \}/);
// Barra di stato bordeaux solida (#4d0000, nessuna sfumatura)
// con statusBarStyle default (black-translucent faceva stendere
// a iOS la sfumatura/blur sul logo in standalone), theme-color
// e manifest bordeaux: striscia
// superiore reale a colore pieno, icone leggibili anche su
// pagine chiare, in tutta l'app.
// Colore bianco pieno sotto il gradiente su html/body/::before.
// La striscia superiore è un elemento reale nel layout: iOS
// nell'app installata disegna la sua sfumatura/blur in alto
// finché al centro del bordo superiore non trova un elemento
// fixed/sticky tutta larghezza, spesso più di 10px, con
// background-color pieno e raggiungibile al tocco. La vecchia
// striscia ::after era bloccata tre volte: pseudo-elemento,
// pointer-events:none e altezza pari alla safe-area, che con
// statusBarStyle default può valere 0.
assert.match(css, /html\{background-color:#fff!important;background-image: var\(--gradiente-argento\)!important;/);
assert.match(css, /body\{background-color:#fff!important;background-image: var\(--gradiente-argento\)!important;/);
assert.match(css, /body::before\{content:"";position:fixed;inset:0;z-index:-1;background-color:#fff;background-image: var\(--gradiente-argento\)\}/);
assert.equal(css.includes('body::after'), false, 'vecchia striscia pseudo-elemento rimossa');
assert.match(layout, /<div className="striscia-superiore no-stampa" aria-hidden="true" \/>/);
assert.match(css, /\.striscia-superiore\{position:fixed;top:0;left:0;right:0;height:max\(12px,env\(safe-area-inset-top\)\);z-index:40;background-color:#4d0000;background-image:none\}/);
assert.equal(css.includes('.striscia-superiore{position:fixed;top:0;left:0;right:0;height:max(12px,env(safe-area-inset-top));z-index:40;background-color:#4d0000;background-image:linear-gradient'), false, 'vecchia sfumatura barra di stato eliminata');
// Barre bordeaux e login/INFO: colore pieno sotto il gradiente.
// Tutte le barre superiori ancorate alla barra di stato con
// regola unica, vecchia .barra-fissa eliminata.
assert.match(css, /\.barra-pannello, \.barra-editor \{[^}]*background-color: #4d0000; background-size: 100dvw 100%;/);
assert.equal(css.includes('.barra-fissa'), false, 'vecchia barra fissa eliminata');
assert.match(css, /\.pannello-coach>\.barra-pannello\{[^}]*background-image: var\(--gradiente-bordeaux-verticale\)\}/);
assert.match(css, /\.barra-editor\{[^}]*background-image: var\(--gradiente-bordeaux-verticale\)\}/);
assert.match(css, /\.pagina-login \{[^}]*background-color: #4d0000; background-image: var\(--gradiente-bordeaux-verticale\)/);
// Riga alta HOME trasparente (solo tasti colorati): striscia
// superiore e contenitore HOME restano a fondo pieno.
assert.match(css, /\.home-trasparente>div>div:first-child\{[^}]*background-color:transparent!important;background-image:none!important/);
assert.match(css, /\.home-trasparente>div>div:first-child button:not\(\[data-popup-centrale="1"\] \*,\.popup-centrale \*\)\{background:var\(--gradiente-bordeaux\)!important\}/);
assert.match(leggi('app/cliente/page.js'), /className="home-trasparente"[^}]*backgroundColor: '#4d0000'/);
for (const f of ['app/cliente/scheda/[id]/page.js', 'app/cliente/page.js', 'components/AlimentazioneUnica.js', 'components/GeneratoreUnico.js', 'components/DatabaseAlimenti.js']) {
  const codice = leggi(f);
  assert.equal(codice.includes("position: 'sticky'"), false, `${f}: ancora solo dalla regola unica CSS`);
}
assert.match(layout, /themeColor: '#4d0000'/);
assert.match(layout, /statusBarStyle: 'default'/);
assert.equal(layout.includes('black-translucent'), false, 'vecchio stile traslucido eliminato');
// Standalone schermate bordeaux a tutto schermo: banda opaca
// 12px con safe-area 0 (nuove icone), 0 con safe-area piena
// (vecchie icone, comportamento attuale finché non riaggiunte),
// sopra login/HOME/INFO/caricamento.
assert.ok(css.includes('@media (display-mode:standalone){body:has(.pagina-login,.home-trasparente,.caricamento-pagina,[data-slide-info="1"]) .striscia-superiore{height:max(0px,calc(12px - env(safe-area-inset-top)));z-index:210}}'), 'striscia standalone sopra schermate bordeaux');
assert.match(leggi('public/manifest.webmanifest'), /"theme_color": "#4d0000"/);
assert.match(leggi('public/manifest.webmanifest'), /"background_color": "#4d0000"/);
// Barre ancorate alla barra di stato ovunque, calendario e
// promemoria fissati sotto la barra COACH.
assert.match(css, /\[data-barra-superiore="1"\] \{ position: fixed; top: var\(--safe-area-superiore\);/);
assert.match(css, /\.pannello-coach>\.barra-pannello\{box-sizing:border-box;/);
assert.match(css, /\.barra-editor\{box-sizing:border-box;/);
assert.match(css, /\.ricerca-cliente\{position:relative;/);
assert.match(css, /\.tendina-barra-coach-fissa\{position:fixed;top:calc\(env\(safe-area-inset-top\) \+ 50px\);/);

// Pastiglia Offline nella pila avvisi (punto 17), non più pop-up
// fisso suo a 60px né agganciata alla barra logo.
const offline = leggi('components/Offline.js');
assert.ok(offline.includes('impostaPastigliaOffline'), 'offline decide la pastiglia nella pila');
assert.equal(offline.includes('60px'), false, 'vecchia posizione fissa offline eliminata');
assert.equal(offline.includes('113px'), false, 'offline non più agganciato alla barra logo');
assert.ok(leggi('components/AvvisiFissi.js').includes('⚠️ Offline'), 'pastiglia disegnata nella pila avvisi');

// Loghi dentro le pagine invariati (non erano la barra).
assert.match(leggi('app/login/page.js'), /className="login-logo"/);
assert.match(leggi('app/cliente/page.js'), /logo-black\.png/);
assert.match(leggi('components/FiligranaLogo.js'), /logo-black\.png/);


// Bordeaux continuo abbassando la pagina su tutte le pagine
// dell'app (non solo Allenamento): estensione unica nel layout
// per le pagine normali (MENÙ, privacy, registrati, pannello
// coach, editor inclusi) ed estensione in ogni barra Indietro
// delle sezioni a tutto schermo (scheda, peso, Alimentazione,
// calendario/report/crea alimento Calcolatrice, Database).
// HOME, login, INFO e visualizzatore Chi sono/Panoramica hanno
// già fondo bordeaux a tutto schermo.
assert.ok(css.includes('.barra-bordeaux-scroll{position:absolute;left:calc(50% - 50dvw);right:calc(50% - 50dvw);bottom:100%;height:100dvh;background-color:#4d0000;pointer-events:none}'), 'regola unica estensione bordeaux sopra le barre');
assert.equal(css.includes('barra-allenamento-scroll'), false, 'vecchia regola solo Allenamento eliminata');
const estensione = '<span className="barra-bordeaux-scroll no-stampa" aria-hidden="true" />';
assert.ok(css.includes('.bordeaux-scroll-pagina{position:absolute;top:-100dvh;left:0;right:0;height:100dvh;background-color:#4d0000;pointer-events:none}'), 'regola estensione bordeaux sopra ogni pagina');
assert.equal(leggi('app/layout.js').split('<span className="bordeaux-scroll-pagina no-stampa" aria-hidden="true" />').length - 1, 1, 'estensione bordeaux unica nel layout per tutte le pagine');
const barre = {
  'app/cliente/scheda/[id]/page.js': 1,
  'app/cliente/page.js': 1,
  // 2: sezione Alimentazione + schermata avviso senza programmazione
  // (return alternativi, mai insieme nel DOM).
  'components/AlimentazioneUnica.js': 2,
  // A21: Report/Crea/Database usano OverlayPagina unico
  // (alimentazione-ui), che porta l'estensione una volta sola.
  'components/GeneratoreUnico.js': 0,
  'components/DatabaseAlimenti.js': 0,
  'components/alimentazione-ui.js': 1,
  'app/coach/page.js': 0,
  'app/coach/scheda/[id]/page.js': 0,
};
for (const [file, attese] of Object.entries(barre)) {
  const contenuto = leggi(file);
  assert.equal(contenuto.split(estensione).length - 1, attese, `estensione bordeaux in ${file}`);
  assert.equal(contenuto.includes('barra-allenamento-scroll'), false, `niente vecchia regola in ${file}`);
}

console.log('test-barra-logo-eliminata: ok');
