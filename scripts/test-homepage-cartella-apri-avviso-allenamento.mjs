// Homepage Programmazioni: icona cartella + "Apri".
// Allenamento: primo avviso aggiornato, niente tasto Salva in alto;
// autosalvataggio e resto invariati.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');

assert.ok(home.includes('aria-label="Apri la scheda"'), 'etichetta accessibile invariata');
assert.ok(home.includes('<svg aria-hidden="true" width="18" height="14" viewBox="0 0 24 18"'), 'icona cartella presente');
assert.ok(home.includes('</svg>Apri</Link>'), 'testo Apri accanto alla cartella');
assert.ok(!home.includes('>Apri la scheda</Link>'), 'vecchia dicitura visibile rimossa');
assert.ok(home.includes("display: 'inline-flex', alignItems: 'center', gap: 6"), 'icona e testo allineati');
assert.ok(home.includes("aria-label=\"Apri la scheda\" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: GRADIENTE_BORDEAUX"), 'cartella Apri bordeaux uniforme delle barre Programmazioni e Alimentazione');
assert.ok(!home.includes("aria-label=\"Apri la scheda\" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'linear-gradient"), 'vecchia sfumatura cartella Apri rimossa');

const nuovoAvviso = '• Segna i carichi e le ripetizioni chiuse (Kg; Rep chiuse) nella settimana di riferimento tramite la barra selettrice (Seleziona settimana).';
assert.ok(scheda.includes(nuovoAvviso), 'nuovo primo avviso Allenamento');
assert.ok(!scheda.includes('nelle settimane e nelle sezioni apposite'), 'vecchio primo avviso rimosso');
assert.ok(scheda.includes('• Usa la sezione "Note generali"'), 'secondo avviso invariato');
assert.ok(scheda.includes('• Per vedere il resto dei testi, scorri col dito sui riquadri.'), 'terzo avviso invariato');
assert.ok(scheda.includes('• Una volta segnato un carico o le rep, il file si salva da solo.'), 'quarto avviso invariato');
assert.ok(!scheda.includes('>Salva kg e rep chiuse</button>'), 'tasto Salva kg e rep chiuse rimosso');
assert.ok(scheda.includes('const t = setTimeout(salva, RITARDO_AUTOSAVE_MS);'), 'autosalvataggio unico 500 ms (punto 7)');
assert.ok(scheda.includes("window.addEventListener('prima-pull-refresh', gestisci);"), 'salvataggio prima del pull-refresh invariato');
assert.ok(scheda.includes('{salvataggio && ('), 'stato salvataggio mostrato solo quando presente');

console.log('test-homepage-cartella-apri-avviso-allenamento: ok');
