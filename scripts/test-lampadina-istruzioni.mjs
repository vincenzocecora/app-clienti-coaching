// Lampadina istruzioni Generatore/Allenamento (2026-12-23):
// tasto in alto a destra, pop-up tipo P ancorato, una pagina
// senza scorrimento, testi senza tempi tecnici.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const lampadina = leggi('components/LampadinaIstruzioni.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');

assert.ok(alimentazione.includes("{sezione === 'generatore' && <LampadinaIstruzioni tipo=\"generatore\" />}"), 'lampadina solo Generatore');
assert.ok(scheda.includes("{sezione === 'allenamento' && <LampadinaIstruzioni tipo=\"allenamento\" />}"), 'lampadina solo Allenamento');
const barraGeneratore = alimentazione.slice(alimentazione.lastIndexOf('data-barra-superiore'));
assert.ok(barraGeneratore.indexOf('PulsanteRefresh') < barraGeneratore.indexOf('LampadinaIstruzioni'), 'Generatore: refresh poi lampadina a destra');
const barraAllenamento = scheda.slice(scheda.indexOf("sezione === 'allenamento' && <TimerAllenamento"));
assert.ok(barraAllenamento.indexOf('TimerAllenamento') < barraAllenamento.indexOf('PulsanteRefresh'), 'Allenamento: timer centrale');
assert.ok(barraAllenamento.indexOf('PulsanteRefresh') < barraAllenamento.indexOf('LampadinaIstruzioni'), 'Allenamento: refresh poi lampadina a destra');

assert.ok(lampadina.includes("background: '#F2F2F2'"), 'pop-up tipo P fondo grigio tenue');
assert.ok(lampadina.includes("border: '2px solid #4d0000'"), 'pop-up tipo P bordo bordeaux');
assert.ok(lampadina.includes('borderRadius: 14'), 'pop-up tipo P raggio 14');
assert.ok(lampadina.includes('allineamento="destra"'), 'ancorato alla lampadina a destra');
assert.ok(lampadina.includes("overflow: 'hidden'"), 'una pagina: niente scorrimento interno');
assert.ok(lampadina.includes("maxHeight: 'calc(100dvh - 72px)'"), 'entra nello schermo');
assert.ok(!lampadina.includes('overflowY'), 'nessuna regola di scorrimento residua');
assert.ok(!lampadina.includes('500 ms') && !lampadina.includes('500ms'), 'niente tempi tecnici nei testi');
assert.ok(lampadina.includes('istantaneamente'), 'concetto istantaneo');
assert.ok(lampadina.includes('scorri completamente la barra verso sinistra'), 'eliminazione completa a sinistra');
assert.ok(lampadina.includes('La P si trova solo sulla prima settimana del nuovo programma'), 'P solo prima settimana');
assert.ok(lampadina.includes('FIX — ALIMENTI FISSATI') && lampadina.includes('ELIMINARE UN ALIMENTO'), 'Generatore: FIX ed eliminazione');
assert.ok(lampadina.includes('useChiusuraClickFuori'), 'chiusura toccando fuori');
assert.ok(!lampadina.includes('il tasto +'), 'istruzioni Generatore senza tasto + eliminato');
assert.ok(lampadina.includes('la lente a destra nella barra per vedere tutti i risultati'), 'istruzioni Generatore: lente tutti i risultati');
assert.ok(lampadina.includes('timer effimero a sinistra nella barra, accanto al codice a barre'), 'istruzioni Generatore: timer accanto barcode a sinistra');
assert.ok(lampadina.includes('aria-expanded={aperto}'), 'stato tasto dichiarato');
assert.ok(lampadina.includes('freccia download SALVA conserva la giornata in GIORNATE SALVATE') && lampadina.includes('freccia upload CARICA la carica nel giorno scelto'), 'lampadina download SALVA e upload CARICA');
assert.ok(!lampadina.includes('SALVA IN DATA') && !lampadina.includes('SALVA IN GIORNATE'), 'lampadina senza vecchi tasti');

console.log('test-lampadina-istruzioni ok');
