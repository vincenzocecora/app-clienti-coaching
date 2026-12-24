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

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const pannello = leggi('app/coach/page.js');
const css = leggi('app/globals.css');

// Ricerca: separazione 8px di sistema, nessun righino aggiunto.
assert.match(css, /\.ricerca-cliente-fissa\{position:sticky;top:calc\(50px \+ env\(safe-area-inset-top\)\);z-index:54;padding-top:8px;padding-bottom:10px\}/);

// Colonna destra unica: stessa larghezza sesso / M-F / mail.
assert.ok(pannello.includes('const LARGHEZZA_COLONNA_DESTRA = 44;'));
assert.ok((pannello.match(/LARGHEZZA_COLONNA_DESTRA/g) || []).length >= 5);

// Tasto sesso pop-up: trasparente, bordo grigio chiaro, lettera
// corrente resta, altra lettera sotto fondo #555 scritta bianca,
// bordo inferiore del tasto mai coperto (pop-up separato sotto).
assert.ok(pannello.includes('function TastoSessoCoach'));
assert.ok(pannello.includes("background: 'transparent'"));
assert.ok(pannello.includes("border: '1px solid #D8D8D8'"));
assert.ok(pannello.includes("background: '#555', color: '#fff'"));
assert.ok(pannello.includes('scarto={2}'));
assert.ok(!pannello.includes('<SceltaDue'), 'vecchi due tasti M/F pannello eliminati');
assert.ok(pannello.includes('const [sessoPopupId, setSessoPopupId] = useState(null);'));

// Conteggio M/F: fuori dal titolo, in colonna, piu' grande (11).
assert.ok(pannello.includes("Clienti attivi ({clientiAttivi.length})"));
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
assert.ok(pannello.includes("mostraAvviso(`Messaggio consegnato a tutti"));
assert.ok(pannello.includes('<PallinoStato stato="scaduto" titolo="Messaggio non ricevuto" />'));
assert.ok(pannello.includes('setTimeout(() => setNonRicevutoMessaggioTutti([]), 60000)'));

assert.ok(pannello.includes("backgroundImage: 'var(--gradiente-testo)'") && pannello.includes('>COACH</h1>'), 'testo COACH grigio sfumato centro sistema');

console.log('test-pannello-coach-messaggio-tutti ok');
