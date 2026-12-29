// Casetta nel pannello coach: apre la HOME del cliente in modalità
// coach autorizzata. Solo logo casetta senza bordi accanto al nome,
// tendina aperta e cliente approvato. Campanella e numerino restano
// del coach; peso/chat/feedback non generano auto-notifiche e i
// messaggi del cliente non vengono segnati letti dal coach.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  clienteIdDaRicerca,
  percorsoHomeClienteCoach,
  percorsoSchedaClienteCoach,
} from '../lib/home-cliente-coach.js';

const radice = new URL('../', import.meta.url);
const leggi = (p) => readFileSync(new URL(p, radice), 'utf8');
const coach = leggi('app/coach/page.js');
const home = leggi('app/cliente/page.js');
const scheda = leggi('app/cliente/scheda/[id]/page.js');
const alimentazione = leggi('components/AlimentazioneUnica.js');
const generatore = leggi('components/GeneratoreUnico.js');
const offline = leggi('lib/offline.js');
const rottaPeso = leggi('app/api/coach/home-cliente/peso/route.js');

const id = '123e4567-e89b-42d3-a456-426614174000';
assert.equal(clienteIdDaRicerca(`?cliente=${id}&vista=generatore`), id);
assert.equal(clienteIdDaRicerca('?cliente=non-valido'), null);
assert.equal(percorsoHomeClienteCoach(id), `/cliente?cliente=${id}`);
assert.equal(percorsoHomeClienteCoach(id, 'generatore'), `/cliente?cliente=${id}&vista=generatore`);
assert.equal(percorsoSchedaClienteCoach('scheda-1', id), `/cliente/scheda/scheda-1?cliente=${id}`);

// Casetta: solo tendina aperta, cliente approvato, nessun bordo o
// riquadro, solo logo bordeaux accanto al nome.
assert.ok(coach.includes("{aperta && cliente.stato === 'approved' && ("));
assert.ok(coach.includes('href={percorsoHomeClienteCoach(cliente.id)}'));
assert.ok(coach.includes("background: 'none', border: 'none', padding: 0, color: '#4d0000'"));
assert.ok(!coach.includes('HOME CLIENTE'), 'nessuna scritta HOME CLIENTE nel pannello');
assert.equal((coach.match(/Apri HOME di/g) || []).length, 1, 'una sola casetta per riga cliente');

// HOME: parametro cliente solo per sessione coach approvata; il
// cliente loggato resta sulla propria HOME.
assert.ok(home.includes("const gestioneCoach = profile?.ruolo === 'coach' && profile.stato === 'approved';"));
assert.ok(home.includes('const clienteId = gestioneCoach ? clienteRichiesto : user.id;'));
assert.ok(home.includes("profiloCliente.ruolo !== 'cliente' || profiloCliente.stato !== 'approved'"));

// Campanella sempre account coach, ritorno COACH, niente numerino
// cliente e niente letti segnati dal coach.
assert.ok(home.includes('<CampanellaNotifiche userId={accountId} endpoint="/api/coach/notifiche" />'));
assert.ok(home.includes("onClick={() => router.replace('/coach')}"));
assert.ok(home.includes('if (!userId || caricamento || modalitaCoach) return;'));
assert.ok(home.includes('if (!chatAperta || !userId || modalitaCoach) return;'));
assert.ok(home.includes('const visti = gestioneCoach ? [] : leggiVistiDispositivo(clienteId, messaggiCaricati);'));

// Peso e chat coach: rotte coach, coda offline dedicata, testi
// corretti e nessuna auto-notifica.
assert.ok(home.includes("fetchAutenticata('/api/coach/home-cliente/peso'"));
assert.ok(home.includes("tipo: 'check-coach'"));
assert.ok(home.includes("setMessaggio(modalitaCoach ? 'Peso salvato.' : 'Peso inviato al coach.');"));
assert.ok(home.includes("fetchAutenticata('/api/coach/messaggio'"));
assert.ok(home.includes("tipo: 'messaggio-coach-home'"));
assert.ok(home.includes("autore: modalitaCoach ? 'coach' : 'cliente'"));
assert.ok(home.includes("setMessaggio(modalitaCoach ? 'Messaggio inviato al cliente.' : 'Messaggio inviato al coach.');"));
assert.ok(offline.includes("voce.tipo === 'check-coach'"));
assert.ok(offline.includes("voce.tipo === 'messaggio-coach-home'"));
assert.ok(offline.includes('!voce.senzaNotificaFeedback'));

// Rotta peso: solo coach approvato, cliente approvato, id stabile,
// peso già letto.
assert.ok(rottaPeso.includes("ruoli: ['coach'], stati: ['approved']"));
assert.ok(rottaPeso.includes("cliente.ruolo !== 'cliente' || cliente.stato !== 'approved'"));
assert.ok(rottaPeso.includes('letto: true'));

// Scheda cliente in modalità coach: target preservato, ritorno
// HOME cliente, scadenza bypassata, feedback senza auto-banner.
assert.ok(scheda.includes('const clienteId = gestioneCoach ? clienteRichiesto : user.id;'));
assert.ok(scheda.includes('setBloccoScaduto(!gestioneCoach && oggi > scadenza);'));
assert.ok(scheda.includes('router.replace(modalitaCoach ? percorsoHomeClienteCoach(userId) : \'/cliente\');'));
assert.ok(scheda.includes('if (!modalitaCoach && daNotificare.length)'));
assert.ok(scheda.includes('senzaNotificaFeedback: modalitaCoach'));

// Alimentazione: scadenza bypassata solo in gestione coach, senza
// programmazione resta bloccata.
assert.ok(alimentazione.includes("bloccoSezioneAlimentazione(sezione, schede, oggi, gestioneCoach)"), 'regola unica blocco: casetta bypassa la scadenza');
assert.ok(alimentazione.includes('gestioneCoach = false'));
assert.ok(home.includes('gestioneCoach={modalitaCoach}'));
assert.ok(alimentazione.includes('gestioneCoach={gestioneCoach}'));
assert.ok(generatore.includes("gestioneCoach ? 'Nessuna riga macro nella scheda.'"));

console.log('test-casetta-home-cliente-coach: ok');
