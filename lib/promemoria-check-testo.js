// Testo promemoria check: modulo separato e cancellabile.
// Non contiene logica campanella/chat: produce e riconosce solo il
// messaggio esatto approvato, così la chat può evidenziare nome,
// data e ora in grassetto bordeaux senza trasformarli in link.

export function primoNomePromemoria(nome) {
  const pulito = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!pulito || pulito.includes('@')) return '';
  return pulito.split(' ')[0].replace(/[!.,;:]+$/g, '');
}

import { dataIsoValida, oraValida } from './date-orari.js';

// Fonte unica lib/date-orari.js: data esistente (29-02 solo
// bisestile) e orario 00:00-23:59.
export const dataCheckValida = dataIsoValida;
export const oraCheckValida = oraValida;

export function formattaDataCheck(data) {
  if (!dataCheckValida(data)) return '';
  const [anno, mese, giorno] = String(data).split('-');
  return `${giorno}-${mese}-${anno}`;
}

// Testo esatto richiesto: non aggiungere firma, saluti o varianti.
export function testoPromemoriaCheck({ nome, dataCheck, oraCheck, sesso }) {
  const primoNome = primoNomePromemoria(nome);
  if (!primoNome || !dataCheckValida(dataCheck) || !oraCheckValida(oraCheck)) return '';
  const base = `Ciao ${primoNome}! Ti ricordo l'appuntamento per il check di domani ${formattaDataCheck(dataCheck)} | ${oraCheck}. Conferma il tuo appuntamento quì in chat. 💪🏻`;
  const aggiunta = sesso === 'Donna'
    ? ' Ricorda di venire a *digiuno* da almeno *1h30m*. Per una corretta *raccolta dati* si consiglia di venire in *intimo* o *top/pantaloncino*. Dammi una conferma quì in chat. ☑️'
    : ' Ricorda di venire a *digiuno* da almeno *1h30m*. Dammi una conferma quì in chat. ☑️';
  return base + aggiunta;
}

const REGEX_PROMEMORIA = /^Ciao ([^!\n]+)! Ti ricordo l'appuntamento per il check di domani (\d{2}-\d{2}-\d{4}) \| (\d{2}:\d{2})\. Conferma il tuo appuntamento quì in chat\. 💪🏻( Ricorda di venire a \*digiuno\* da almeno \*1h30m\*\.(?: Per una corretta \*raccolta dati\* si consiglia di venire in \*intimo\* o \*top\/pantaloncino\*\.)? Dammi una conferma quì in chat\. ☑️)?$/;

// Riconosce solo il promemoria esatto: i messaggi normali del coach
// restano testo semplice, senza evidenziazioni o link automatici.
export function analizzaTestoPromemoriaCheck(testo) {
  const m = String(testo || '').match(REGEX_PROMEMORIA);
  if (!m) return null;
  const [, nome, data, ora, aggiunta] = m;
  const [giorno, mese, anno] = data.split('-');
  if (!dataCheckValida(`${anno}-${mese}-${giorno}`) || !oraCheckValida(ora)) return null;
  return { nome, data, ora, aggiunta: aggiunta || '' };
}
