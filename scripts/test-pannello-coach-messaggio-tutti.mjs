// Pannello coach 2026-12-24 (anteprime approvate da Vincenzo):
// ricerca separata 8px senza righino, tasto sesso pop-up
// trasparente con altra lettera grigio scuro #555, conteggio
// M/F piu' grande in colonna coi tasti sesso, pulsante mail
// "TUTTI" in grigi senza bordino in stessa colonna, pop-up
// centrale messaggio a tutti i clienti attivi approvati,
// avvisi fine invio con numero invii su totale e pallini
// rossi 60 secondi accanto a chi non l'ha ricevuto.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  chiaveMessaggioTutti, mancantiMessaggioTutti, preparaStatoMessaggioTutti,
  registraEsitiMessaggioTutti, statoMessaggioTuttiVuoto,
} from '../lib/messaggio-tutti.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pannello = leggi('app/coach/page.js');
const css = leggi('app/globals.css');

// Ricerca: separazione 8px di sistema, nessun righino aggiunto.
assert.match(css, /\.ricerca-cliente\{position:relative;z-index:1;padding-top:8px;padding-bottom:10px\}/);

// Colonna destra unica: stessa larghezza sesso / M-F / mail.
assert.ok(pannello.includes('const LARGHEZZA_COLONNA_DESTRA = 44;'));
assert.ok((pannello.match(/LARGHEZZA_COLONNA_DESTRA/g) || []).length >= 5);

// Tasto sesso pop-up: trasparente, bordo grigio chiaro, lettera
// corrente resta, altra lettera sotto fondo #555 scritta bianca,
// bordo inferiore del tasto mai coperto (pop-up separato sotto).
assert.ok(pannello.includes('function TastoSessoCoach'));
assert.ok(pannello.includes("background: 'transparent'"));
assert.ok(pannello.includes("border: '1px solid #D8D8D8'"));
assert.ok(pannello.includes("'var(--gradiente-argento)' : '#555'"));
assert.ok(pannello.includes('scarto={2}'));
assert.ok(!pannello.includes('<SceltaDue'), 'vecchi due tasti M/F pannello eliminati');
assert.ok(pannello.includes('const [sessoPopupId, setSessoPopupId] = useState(null);'));

// Conteggio M/F: fuori dal titolo, in colonna, piu' grande (11).
assert.ok(pannello.includes("Clienti attivi ({conteggiAttivi.attivi})"), 'conteggio attivi fuori dalla ricerca');
assert.ok(!pannello.includes('fontSize: 9, lineHeight: 1.05'), 'vecchio M/F piccolo nel titolo eliminato');
assert.match(pannello, /width: LARGHEZZA_COLONNA_DESTRA, marginRight: 10[\s\S]*?fontSize: 11/);

// Pulsante mail TUTTI: grigi di sistema, niente bordino,
// niente freccetta, letterina con TUTTI piccolino, in colonna.
assert.ok(pannello.includes('aria-label="Messaggio a tutti i clienti attivi"'));
assert.match(pannello, /width: LARGHEZZA_COLONNA_DESTRA, height: 26, minHeight: 26, marginRight: 20, padding: 0, border: 'none'/);
assert.ok(pannello.includes("background: 'var(--gradiente-argento)'"));
assert.ok(pannello.includes('>TUTTI</text>'));

// Pop-up centrale unico + destinatari solo approvati, ricerca
// esclusa dal filtro destinatari.
assert.ok(pannello.includes('<ConfermaCentrale'));
assert.ok(pannello.includes('titolo="Messaggio a tutti i clienti attivi"'));
assert.ok(pannello.includes("const clientiAttiviTutti = clienti.filter((c) => c.ruolo === 'cliente' && c.stato === 'approved');"));

// Invio stesso percorso chat, chiave idempotenza per cliente,
// avvisi con numero invii su totale, pallini rossi 60 secondi.
assert.ok(pannello.includes("fetchAutenticata('/api/coach/messaggio'"));
assert.ok(pannello.includes('chiaveIdempotenza: chiavePer(cliente.id)'));
assert.ok(pannello.includes('Messaggio consegnato a tutti · ${riusciti}/${totale} invii.'));
assert.ok(pannello.includes('Non consegnato a tutti: ${riusciti}/${totale} invii riusciti. Controlla la connessione e riprova.'));
assert.ok(pannello.includes('esclusi.length'), 'esito chiuso con esclusi non attivi');
assert.ok(pannello.includes('segnalato non raggiunto'));
assert.ok(pannello.includes('<PallinoStato stato="scaduto" titolo="Messaggio non ricevuto" />'));
assert.ok(pannello.includes('setTimeout(() => setNonRicevutoMessaggioTutti([]), 60000)'));

