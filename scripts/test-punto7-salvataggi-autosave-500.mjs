// Punto 7 audit anomalie: salvataggi, una sola regola secondo
// il tipo. Autosave unico 500 ms (decisione Vincenzo, non 1 s),
// stesso segnale «Salvataggio…» / «Salvato», azioni singole
// immediate con avviso, Generatore manuale con conferma,
// errori avviso fisso senza perdere modifiche, refresh e
// cambio schermata salvano prima. Vecchie regole eliminate.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (file) => readFileSync(new URL(file, radice), 'utf8');
const regola = leggi('lib/salvataggio-automatico.js');
const editor = leggi('app/coach/scheda/[id]/page.js');
const cliente = leggi('app/cliente/scheda/[id]/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const promemoria = leggi('components/PromemoriaPesoCoach.js');
const refresh = leggi('lib/refresh-pagina.js');

// Regola unica: 500 ms e testi unici.
assert.ok(regola.includes('export const RITARDO_AUTOSAVE_MS = 500;'), 'autosave 500 ms');
assert.ok(regola.includes("export const TESTO_SALVATAGGIO_IN_CORSO = 'Salvataggio…';"), 'segnale in corso unico');
assert.ok(regola.includes("export const TESTO_SALVATO = 'Salvato';"), 'segnale salvato unico');
assert.ok(regola.includes('TESTO_OFFLINE_SALVATO_TELEFONO'), 'testo offline unico');

// Modifiche continue: tutti e tre usano la costante, nessun
// vecchio timer 2000/1000 e nessun vecchio testo di stato.
for (const [nome, sorgente] of [['editor', editor], ['cliente', cliente], ['alimentazione', alimentazione]]) {
  assert.ok(sorgente.includes('RITARDO_AUTOSAVE_MS'), `${nome}: costante autosave unica`);
  assert.ok(sorgente.includes('TESTO_SALVATAGGIO_IN_CORSO'), `${nome}: segnale Salvataggio…`);
  assert.ok(sorgente.includes('TESTO_SALVATO'), `${nome}: segnale Salvato`);
  assert.ok(!sorgente.includes('setTimeout(salva, 2000)'), `${nome}: vecchio autosave 2 s eliminato`);
  assert.ok(!sorgente.includes("setSalvataggio('Salvata.')"), `${nome}: vecchio testo Salvata eliminato`);
  assert.ok(!sorgente.includes('Kg e rep chiuse salvati.'), `${nome}: vecchio testo kg/rep eliminato`);
  assert.ok(sorgente.includes("window.addEventListener('prima-pull-refresh', gestisci);"), `${nome}: salva prima del refresh`);
}
assert.ok(editor.includes('const t = setTimeout(salva, RITARDO_AUTOSAVE_MS);'), 'editor timer unico');
assert.ok(cliente.includes('const t = setTimeout(salva, RITARDO_AUTOSAVE_MS);'), 'cliente timer unico');
assert.ok(alimentazione.includes('salva(); }, RITARDO_AUTOSAVE_MS);'), 'alimentazione timer unico');
assert.ok(!alimentazione.includes('salva(); }, 1000);'), 'alimentazione vecchio debounce 1 s eliminato');

// Tasto Salva editor resta, stessa funzione salva().
assert.ok(editor.includes('<button className="btn btn-salva-invariato" onClick={salva}>Salva</button>'), 'Salva editor immediato stessa funzione');

// Cambio schermata salva prima: Torna al pannello / TORNA AD
// HOME / Indietro Alimentazione aspettano il salvataggio.
assert.ok(editor.includes('const tornaAlPannello = async () => {'), 'editor torna salva prima');
assert.equal((editor.match(/onClick=\{tornaAlPannello\}/g) || []).length, 2, 'editor entrambi i Torna salvano prima');
assert.ok(cliente.includes('const tornaHome = async () => {'), 'cliente torna salva prima');
assert.ok(cliente.includes('onClick={tornaHome}'), 'cliente TORNA AD HOME salva prima');
assert.ok(alimentazione.includes('if (sporcoRef.current || salvataggioInCorsoRef.current) await salva();'), 'alimentazione Indietro aspetta salvataggio');
assert.ok(refresh.includes('salvaPrimaDiLasciare'), 'refresh salva prima unico');

// Alimentazione: segnale in barra, errore/offline avviso fisso
// una volta per passaggio, sporco non azzerato con modifiche
// arrivate durante il salvataggio.
assert.ok(alimentazione.includes("const [salvataggio, setSalvataggio] = useState('');"), 'alimentazione stato salvataggio');
assert.ok(alimentazione.includes('aria-live="polite"'), 'alimentazione segnale in barra');
assert.ok(alimentazione.includes('mostraAvvisoOfflineUnaVolta()'), 'alimentazione offline avviso una volta (punto 17)');
assert.ok(!alimentazione.includes('avvisoOfflineRef'), 'alimentazione vecchio segno locale eliminato (punto 17)');
assert.ok(alimentazione.includes('if (datiRef.current === snapshotDati) sporcoRef.current = false;'), 'alimentazione modifiche in corso non perse');

// Generatore/manuale: conferma dopo il tocco, unico punto.
assert.ok(alimentazione.includes("mostraAvviso('Giornata salvata in Giornate salvate.', 'ok');"), 'conferma salva in giornate');
assert.ok(alimentazione.includes("mostraAvviso('Giornata salvata nel diario.', 'ok');"), 'conferma salva nel diario');

// Azione singola promemoria: conferma fissa successo ed errore.
assert.ok(promemoria.includes("mostraAvviso('Promemoria peso salvato.', 'ok');"), 'promemoria conferma salvataggio');
assert.ok(promemoria.includes("mostraAvviso('Promemoria peso rimosso.', 'ok');"), 'promemoria conferma rimozione');
assert.ok(promemoria.includes("setErrore('Promemoria non salvato."), 'promemoria errore avviso');

console.log('test-punto7-salvataggi-autosave-500: ok');
