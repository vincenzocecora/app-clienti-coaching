// Unico ordine 2026-12-30, punti 1-4 (base PR754):
// 1) Cardio CARDIO/MIN/INC/RES/VEL cliente/editor/PDF, INC/RES
//    normale 10 spostata sinistra ~6px, colonne invariate, valori
//    soli numeri, tempi 5..30,45,60 (niente 35), etichette vuote
//    editor MIN -/INC/RES -/VEL - con aria uguale.
// 2) HOME Chat: Tendina figlia diretta sempre montata come
//    Programmazioni/Alimentazione, contenuto interno dentro, nuovi
//    messaggi visibili a chat chiusa, campo solo a chat aperta,
//    lettura/archiviazione/numerino invariati.
// 3) Didascalia Alimentazione 'Generatore, diario e database.'
// 4) '• Andamento peso', punto dove sta la freccia degli altri.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  TEMPI_CARDIO, colonneAttivazioneDefaticamento, minutiCardio,
  valoreCardioSenzaPrefisso, STILE_INTESTAZIONE_INC_RES,
  attivazionePrecompilata, defaticamentoPrecompilato,
} from '../lib/scheda.js';

const leggi = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const home = leggi('app/cliente/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const editor = leggi('components/SchedaEditor.js');
const cliente = leggi('components/SchedaView.js'); // cliente e PDF (stampa)
const tendina = leggi('components/Tendina.js');

// --- Punto 1: regola unica intestazioni e valori numerici ---
assert.deepEqual(colonneAttivazioneDefaticamento('cardio'), ['CARDIO', 'MIN', 'INC/RES', 'VEL']);
assert.deepEqual(colonneAttivazioneDefaticamento('esercizio'), ['Esercizio', 'Set', 'Rep', 'Rec']);
assert.deepEqual(TEMPI_CARDIO, ['', '5', '10', '15', '20', '25', '30', '45', '60'], 'tempi 5..30,45,60 senza 35');
assert.equal(minutiCardio("30'"), '30', "vecchi minuti con apostrofo mostrati numerici");
assert.equal(minutiCardio('45'), '45');
assert.equal(minutiCardio(''), '');
assert.equal(valoreCardioSenzaPrefisso('P5', 'P'), '5');
assert.equal(valoreCardioSenzaPrefisso('V6', 'V'), '6');
assert.equal(STILE_INTESTAZIONE_INC_RES.fontSize, 10, 'INC/RES carattere 10');
assert.equal(STILE_INTESTAZIONE_INC_RES.fontWeight, 700, 'INC/RES carattere grassetto');
assert.equal(STILE_INTESTAZIONE_INC_RES.transform, 'translateX(-6px)', 'INC/RES spostata sinistra 6px');
assert.equal(attivazionePrecompilata()[0].tempo, '5', 'precompilata attivazione minuti numerici');
assert.equal(defaticamentoPrecompilato()[1].tempo, '15', 'precompilata defaticamento minuti numerici');
for (const [nome, sorgente] of [['cliente/PDF', cliente], ['editor', editor]]) {
  assert.ok(sorgente.includes('colonneAttivazioneDefaticamento(r.tipo)'), `${nome}: intestazioni da regola unica`);
  assert.ok(sorgente.includes('<span style={STILE_INTESTAZIONE_INC_RES}>{colonne[2]}</span>'), `${nome}: INC/RES stile unico`);
  assert.ok(!sorgente.includes("'Tempo'") && !sorgente.includes("'P/R'"), `${nome}: vecchie intestazioni eliminate`);
}
// Colonne invariate (larghezze di prima in entrambe le tabelle).
assert.ok(cliente.includes("<col style={{ width: '32%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '38%' }}"), 'cliente/PDF colonne invariate');
assert.ok(editor.includes("<col style={{ width: 28 }} /><col style={{ width: '44%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '10%' }} /><col style={{ width: '22%' }} /><col style={{ width: '4%' }}"), 'editor colonne invariate');
// Editor: etichette vuote e aria MIN/INC/RES/VEL, valori numerici.
for (const etichetta of ['MIN', 'INC/RES', 'VEL']) {
  assert.ok(editor.includes(`etichettaVuota="${etichetta} -"`), `editor etichetta vuota ${etichetta} -`);
  assert.ok(editor.includes(`ariaLabel="${etichetta}"`), `editor aria ${etichetta}`);
}
assert.ok(editor.includes('valore={minutiCardio(r.tempo)}'), "editor vecchi 30' selezionano 30");
assert.ok(cliente.includes('minutiCardio(r.tempo)'), "cliente/PDF vecchi 30' mostrati 30");

// --- Punto 2: Chat, Tendina figlia diretta sempre montata ---
// Tendina.js sincronizza durata/morph solo se e figlia diretta del
// contenitore pillola-riquadro: la Chat ora lo e, come
// Programmazioni (stessa pagina) e Alimentazione.
assert.ok(tendina.includes("genitore.classList.contains('tendina-pillola-riquadro')"), 'Tendina: durata sulla card solo se figlia diretta');
const blocco = (inizio, fine) => home.slice(home.indexOf(inizio), home.indexOf(fine, home.indexOf(inizio)));
const programmazioni = blocco('riquadro-programmazioni-home', '<CardAlimentazioneHome');
assert.ok(programmazioni.indexOf('</button>') < programmazioni.indexOf("<Tendina aperto={progAperto} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('programmazioni')}>")
  && programmazioni.indexOf("<Tendina aperto={progAperto} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('programmazioni')}>") < programmazioni.indexOf('<div className="contenuto-home-interno">'),
'Programmazioni: Tendina diretta con contenuto interno dentro (riferimento)');
assert.ok(alimentazione.indexOf('<Tendina aperto={aperto} onChiusuraCompleta={onChiusuraCompleta}>') < alimentazione.indexOf('<div className="contenuto-home-interno">'),
  'Alimentazione: Tendina diretta con contenuto interno dentro (riferimento)');
const chat = blocco('riquadro-chat-home', 'contatti-propri');
const iBottoneFine = chat.indexOf('</button>');
const iNuovi = chat.indexOf('{!chatAperta && nuoviCoach.length > 0 && (');
const iTendina = chat.indexOf("<Tendina aperto={chatAperta} onChiusuraCompleta={() => chiusuraTendinaHomeCompleta('chat')}>");
const iContenuto = chat.indexOf('<div className="contenuto-home-interno">', iTendina);
const iThread = chat.indexOf('className="thread-chat"');
const iCampo = chat.indexOf('<CampoInvioChat');
const iFineTendina = chat.indexOf('</Tendina>');
assert.ok(iBottoneFine > -1 && iNuovi > iBottoneFine && iNuovi < iTendina, 'nuovi messaggi fuori tendina, visibili a chat chiusa');
assert.ok(iTendina > iNuovi && iContenuto > iTendina && iThread > iContenuto, 'contenuto interno e thread dentro la tendina');
assert.ok(iCampo > iThread && iCampo < iFineTendina, 'campo e Invia dentro la tendina: solo a chat aperta');
assert.equal((chat.match(/<Tendina aperto=\{chatAperta\} onChiusuraCompleta=/g) || []).length, 1, 'Tendina Chat una, sempre montata');
assert.ok(!chat.includes('{(chatAperta || nuoviCoach.length > 0) && ('), 'niente wrapper condizionale che smonta la tendina');
assert.ok(!chat.includes('{chatAperta && <CampoInvioChat'), 'campo non compare/scompare di scatto');
// Lettura, archiviazione e numerino: percorsi invariati.
assert.ok(home.includes('if (!chatAperta || !userId || modalitaCoach) return;'), 'lettura solo a chat aperta, invariata');
assert.ok(home.includes('segnaLettiServer(ids)') && home.includes('salvaVistiDispositivo(userId, visti)'), 'archiviazione letti invariata');
assert.ok(home.includes('impostaNumerino(messaggi.filter((m) => m.autore === \'coach\' && !m.letto && !nuoviVisti.includes(m.id)).length)'), 'numerino invariato');
assert.ok(home.includes('const nuoviCoach = modalitaCoach ? [] : messaggi.filter'), 'anteprima nuovi invariata (coach casetta escluso)');

// --- Punto 3: didascalia Alimentazione ---
assert.ok(alimentazione.includes('Generatore, diario e database.'), 'didascalia Alimentazione nuova');
assert.ok(!alimentazione.includes('Generatore manuale/automatico, diario e database.'), 'vecchia didascalia eliminata');

// --- Punto 4: punto Andamento peso dove sta la freccia ---
assert.ok(home.includes('>• Andamento peso</span>'), '• Andamento peso');
assert.ok(home.includes("{progAperto ? '▾' : '▸'} Programmazioni"), 'freccia Programmazioni riferimento');
assert.ok(home.includes("{chatAperta ? '▾' : '▸'} Chat"), 'freccia Chat riferimento');
assert.ok(alimentazione.includes("{aperto ? '▾' : '▸'} Alimentazione"), 'freccia Alimentazione riferimento');

console.log('unico ordine 2026-12-30 punti 1-4 ok');
