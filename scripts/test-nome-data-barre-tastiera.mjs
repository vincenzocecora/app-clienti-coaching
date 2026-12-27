import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const testata=leggi('components/NomeDataProgrammazione.js');
assert.ok(testata.includes("justifyContent: 'space-between'") && testata.includes('formattaData(dati.dataScheda)'));
assert.equal(testata.includes('Programmazione del'),false);
for(const f of ['app/cliente/scheda/[id]/page.js','components/AlimentazioneUnica.js']){
 const s=leggi(f); assert.ok(s.includes('<NomeDataProgrammazione dati={dati} />'),f); assert.equal(s.includes('Programmazione del'),false,f);
}
const css=leggi('app/globals.css');
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: env(safe-area-inset-top);'),'tutte le barre fixed immobili sotto safe-area');
assert.equal(css.includes('--spostamento-barre-tastiera'),false,'variabile inseguimento tastiera eliminata');
assert.equal(leggi('app/layout.js').includes('BarreSempreVisibili'),false,'meccanismo inseguimento eliminato');
const alimentazione=leggi('components/AlimentazioneUnica.js');
assert.equal((alimentazione.match(/data-barra-superiore="1"/g)||[]).length,2,'barra Alimentazione immobile in entrambe le varianti');
const generatore=leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes("className={totaleFisso ? 'totale-giornata-fisso' : undefined}"),'TOTALE GIORNATA fixed a soglia sotto la barra');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: calc(env(safe-area-inset-top) + 54px);'),'TOTALE immobile anche con tastiera');
assert.equal(generatore.includes("position: 'sticky'"),false,'nessuno sticky TOTALE');
console.log('nome-data barre tastiera ok');
