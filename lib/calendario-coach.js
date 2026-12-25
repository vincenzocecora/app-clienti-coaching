// Logica pura del calendario appuntamenti COACH.
// Ombra storico SOLO se data+ora dell'appuntamento sono già
// superate temporalmente: se un appuntamento futuro viene
// spostato, sulla vecchia data non resta nessuna ombra; se il
// vecchio era già passato (o passa senza nuovo appuntamento),
// resta solo come ombra
// sbiadita sulla vecchia data (tabella separata
// storico_appuntamenti_calendario_coach, trigger migrazione
// 20261222_storico_appuntamenti_calendario_coach). L'ombra non è
// un appuntamento: niente conteggi/pallini, promemoria, notifiche,
// coach 20 minuti o prossimo check, che leggono solo le fonti
// attive. Eliminare il nuovo lascia l'eventuale ombra passata;
// spostarlo di nuovo crea un'ombra sulla data precedente solo se
// quella data+ora è già passata. La X sull'ombra
// elimina solo la riga storico (persistente, non ricompare).
// Con programmazione la fonte unica resta prossimoCheck della
// scheda più recente (non cestinata): aggiunta/modifica/eliminazione
// dal calendario scrivono lì e, al contrario, cambiando data/orario
// del check in editor la vecchia riga solo-calendario viene
// eliminata (editor + trigger migrazione 20261221), così scheda
// cliente, calendario e promemoria restano sincronizzati. Senza programmazione
// l'appuntamento vive solo nella tabella dedicata del calendario
// (appuntamenti_calendario_coach): nessuna scheda viene creata.
import { ordinaSchedePerDataProgrammazione } from './scheda.js';
import { celleMese, dataIsoValida, isoDaData, oraValida, oraValidaOvuota, spostaMese } from './date-orari.js';

// Date/orari: fonte unica lib/date-orari.js (orari 00:00-23:59,
// date esistenti, 29 febbraio solo anni bisestili prossimi 100
// anni e oltre). Qui solo re-export per i componenti esistenti.
export { celleMese, dataIsoValida, isoDaData, oraValida, spostaMese };
// Chiave vista pull-refresh: definizione unica (pannello + calendario).
export const CHIAVE_VISTA_CALENDARIO_PULL_REFRESH = 'calendario-coach-pull-refresh-vista';

// Orari appuntamento a intervalli di 30 minuti (09:00, 09:30,
// 10:00, 10:30...): rotella di scroll sul posto sia per i clienti
// già segnati sia per i nuovi appuntamenti.
export const ORARI_MEZZORA = Array.from({ length: 29 }, (_, i) => {
  const minuti = 7 * 60 + i * 30;
  return `${String(Math.floor(minuti / 60)).padStart(2, '0')}:${minuti % 60 ? '30' : '00'}`;
});
export const oraMezzoraValida = (ora) => ORARI_MEZZORA.includes(String(ora || ''));

const clienteCalendario = (c) => c?.ruolo === 'cliente'
  && (c.stato === 'approved' || c.stato === 'disabled');

// Ultima programmazione utile per cliente (stesso criterio di
// pannello/promemoria): è la scheda sincronizzata dal calendario.
export function schedeCalendario(clienti, schede) {
  const perCliente = new Map();
  (clienti || [])
    .filter((c) => c.ruolo === 'cliente' && !String(c.stato || '').startsWith('trashed'))
    .forEach((cliente) => {
      const scheda = ordinaSchedePerDataProgrammazione(
        (schede || []).filter((s) => s.cliente_id === cliente.id && !s.dati?.cestinata),
      )[0];
      if (scheda) perCliente.set(cliente.id, { cliente, scheda });
    });
  return perCliente;
}

