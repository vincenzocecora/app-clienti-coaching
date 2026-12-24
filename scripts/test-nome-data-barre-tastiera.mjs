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
assert.ok(css.includes('[data-barra-superiore="1"], .ricerca-cliente-fissa, .tendina-barra-coach-fissa { transform: translateY(var(--spostamento-barre-tastiera, 0px)); }'));
assert.equal(css.includes('data-elemento-fisso'),false,'TOTALE GIORNATA fuori dal sistema tastiera');
const generatore=leggi('components/GeneratoreUnico.js');
assert.equal(generatore.includes('data-elemento-fisso'),false,'TOTALE GIORNATA senza marcatore tastiera');
assert.ok(generatore.includes('<BoxTotali\n        style={{\n          position: \'sticky\',\n          top: 50,'),'TOTALE GIORNATA posizionamento originale sticky top 50');
console.log('nome-data barre tastiera ok');
