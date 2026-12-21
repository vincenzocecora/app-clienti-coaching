// Logica pura del calendario appuntamenti COACH.
// Con programmazione la fonte unica resta prossimoCheck della
// scheda più recente (non cestinata): aggiunta/modifica/eliminazione
// dal calendario scrivono lì e, al contrario, cambiando data/orario
// del check in editor la vecchia riga solo-calendario viene
// eliminata (editor + trigger migrazione 20261221), così scheda
// cliente, calendario e promemoria restano sincronizzati. Senza programmazione
// l'appuntamento vive solo nella tabella dedicata del calendario
// (appuntamenti_calendario_coach): nessuna scheda viene creata.
import { ordinaSchedePerDataProgrammazione } from './scheda.js';

export const dataIsoValida = (data) => {
  const m = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
};

export const oraValida = (ora) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ora || ''));

// Orari appuntamento a intervalli di 30 minuti (09:00, 09:30,
// 10:00, 10:30...): rotella di scroll sul posto sia per i clienti
// già segnati sia per i nuovi appuntamenti.
export const ORARI_MEZZORA = Array.from({ length: 29 }, (_, i) => {
  const minuti = 7 * 60 + i * 30;
  return `${String(Math.floor(minuti / 60)).padStart(2, '0')}:${minuti % 60 ? '30' : '00'}`;
});
export const oraMezzoraValida = (ora) => ORARI_MEZZORA.includes(String(ora || ''));

export const isoDaData = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function spostaMese(anno, mese, delta) {
  const d = new Date(anno, mese + delta, 1);
  return { anno: d.getFullYear(), mese: d.getMonth() };
}

// Griglia lunedì-domenica: celle vuote iniziali + giorni del mese.
export function celleMese(anno, mese) {
  const primo = new Date(anno, mese, 1);
  const vuote = (primo.getDay() + 6) % 7;
  const giorni = new Date(anno, mese + 1, 0).getDate();
  return [
    ...Array.from({ length: vuote }, () => null),
    ...Array.from({ length: giorni }, (_, i) => isoDaData(new Date(anno, mese, i + 1))),
  ];
}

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
      ora: a.ora_check || '',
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
        ora: daScheda ? (checkScheda.ora || '') : (appuntamentoSenzaScheda?.ora_check || ''),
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