// Una voce per ogni cliente aggiungibile al calendario (approvato o
// disattivato, mai cestinato/in attesa), con o senza programmazione.
// - con scheda: data/ora da prossimoCheck;
// - senza scheda: data/ora dalla riga solo-calendario, se presente;
// - nome inserito a mano e non ancora registrato: riga solo-
//   calendario con cliente_id nullo e nome_calendario; quando una
//   persona con lo stesso nome e cognome si registra, il trigger
//   in migrazione associa la riga al nuovo profilo (omonimi già
//   registrati = nessuna associazione automatica ambigua);
// - scheda creata dopo un appuntamento solo-calendario e ancora
//   senza prossimoCheck: si mostra la riga solo-calendario e al
//   primo salvataggio/eliminazione dal calendario viene assorbita
//   nella scheda (sync) o rimossa, senza doppioni.
export const normalizzaNomeCalendario = (nome) => String(nome || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();

// Nome e cognome inseribili a mano anche se la persona non è
// presente/registrata: almeno due parole, spazi ripuliti.
export function nomeCalendarioValido(nome) {
  const pulito = String(nome || '').trim().replace(/\s+/g, ' ');
  return pulito.split(' ').filter(Boolean).length >= 2 && pulito.length <= 120
    ? pulito : '';
}

function vociManualiCalendario(appuntamentiSenzaScheda) {
  return (appuntamentiSenzaScheda || [])
    .filter((a) => !a.cliente_id && nomeCalendarioValido(a.nome_calendario))
    .map((a) => ({
      cliente: {
        id: `calendario:${a.id || normalizzaNomeCalendario(a.nome_calendario)}`,
        nome: nomeCalendarioValido(a.nome_calendario),
        ruolo: 'cliente',
        stato: 'solo-calendario',
      },
      scheda: null,
      appuntamentoSenzaScheda: a,
      manuale: true,
      data: a.data_check || '',
      ora: oraValidaOvuota(a.ora_check),
    }));
}

function vociCalendario(clienti, schede, appuntamentiSenzaScheda, filtro) {
  const schedePerCliente = schedeCalendario(clienti, schede);
  const senzaPerCliente = new Map(
    (appuntamentiSenzaScheda || []).filter((a) => a.cliente_id).map((a) => [a.cliente_id, a]),
  );
  const voci = (clienti || [])
    .filter(filtro)
    .map((cliente) => {
      const scheda = schedePerCliente.get(cliente.id)?.scheda || null;
      const appuntamentoSenzaScheda = senzaPerCliente.get(cliente.id) || null;
      const checkScheda = scheda?.dati?.prossimoCheck || {};
      const daScheda = dataIsoValida(checkScheda.data);
      return {
        cliente,
        scheda,
        appuntamentoSenzaScheda,
        data: daScheda ? checkScheda.data : (appuntamentoSenzaScheda?.data_check || ''),
        ora: oraValidaOvuota(daScheda ? checkScheda.ora : appuntamentoSenzaScheda?.ora_check),
      };
    })
    .sort((a, b) => String(a.cliente.nome || a.cliente.email || '')
      .localeCompare(String(b.cliente.nome || b.cliente.email || ''), 'it'));
  return [...voci, ...vociManualiCalendario(appuntamentiSenzaScheda)]
    .sort((a, b) => String(a.cliente.nome || a.cliente.email || '')
      .localeCompare(String(b.cliente.nome || b.cliente.email || ''), 'it'));
}

export function clientiCalendario(clienti, schede, appuntamentiSenzaScheda = []) {
  return vociCalendario(clienti, schede, appuntamentiSenzaScheda, clienteCalendario);
}

export function appuntamentiCalendario(clienti, schede, appuntamentiSenzaScheda = []) {
  // Elenco come prima: ogni cliente non cestinato con un check,
  // anche se nel frattempo è tornato in attesa di approvazione.
  return vociCalendario(
    clienti,
    schede,
    appuntamentiSenzaScheda,
    (c) => c?.ruolo === 'cliente' && !String(c.stato || '').startsWith('trashed'),
  )
    .filter((a) => dataIsoValida(a.data))
    .sort((a, b) => a.data.localeCompare(b.data)
      || (a.ora || '99:99').localeCompare(b.ora || '99:99')
      || String(a.cliente.nome || a.cliente.email || '').localeCompare(String(b.cliente.nome || b.cliente.email || ''), 'it'));
}

const normalizzaRicerca = (testo) => String(testo || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .trim();

// Ricerca libera per "Aggiungi appuntamento": man mano che il coach
// scrive compaiono i suggerimenti (nome o email, accenti ignorati),
// chi inizia con il testo cercato per primo. Testo vuoto = nessun
// suggerimento: la scelta avviene sempre toccando un suggerimento.
export function suggerimentiClientiCalendario(voci, testo, massimo = 8) {
  const cercato = normalizzaNomeCalendario(testo);
  if (!cercato) return [];
  return (voci || [])
    .map((voce) => {
      const nome = normalizzaNomeCalendario(voce.cliente.nome);
      const email = normalizzaRicerca(voce.cliente.email);
      const rango = nome.startsWith(cercato) ? 0
        : nome.split(/\s+/).some((parola) => parola.startsWith(cercato)) ? 1
          : nome.includes(cercato) ? 2
            : email.includes(cercato) ? 3 : -1;
      return { voce, rango };
    })
    .filter(({ rango }) => rango >= 0)
    .sort((a, b) => a.rango - b.rango
      || String(a.voce.cliente.nome || a.voce.cliente.email || '')
        .localeCompare(String(b.voce.cliente.nome || b.voce.cliente.email || ''), 'it'))
    .slice(0, massimo)
    .map(({ voce }) => voce);
}

// Promemoria già inviato per quel cliente+data: righe del log
// promemoria (cliente_id/data_check) e/o chiavi idempotenza dei
// messaggi chat (promemoria-check:<cliente>:<data>), così l'avviso
// solo-coach resta anche se il messaggio viene poi eliminato e
// funziona pure prima che la lettura del log sia attiva.
export function promemoriaGiaInviato(promemoriaInviati, clienteId, data) {
  if (!clienteId || !dataIsoValida(data)) return false;
  const chiave = `promemoria-check:${clienteId}:${data}`;
  return (promemoriaInviati || []).some((voce) => (
    typeof voce === 'string'
      ? voce === chiave
      : voce?.cliente_id === clienteId && String(voce?.data_check || '').slice(0, 10) === data
  ));
}


// Appuntamento passato: data+orario strettamente superati
// (all'istante esatto è ancora attivo; senza orario conta solo
// la data precedente a oggi). Diventa ombra storico, ma il
// prossimo check sulla scheda non viene toccato: scadenza
// programmazione e sync restano quelli di sempre finché un
// nuovo appuntamento non lo sostituisce.
export function appuntamentoPassato(appuntamento, adesso = new Date()) {
  const data = String(appuntamento?.data || '').slice(0, 10);
  if (!dataIsoValida(data)) return false;
  const ora = oraValidaOvuota(appuntamento?.ora);
  const [anno, mese, giorno] = data.split('-').map(Number);
  const istante = ora
    ? new Date(anno, mese - 1, giorno, Number(ora.slice(0, 2)), Number(ora.slice(3, 5)))
    : new Date(anno, mese - 1, giorno + 1);
  return istante.getTime() < adesso.getTime();
}

export function appuntamentiAttiviCalendario(appuntamenti, adesso = new Date()) {
  return (appuntamenti || []).filter((a) => !appuntamentoPassato(a, adesso));
}

// Ombre storico da mostrare: righe della tabella separata già
// passate più appuntamenti attivi già passati (derivati, prossimo
// check intatto). Una riga storico futura (vecchia regola) non è
// un'ombra e non compare. Escluse: date non valide, cliente cestinato,
// doppioni, ombre cancellate con la X (tombstone persistente:
// non ricompaiono al refresh) e ombre coincidenti con un
// appuntamento ancora attivo/futuro dello stesso soggetto
// (spostato indietro sulla vecchia data/orario: resta solo
// l'attivo normale, niente doppia riga). Se l'attivo coincidente
// è passato, è lui stesso l'ombra.
export function ombreCalendario(clienti, appuntamenti, storico, cancellate = [], adesso = new Date()) {
  const clientiPerId = new Map((clienti || []).map((c) => [c.id, c]));
  const chiaveSoggetto = (clienteId, nome) => (clienteId
    ? `cliente:${clienteId}`
    : `nome:${normalizzaNomeCalendario(nome)}`);
  const chiaveOmbra = (clienteId, nome, data, ora) => (
    `${chiaveSoggetto(clienteId, nome)}|${data}|${ora || ''}`
  );
  const attiviFuturi = new Set((appuntamenti || [])
    .filter((a) => !appuntamentoPassato(a, adesso))
    .map((a) => chiaveOmbra(a.manuale ? null : a.cliente?.id, a.cliente?.nome, a.data, a.ora)));
  const soppresse = new Set((cancellate || []).map((riga) => chiaveOmbra(
    riga.cliente_id || null,
    riga.nome_calendario,
    String(riga.data_check || '').slice(0, 10),
    oraValidaOvuota(riga.ora_check),
  )));
  const viste = new Set();
  const risultato = [];
  const aggiungi = (ombra) => {
    const chiave = chiaveOmbra(ombra.cliente_id, ombra.nome_calendario, ombra.data, ombra.ora);
    if (attiviFuturi.has(chiave) || soppresse.has(chiave) || viste.has(chiave)) return;
    viste.add(chiave);
    risultato.push(ombra);
  };
  // Prima le righe storico salvate (id reale), poi le derivate
  // dagli attivi passati: stesso soggetto/data/orario = una sola.
  (storico || []).forEach((riga) => {
    const data = String(riga?.data_check || '').slice(0, 10);
    const ora = oraValidaOvuota(riga?.ora_check);
    if (!dataIsoValida(data) || !appuntamentoPassato({ data, ora }, adesso)) return;
    const cliente = riga.cliente_id ? clientiPerId.get(riga.cliente_id) : null;
    if (riga.cliente_id && (!cliente || String(cliente.stato || '').startsWith('trashed'))) return;
    const nome = cliente?.nome || cliente?.email || nomeCalendarioValido(riga.nome_calendario);
    if (!nome) return;
    aggiungi({
      id: riga.id,
      cliente_id: riga.cliente_id || null,
      nome_calendario: nome,
      cliente: { id: riga.cliente_id || `calendario:${normalizzaNomeCalendario(nome)}`, nome },
      data,
      ora,
      storico: true,
      derivata: false,
    });
  });
  (appuntamenti || [])
    .filter((a) => appuntamentoPassato(a, adesso))
    .forEach((a) => {
      const nome = a.cliente?.nome || a.cliente?.email;
      if (!nome) return;
      const clienteId = a.manuale ? null : (a.cliente?.id || null);
      aggiungi({
        id: `passato:${chiaveOmbra(clienteId, nome, a.data, a.ora)}`,
        cliente_id: clienteId,
        nome_calendario: nome,
        cliente: { id: a.cliente.id, nome },
        data: a.data,
        ora: a.ora || '',
        storico: true,
        derivata: true,
      });
    });
  return risultato.sort((a, b) => a.data.localeCompare(b.data)
    || (a.ora || '99:99').localeCompare(b.ora || '99:99')
    || a.cliente.nome.localeCompare(b.cliente.nome, 'it'));
}
