// Menu scheda cliente: Dati/Macro/Allenamento tondi senza contorno con
// icone in rilievo. Generatore/Calcolatrice/Consigli e Database
// unici in HOME Alimentazione, nessun rettangolare nel MENÙ.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const scheda = readFileSync(new URL('../app/cliente/scheda/[id]/page.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8');

for (const nome of ['IconaGrafico', 'IconaPiatto', 'IconaBilanciere']) {
  assert.ok(scheda.includes(`function ${nome}()`), `${nome} presente`);
  assert.ok(scheda.includes(`<${nome} />`), `${nome} usata`);
}

assert.ok(scheda.includes("width: '42%', minWidth: 0, aspectRatio: '1 / 1', position: 'relative', flexShrink: 0"), 'cerchi più grandi a triangolo');
assert.ok(scheda.includes('tastiMenu.slice(0, 2).map(tastoMenu)') && scheda.includes('tastoMenu(tastiMenu[2])'), 'Allenamento giù centrato a triangolo');
assert.ok(scheda.includes("position: 'absolute', inset: 0, width: '100%', height: '100%', minWidth: 0, minHeight: 0"), 'tasto ancorato al quadrato: larghezza e altezza identiche, niente ovale');
assert.ok(scheda.includes("width: '58%', flex: '0 1 40%', minHeight: 0"), 'logo invariato nel cerchio più grande');
assert.ok(scheda.includes("borderRadius: '50%'"), 'cerchio completo');
assert.ok(scheda.includes('className="tasto-cerchio-menu"') && !scheda.includes("border: 'none', outline: 'none'"), 'tondi senza contorno al tocco, focus solo tastiera');
assert.ok(css.includes('.tasto-cerchio-menu:focus-visible'), 'focus tastiera cerchi MENÙ');
assert.ok(scheda.includes("filter: 'drop-shadow(1.5px 2px 1px rgba(0,0,0,.55))'"), 'icone tondi in rilievo');
assert.ok(scheda.includes("testo: 'Dati'") && scheda.includes('Macro &amp;<br />Integrazione') && scheda.includes("testo: 'Allenamento'"), 'diciture tondi invariate');

assert.ok(!scheda.includes('IconaPagina'), 'icona pagina del vecchio Consigli rimossa');
assert.ok(!scheda.includes("sezione: 'consigli'"), 'rettangolare Consigli rimosso dal MENÙ');
assert.ok(!scheda.includes('IconaSpiaMotore') && !scheda.includes('IconaCalcolatrice'), 'icone doppioni Generatore/Calcolatrice rimosse');
assert.ok(!scheda.includes('cosciotta') && !scheda.includes('mela'), 'niente mela o cosciotta');
assert.equal((scheda.match(/data-bounce="1"/g) || []).length, 2, 'bounce tondi e titolo INFO');

