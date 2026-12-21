// Testo promemoria check: modulo separato e cancellabile.
// Non contiene logica campanella/chat: produce e riconosce solo il
// messaggio esatto approvato, così la chat può evidenziare nome,
// data e ora in grassetto bordeaux senza trasformarli in link.

export function primoNomePromemoria(nome) {
  const pulito = String(nome || '').trim().replace(/\s+/g, ' ');
  if (!pulito || pulito.includes('@')) return '';
  return pulito.split(' ')[0].replace(/[!.,;:]+$/g, '');
}

export function dataCheckValida(data) {
  const m = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const anno = Number(m[1]);
  const mese = Number(m[2]);
  const giorno = Number(m[3]);
  const d = new Date(Date.UTC(anno, mese - 1, giorno));
  return d.getUTCFullYear() === anno && d.getUTCMonth() === mese - 1 && d.getUTCDate() === giorno;
}

export function oraCheckValida(ora) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ora || ''));
}

export function formattaDataCheck(data) {
  const m = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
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
