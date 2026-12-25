// Conteggi pannello coach (audit21 Blocco E): fonte unica per
// sesso e compleanno del cliente, conteggi attivi/M/F indipendenti
// dalla ricerca dell'elenco (la ricerca filtra solo le righe
// mostrate, mai i numeri in testata).
import { ordinaSchedePerDataProgrammazione } from './scheda.js';
import { compleannoOggi } from './date-orari.js';

const sessoValido = (v) => (v === 'Uomo' || v === 'Donna' ? v : null);

// Fonte sesso coerente ovunque (conteggi e tasto M/F): comanda la
// scheda attiva più recente con sesso valido (come la nuova
// programmazione, dove la precedente vince sul profilo), poi il
// sesso di registrazione sul profilo. Senza nessuno dei due: null,
// mai Uomo assunto.
export function sessoClienteCoerente(cliente, schedeAttive) {
  const ordinate = ordinaSchedePerDataProgrammazione(schedeAttive || []);
  for (const scheda of ordinate) {
    const sesso = sessoValido(scheda?.dati?.sesso);
    if (sesso) return sesso;
  }
  return sessoValido(cliente?.sesso);
}

// Attivi = stessa definizione dell'elenco (approvati + in attesa,
// esclusi disattivati e Cestino), ma su tutti i clienti, senza il
// filtro ricerca. Senza sesso noto: contato negli attivi, in
// nessuno dei due M/F.
export function conteggiClientiAttivi(clienti, schedeAttivePerCliente) {
  const attivi = (clienti || []).filter(
    (c) => c?.ruolo === 'cliente' && c.stato !== 'disabled' && !String(c.stato || '').startsWith('trashed'),
  );
  let maschi = 0;
  let femmine = 0;
  attivi.forEach((cliente) => {
    const sesso = sessoClienteCoerente(cliente, schedeAttivePerCliente?.get(cliente.id) || []);
    if (sesso === 'Uomo') maschi += 1;
    else if (sesso === 'Donna') femmine += 1;
  });
  return { attivi: attivi.length, maschi, femmine, senzaSesso: attivi.length - maschi - femmine };
}

// Compleanno: data di nascita della scheda attiva più recente che
// la riporta. Una correzione sulla scheda recente vince su quelle
// vecchie; le schede vecchie da sole non fanno più comparire la
// torta se la recente riporta un'altra data.
export function compleannoClienteOggi(schedeAttive, adesso = new Date()) {
  const ordinate = ordinaSchedePerDataProgrammazione(schedeAttive || []);
  const conNascita = ordinate.find((s) => String(s?.dati?.anagrafica?.dataNascita || '').trim());
  return conNascita ? compleannoOggi(conNascita.dati.anagrafica.dataNascita, adesso) : false;
}
