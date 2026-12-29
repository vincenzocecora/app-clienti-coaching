import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const leggi=(f)=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const testata=leggi('components/NomeDataProgrammazione.js');
assert.ok(testata.includes("justifyContent: 'space-between'") && testata.includes('formattaData(dati.dataScheda)'));
assert.equal(testata.includes('Programmazione del'),false);
for(const f of ['app/cliente/scheda/[id]/page.js','components/GeneratoreUnico.js']){
 const s=leggi(f); assert.ok(s.includes('<NomeDataProgrammazione dati={dati} />'),f); assert.equal(s.includes('Programmazione del'),false,f);
}
const css=leggi('app/globals.css');
assert.ok(css.includes('[data-barra-superiore="1"] { position: fixed; top: var(--safe-area-superiore);'),'tutte le barre fixed immobili sotto safe-area');
assert.equal(css.includes('--spostamento-barre-tastiera'),false,'variabile inseguimento tastiera eliminata');
assert.equal(leggi('app/layout.js').includes('BarreSempreVisibili'),false,'meccanismo inseguimento eliminato');
const alimentazione=leggi('components/AlimentazioneUnica.js');
assert.equal((alimentazione.match(/data-barra-superiore="1"/g)||[]).length,2,'barra Alimentazione immobile in entrambe le varianti');
const generatore=leggi('components/GeneratoreUnico.js');
assert.ok(generatore.includes('className="totale-giornata-fisso"'),'TOTALE GIORNATA fixed dall apertura sotto la barra');
assert.ok(css.includes('.totale-giornata-fisso { position: fixed; top: var(--spazio-barra-superiore); left: 0; right: 0;'),'TOTALE fascia tastiera chiusa attaccata sotto barra Indietro');
assert.equal(generatore.includes("position: 'sticky'"),false,'nessuno sticky TOTALE');
assert.ok(generatore.includes('viewportVisiva?.offsetTop') && generatore.includes('totale.style.transform') && !generatore.includes('getBoundingClientRect().top'),'solo TOTALE compensa offsetTop idempotente, nessun feedback rettangolo');
assert.ok(!generatore.includes('progressoTastiera') && !generatore.includes('altezzaMassima'),'TOTALE due stati binari, nessun progresso ne baseline mount');
assert.ok(alimentazione.includes('data-barra-superiore="1"'),'barra Generatore resta fixed immobile PR725');
console.log('nome-data barre tastiera ok');
