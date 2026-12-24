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
assert.ok(barre.includes('requestAnimationFrame(passo)') && barre.includes('Math.exp(-dt / 70)'),'spostamento tastiera inseguito in continuo: niente salto/flash');
assert.ok(barre.includes("document.documentElement.style.setProperty('--spostamento-barre-tastiera', valore);"),'variabile tastiera unica applicata fotogramma per fotogramma');
assert.ok(leggi('app/layout.js').includes('<BarreSempreVisibili />'));
const css=leggi('app/globals.css');
assert.ok(css.includes('[data-barra-superiore="1"] { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px));'),'tutte le barre ancorate alla barra di stato, tastiera inclusa');
assert.equal(css.includes('data-barra-tastiera'),false,'vecchio marcatore tastiera eliminato');
const alimentazione=leggi('components/AlimentazioneUnica.js');
assert.equal(alimentazione.includes('data-barra-tastiera'),false,'barra Alimentazione senza vecchio marcatore');
assert.equal((alimentazione.match(/data-barra-superiore="1"/g)||[]).length,2,'barra Alimentazione ancorata in entrambe le varianti');
assert.equal(css.includes('data-elemento-fisso'),false,'TOTALE GIORNATA fuori dal sistema tastiera');
const generatore=leggi('components/GeneratoreUnico.js');
assert.equal(generatore.includes('data-elemento-fisso'),false,'TOTALE GIORNATA senza marcatore tastiera');
assert.ok(generatore.includes('<BoxTotali\n        className="totale-giornata-fisso"'),'TOTALE GIORNATA ancorato sotto la barra');
assert.ok(css.includes('.totale-giornata-fisso { position: sticky; top: calc(env(safe-area-inset-top) + var(--spostamento-barre-tastiera, 0px) + 62px); z-index: 55; }'),'TOTALE segue la barra anche con tastiera');
assert.equal(generatore.includes("position: 'sticky'"),false,'ancora TOTALE solo nella regola CSS unica');
console.log('nome-data barre tastiera ok');
