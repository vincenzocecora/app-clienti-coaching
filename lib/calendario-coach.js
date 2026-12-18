// Logica pura del calendario appuntamenti COACH.
// Fonte unica: prossimoCheck della programmazione più recente
// (non cestinata) di ogni cliente. Aggiunta/modifica/eliminazione
// dal calendario scrivono lì, così scheda cliente, editor e
// promemoria restano sincronizzati senza una seconda tabella.
import { ordinaSchedePerDataProgrammazione } from './scheda.js';

export const dataIsoValida = (data) => {
  const m = String(data || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return false;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getFullYear() === Number(m[1]) && d.getMonth() === Number(m[2]) - 1 && d.getDate() === Number(m[3]);
};

export const oraValida = (ora) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(ora || ''));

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

export function appuntamentiCalendario(clienti, schede) {
  return [...schedeCalendario(clienti, schede).values()]
    .map(({ cliente, scheda }) => ({
      cliente,
      scheda,
      data: scheda.dati?.prossimoCheck?.data || '',
      ora: scheda.dati?.prossimoCheck?.ora || '',
    }))
    .filter((a) => dataIsoValida(a.data))
    .sort((a, b) => a.data.localeCompare(b.data)
      || (a.ora || '99:99').localeCompare(b.ora || '99:99')
      || String(a.cliente.nome || a.cliente.email || '').localeCompare(String(b.cliente.nome || b.cliente.email || ''), 'it'));
}
