import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const testata=leggi('components/NomeDataProgrammazione.js');
assert.ok(testata.includes("justifyContent: 'space-between'") && testata.includes('formattaData(dati.dataScheda)'));
assert.equal(testata.includes('Programmazione del'),false);
for(const f of ['app/cliente/scheda/[id]/page.js','components/AlimentazioneUnica.js']){
 const s=leggi(f); assert.ok(s.includes('<NomeDataProgrammazione dati={dati} />'),f); assert.equal(s.includes('Programmazione del'),false,f);
}
const barre=leggi('components/BarreSempreVisibili.js');
assert.ok(barre.includes('visualViewport') && barre.includes('offsetTop') && barre.includes("'resize'") && barre.includes("'scroll'"));
assert.ok(leggi('app/layout.js').includes('<BarreSempreVisibili />'));
const css=leggi('app/globals.css');
assert.equal(css.includes('transform: translateY(var(--spostamento-barre-tastiera'),false,'nessuna traslazione che blocca fuori posto');
assert.ok(css.includes('top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px))'),'barra coach/editor segue pagina fino posizione originale');
assert.ok(css.includes('top:calc(50px + env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px))'),'ricerca cliente segue pagina fino posizione originale');
for(const f of ['app/cliente/scheda/[id]/page.js','app/cliente/page.js','components/AlimentazioneUnica.js','components/alimentazione-ui.js']){
 assert.ok(leggi(f).includes("top: 'var(--spostamento-barre-tastiera, 0px)'"),f);
}
const generatore=leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('data-elemento-fisso="1"'));
assert.ok(generatore.includes("top: 'calc(50px + var(--spostamento-barre-tastiera, 0px))'"),'totale segue pagina fino posizione originale');
console.log('nome-data barre tastiera ok');