assert.ok(scheda.includes('NATURAL BODYBUILDING &amp; FITNESS</div>') && !scheda.includes('>VINCENZO CECORA</div>') && scheda.indexOf('NATURAL BODYBUILDING') < scheda.indexOf('<NomeData dati={dati} centro />'), 'fascia MENÙ NATURAL BODYBUILDING & FITNESS sopra nome cliente, nome coach non ripetuto');
assert.ok((scheda.match(/\{separatoreMenu\}/g) || []).length === 3, 'separatori uguali titolo e prossimo check');
// Scritte sfumate MENÙ, unica regola: lati grigio #7f7f7f che
// sfumano nel bianco centrale allargato (bianco pieno 30%-70%,
// 40% della larghezza) su NATURAL BODYBUILDING & FITNESS, APP COACHING e
// PROSSIMO CHECK, stessa tonalità per tutte. Etichette DATA/ORA
// in pillole argento come ON/OFF HOME Alimentazione, valori bianchi invariati.
assert.ok(scheda.includes("const testoBiancoSfumato = { display: 'block', width: 'fit-content', marginLeft: 'auto', marginRight: 'auto', backgroundImage: 'var(--gradiente-testo)'"), 'sfumatura ristretta alla larghezza della scritta, lati grigi visibili, bianco centrale 30%-70%');
assert.ok(scheda.includes('<span className="pillola-argento pillola-data-ora">DATA</span><span className="pillola-argento pillola-data-ora">ORA</span>'), 'DATA e ORA pillole argento stile ON/OFF');
assert.ok(!scheda.includes('lettera-bordo-bianco-esterno') && !css.includes('lettera-bordo-bianco-esterno'), 'vecchia regola DATA/ORA grigia con bordo bianco eliminata');
assert.ok(css.includes('.pillola-argento{display:inline-block!important;justify-self:center!important;min-width:44px!important') && css.includes('background-image:var(--gradiente-argento)!important;color:#4d0000!important'), 'pillola argento unica testo bordeaux');
assert.ok(!scheda.includes('WebkitTextStroke'), 'nessun tratto centrato DATA/ORA');
assert.ok(scheda.includes('src="/logo-black.png"') && scheda.includes("left: '50%'"), 'logo nero piccolo centrato tra Torna ad Home e aggiorna');
assert.equal((scheda.match(/\.\.\.testoBiancoSfumato \}/g) || []).length, 3, 'stessa sfumatura su titolo, APP COACHING e PROSSIMO CHECK');
assert.ok(!scheda.includes("testoBiancoSfumato('#"), 'vecchie tonalità separate eliminate');
// Nome cliente MENÙ più grande, una riga sola con ridimensionamento.
assert.ok(scheda.includes('const DIMENSIONE_NOME_MENU = 27'), 'nome cliente più grande');
assert.ok(scheda.includes("whiteSpace: 'nowrap'"), 'nome cliente mai a capo');
assert.ok(scheda.includes('measureText(nome.toUpperCase())'), 'nome lungo ridimensionato su misura reale');
assert.ok(scheda.includes('<NomeClienteMenu nome={dati.clienteNome} />'), 'nome MENÙ con ridimensionamento');
assert.ok(css.includes('.fascia-menu { width: 100dvw; margin-left: calc(50% - 50dvw); }'), 'fasce MENÙ a tutta larghezza visibile, PC senza spostamento da barra di scorrimento');
assert.equal((scheda.match(/fascia-menu/g) || []).length, 3, 'separatori e fasce bordeaux tutta larghezza, classe unica');
assert.ok(!scheda.includes('100vw') && !css.includes('left: calc(50% - 50vw); right: calc(50% - 50vw); z-index: -1; pointer-events: none; background-image: var(--gradiente-argento); background-size: 100vw'), 'vecchia larghezza 100vw MENÙ eliminata');
assert.ok(!scheda.includes("margin: '0 -12px'"), 'vecchio margine che restringeva le fasce eliminato');
// Torna ad Home e aggiorna abbassati di 10px; margine inferiore
// ridotto di altrettanto, così separatore e resto restano fermi.
assert.ok(scheda.includes('className="barra-menu" data-barra-superiore="1" style={{ display: \'flex\', gap: 8, alignItems: \'center\', justifyContent: \'space-between\' }}'), 'barra MENÙ fixed immobile alla posizione di riposo, separatore fermo');
assert.ok(!scheda.includes("display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center', justifyContent: 'space-between'"), 'vecchia posizione tasti eliminata');
// MENÙ in flusso normale, fascia PROSSIMO CHECK finita
// (minHeight 112). Solo lo sfondo contatti/piè di pagina è
// bordeaux sfumato fino a fondo schermo, stessa sfumatura
// della fascia: niente pagina fissa no-scroll, niente
// griglia/spaziatore, niente catena flex elastica, proporzioni
// e posizioni identiche; i cerchi hanno altezza esplicita e
// non si comprimono. Contatti in chiaro, stessa posizione.
assert.ok(scheda.includes("width: 'min(100%, 560px)', aspectRatio: '100 / 81'"), 'triangolo larghezza piena con altezza esplicita');
assert.ok(scheda.includes('<div style={{ marginTop: 16 }}>'), 'zona prossimo check in flusso normale');
assert.ok(scheda.includes("minHeight: 112, padding: '16px 12px 34px'"), 'fascia prossimo check finita');
assert.ok(scheda.includes('<div className="menu-cliente">'), 'classe MENÙ per il solo sfondo contatti');
assert.ok(!scheda.includes('menu-contenuto') && !scheda.includes('menu-prossimo'), 'classi fisse/griglia MENÙ eliminate');
assert.ok(scheda.includes('<div ref={fasciaCheckRef} className="fascia-check-contatti fascia-menu"'), 'fascia prossimo check misurata per il radiale unico');
assert.ok(css.includes('.fascia-check-contatti{background:transparent}'), 'fascia trasparente sul radiale unico');
assert.ok(css.includes('body:has(.menu-cliente)>footer{position:relative;z-index:1;background:transparent}'), 'contatti trasparenti sul radiale unico');
assert.ok(css.includes('body:has(.menu-cliente)::after{content:"";position:fixed;top:var(--inizio-fascia-check-contatti,100dvh);left:0;right:0;bottom:0;z-index:0;pointer-events:none;background-color:#4d0000;background-image:var(--gradiente-bordeaux)}'), 'unico radiale continuo da prossimo check a contatti fino a fondo schermo, anche PC');
assert.ok(!css.includes('anchor(') && !css.includes('anchor-name'), 'CSS Anchor Positioning eliminato: fondo check compatibile PC');
assert.ok(scheda.includes("setProperty('--inizio-fascia-check-contatti', valore)"), 'inizio fondo check misurato sulla fascia reale');
assert.ok(!css.includes('box-shadow:0 calc(100vmax'), 'vecchio bordeaux pieno con ombra solida eliminato');
assert.ok(css.includes('body:has(.menu-cliente)>footer,body:has(.menu-cliente)>footer a{color:#D8D8D8!important}'), 'contatti #D8D8D8 sul bordeaux (Punto 23)');
assert.ok(css.includes('body:has(.menu-cliente)>footer svg{fill:#D8D8D8!important}'), 'loghi contatti #D8D8D8 sul bordeaux (Punto 23)');
assert.ok(!css.includes('.menu-contenuto') && !css.includes('.menu-prossimo'), 'regole MENÙ fisso/no-scroll eliminate');
assert.ok(!css.includes('max(220px,42dvh)'), 'ampio padding scrollabile PR #540 rimosso');
assert.ok(css.includes('body::before{content:"";position:fixed;inset:0;z-index:-1;background-color:#fff;background-image: var(--gradiente-argento)}'), 'parte bianca/grigia sotto la fascia');
assert.ok(css.includes('.striscia-superiore{position:fixed;top:0;left:0;right:0;height:max(12px,env(safe-area-inset-top));z-index:40;background-color:#4d0000'), 'barra di stato bordeaux mantenuta sul telefono');
assert.ok(css.includes('@media (min-width:601px){.striscia-superiore{height:env(safe-area-inset-top)}}'), 'su PC la striscia non taglia la barra superiore ancorata');
console.log('test-tasti-tondi-icone-sotto: ok');
