// Ordinamento unico clienti nel pannello coach. Le precedenze
// esistenti restano prima della scelta: attivi, poi in attesa;
// dentro ciascun gruppo gli spuntati "programmazione da sviluppare"
// in cima. L'ultima programmazione è quella con dataScheda reale
// più recente tra le schede attive (mai created_at/updated_at).
import { dataDaIso, dataItalianaInIso, dataIsoValida } from './date-orari.js';
import { ordinaSchedePerDataProgrammazione } from './scheda.js';

export const ORDINAMENTI_CLIENTI = [
  { valore: 'iscrizione', etichetta: 'Data di iscrizione' },
  { valore: 'nome', etichetta: 'Nome' },
  { valore: 'check', etichetta: 'Data prossimo check' },
  { valore: 'programmazione', etichetta: 'Ultima programmazione' },
];

const tempoCreazioneCliente = (cliente) => {
  const tempo = new Date(cliente?.created_at || 0).getTime();
  return Number.isNaN(tempo) ? 0 : tempo;
};
const nomeCliente = (cliente) => cliente?.nome || cliente?.email || '';
const spareggioNomeIscrizione = (a, b) => nomeCliente(a).localeCompare(nomeCliente(b), 'it')
  || tempoCreazioneCliente(b) - tempoCreazioneCliente(a)
  || String(a?.id || '').localeCompare(String(b?.id || ''));

function ultimaSchedaAttiva(cliente, schedeAttivePerCliente) {
  return ordinaSchedePerDataProgrammazione(schedeAttivePerCliente?.get(cliente.id) || [])[0] || null;
}

export function tempoUltimaProgrammazione(cliente, schedeAttivePerCliente) {
  const valore = String(ultimaSchedaAttiva(cliente, schedeAttivePerCliente)?.dati?.dataScheda || '').trim();
  const data = dataDaIso(valore.slice(0, 10)) || dataDaIso(dataItalianaInIso(valore));
  return data ? data.getTime() : null;
}

function tempoProssimoCheck(cliente, schedeAttivePerCliente) {
  const data = ultimaSchedaAttiva(cliente, schedeAttivePerCliente)?.dati?.prossimoCheck?.data;
  return dataIsoValida(data) ? new Date(`${data}T00:00:00`).getTime() : Number.POSITIVE_INFINITY;
}

export function ordinaClienti(clienti, ordinamento, schedeAttivePerCliente) {
  return [...(clienti || [])].sort((a, b) => {
    const attesa = (a.stato === 'pending' ? 1 : 0) - (b.stato === 'pending' ? 1 : 0);
    if (attesa) return attesa;
    const spunta = (b.programmazione_da_sviluppare ? 1 : 0) - (a.programmazione_da_sviluppare ? 1 : 0);
    if (spunta) return spunta;
    if (ordinamento === 'nome') {
      return nomeCliente(a).localeCompare(nomeCliente(b), 'it')
        || tempoCreazioneCliente(b) - tempoCreazioneCliente(a);
    }
    if (ordinamento === 'check') {
      const diff = tempoProssimoCheck(a, schedeAttivePerCliente)
        - tempoProssimoCheck(b, schedeAttivePerCliente);
      if (diff) return diff;
    }
    if (ordinamento === 'programmazione') {
      const dataA = tempoUltimaProgrammazione(a, schedeAttivePerCliente);
      const dataB = tempoUltimaProgrammazione(b, schedeAttivePerCliente);
      if (dataA !== null && dataB !== null && dataA !== dataB) return dataB - dataA;
      if (dataA !== null && dataB === null) return -1;
      if (dataA === null && dataB !== null) return 1;
      return spareggioNomeIscrizione(a, b);
    }
    return tempoCreazioneCliente(b) - tempoCreazioneCliente(a);
  });
}
