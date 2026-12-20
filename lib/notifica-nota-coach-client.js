// Coda locale del percorso separato notifica nota coach.
// Se la nota viene inserita offline o la push ha un errore
// transitorio, l'editor riprova alla riapertura/ritorno online.
// Il server resta autoritativo su giorno di creazione scheda,
// esistenza della nota e anti-duplicati.
import { fetchAutenticata } from './sessione-api.js';

function chiaveCoda(schedaId) {
  return `notifica-nota-coach-pendenti:${schedaId}`;
}

export function leggiNoteCoachPendenti(schedaId) {
  try {
    const lista = JSON.parse(window.localStorage.getItem(chiaveCoda(schedaId)) || '[]');
    return Array.isArray(lista)
      ? lista.filter((x) => x && typeof x.notaId === 'string')
      : [];
  } catch {
    return [];
  }
}

function salvaNoteCoachPendenti(schedaId, lista) {
  try {
    if (lista.length) window.localStorage.setItem(chiaveCoda(schedaId), JSON.stringify(lista));
    else window.localStorage.removeItem(chiaveCoda(schedaId));
  } catch { /* spazio non disponibile: resta il tentativo in sessione */ }
}

export function accodaNotaCoach(schedaId, notaId) {
  const lista = leggiNoteCoachPendenti(schedaId);
  if (!lista.some((x) => x.notaId === notaId)) {
    lista.push({ notaId, accodataIl: new Date().toISOString() });
    salvaNoteCoachPendenti(schedaId, lista);
  }
  return lista;
}

export function rimuoviNotaCoachPendente(schedaId, notaId) {
  salvaNoteCoachPendenti(
    schedaId,
    leggiNoteCoachPendenti(schedaId).filter((x) => x.notaId !== notaId),
  );
}

export async function inviaNotificaNotaCoach({ schedaId, clienteId, notaId }) {
  let risposta;
  let esito = {};
  for (let tentativo = 0; tentativo < 8; tentativo += 1) {
    risposta = await fetchAutenticata('/api/coach/notifica-nota-coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schedaId, clienteId, notaId }),
    }, { timeoutMs: 15000, riprovaServer: true });
    esito = await risposta.json().catch(() => ({}));
    if (risposta.status !== 409 || esito.motivo !== 'invio-in-corso' || tentativo === 7) break;
    await new Promise((risolvi) => setTimeout(risolvi, 3000));
  }
  return { risposta, esito };
}