assert.ok(pannello.includes("backgroundImage: 'var(--gradiente-testo)'") && pannello.includes('>COACH</h1>'), 'testo COACH grigio sfumato centro sistema');


// --- Punto 15 comportamento: conserva testo/chiavi, solo mancanti ---
{
  const destinatari = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  let seq = 0;
  const genera = () => `chiave-${seq += 1}`;
  let stato = preparaStatoMessaggioTutti(statoMessaggioTuttiVuoto(), 'Ciao a tutti', destinatari);
  const chiaviPrima = destinatari.map((c) => chiaveMessaggioTutti(stato, c.id, genera));
  let esito = registraEsitiMessaggioTutti(stato, [
    { id: 'a', ok: true }, { id: 'b', ok: false }, { id: 'c', ok: true },
  ]);
  assert.deepEqual([esito.completo, esito.riusciti, esito.totale, esito.falliti], [false, 2, 3, ['b']]);
  // Riprova stesso testo: stato conservato, solo il mancante,
  // stessa chiave anti-duplicato per lui.
  stato = preparaStatoMessaggioTutti(stato, 'Ciao a tutti', destinatari);
  assert.deepEqual(mancantiMessaggioTutti(stato, destinatari).map((c) => c.id), ['b']);
  assert.equal(chiaveMessaggioTutti(stato, 'b', genera), chiaviPrima[1]);
  // Nuovo cliente attivo nel frattempo: non era destinatario, fuori.
  assert.deepEqual(
    mancantiMessaggioTutti(stato, [...destinatari, { id: 'd' }]).map((c) => c.id),
    ['b'],
  );
  esito = registraEsitiMessaggioTutti(stato, [{ id: 'b', ok: true }]);
  assert.deepEqual([esito.completo, esito.riusciti, esito.falliti], [true, 3, []]);
  // Testo diverso = nuovo invio: chiavi e riusciti azzerati.
  const nuovo = preparaStatoMessaggioTutti(stato, 'Altro testo', destinatari);
  assert.deepEqual([nuovo.riusciti, Object.keys(nuovo.chiavi).length], [[], 0]);
  assert.deepEqual(mancantiMessaggioTutti(nuovo, destinatari).map((c) => c.id), ['a', 'b', 'c']);
  // Mancante diventato non attivo: escluso, segnalato non
  // raggiunto, esito chiuso; anti-duplicato invariato.
  const stato2 = preparaStatoMessaggioTutti(statoMessaggioTuttiVuoto(), 'Testo', destinatari);
  const chiaveC = chiaveMessaggioTutti(stato2, 'c', genera);
  let esito2 = registraEsitiMessaggioTutti(stato2, [
    { id: 'a', ok: true }, { id: 'b', ok: true }, { id: 'c', ok: false },
  ], destinatari);
  assert.deepEqual([esito2.completo, esito2.falliti, esito2.esclusi], [false, ['c'], []]);
  assert.deepEqual(mancantiMessaggioTutti(stato2, destinatari.slice(0, 2)), []);
  esito2 = registraEsitiMessaggioTutti(stato2, [], destinatari.slice(0, 2));
  assert.deepEqual(
    [esito2.completo, esito2.riusciti, esito2.totale, esito2.falliti, esito2.esclusi, esito2.nonRaggiunti],
    [true, 2, 3, [], ['c'], ['c']],
  );
  assert.equal(chiaveMessaggioTutti(stato2, 'c', genera), chiaveC, 'chiave anti-duplicato conservata');
  // Fallito ancora attivo + escluso insieme: esito aperto solo
  // per il fallito attivo, escluso già segnalato.
  const stato3 = preparaStatoMessaggioTutti(statoMessaggioTuttiVuoto(), 'Testo 3', destinatari);
  const esito3 = registraEsitiMessaggioTutti(stato3, [
    { id: 'a', ok: true }, { id: 'b', ok: false }, { id: 'c', ok: false },
  ], destinatari.slice(0, 2));
  assert.deepEqual([esito3.completo, esito3.falliti, esito3.esclusi, esito3.nonRaggiunti], [false, ['b'], ['c'], ['b', 'c']]);
}
assert.ok(pannello.includes('mancantiMessaggioTutti(stato, destinatari)'));
assert.ok(pannello.includes('registraEsitiMessaggioTutti(stato, esiti, destinatari)'));
assert.ok(!pannello.includes('Modifica il testo per un nuovo invio'), 'vecchia regola mancante non attivo eliminata');

console.log('test-pannello-coach-messaggio-tutti ok');
