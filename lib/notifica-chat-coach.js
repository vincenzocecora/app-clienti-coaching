// Banner chat coach->cliente (punto 14 ordine unico Vincenzo
// 2026-12-22): percorso separato e rimovibile, usato solo dalla
// rotta /api/coach/messaggio. Campanella, numerino e ogni altro
// tipo di notifica restano intatti: qui si decide solo se e quando
// riprovare il banner di QUESTO messaggio.
//
// Regola: primo tentativo subito; se la push fallisce per errore
// transitorio (rete/timeout, 429, 5xx del push service, lettura
// subscription fallita) riprova dopo 3 secondi e, se fallisce
// ancora in modo transitorio, dopo 10 secondi dal primo fallimento
// (attesa ulteriore di 7 secondi); poi molla e registra l'esito.
// Errori permanenti (endpoint morto/rifiutato, subscription non
// valida, nessuna subscription attiva, push non configurata) non
// si riprovano: riprovare non cambierebbe nulla.
//
// Niente duplicati: ogni tentativo esclude gli endpoint gia'
// riusciti e quelli falliti in modo permanente, cosi' un
// dispositivo che ha ricevuto il banner non lo riceve di nuovo
// mentre si riprova per un altro dispositivo. Il messaggio in chat
// e' uno solo (chiave idempotenza nella rotta) e il tag push resta
// lo stesso a ogni tentativo: anche nel caso limite il banner si
// sostituisce, non si sdoppia. Il numerino e' quello calcolato
// dalla rotta prima del primo tentativo, invariato alle riprove.

export const ATTESE_RIPROVA_CHAT_MS = [3000, 7000];

const attesaPredefinita = (ms) => new Promise((risolvi) => setTimeout(risolvi, ms));

// Esito di un tentativo da riprovare? Solo transitorio vero:
// falliteTransitorie dal trasporto, oppure lettura subscription
// fallita (DB/rete: tra qualche secondo puo' rispondere).
export function esitoChatDaRiprovare(esito) {
  if (!esito || esito.configurata === false) return false;
  if (Number(esito.falliteTransitorie) > 0) return true;
  return esito.motivo === 'errore-lettura-subscription';
}

export async function inviaBannerChatCoach({
  inviaPush,
  clienti,
  clienteId,
  titolo,
  corpo,
  url = '/cliente',
  tag,
  numerino,
  attesa = attesaPredefinita,
  atteseMs = ATTESE_RIPROVA_CHAT_MS,
}) {
  const escludiEndpoint = new Set();
  let inviate = 0;
  let fallitePermanenti = 0;
  let ultimoEsito = null;
  let tentativi = 0;
  const stati = new Set();

  for (let tentativo = 0; tentativo <= atteseMs.length; tentativo += 1) {
    if (tentativo > 0) await attesa(atteseMs[tentativo - 1]);
    tentativi += 1;
    ultimoEsito = await inviaPush(clienti, clienteId, {
      titolo,
      corpo,
      url,
      tag,
      numerino,
      // Un solo tentativo interno per giro: le riprove sono quelle
      // 3s/10s di questo modulo, non anche il retry 700ms del
      // trasporto (che resta per gli altri tipi di notifica).
      // Timeout 5s: tre giri peggiori (5+3+5+7+5) restano dentro
      // maxDuration 30 della rotta e il pannello, che aspetta con
      // la stessa chiave idempotenza, riceve l'esito finale.
      tentativiInterni: 1,
      timeoutMs: 5000,
      escludiEndpoint: [...escludiEndpoint],
      dettaglioTransitori: true,
      onEsitoEndpoint: (endpoint, esitoEndpoint) => {
        if (esitoEndpoint === 'riuscito' || esitoEndpoint === 'permanente') {
          escludiEndpoint.add(endpoint);
        }
      },
    });
    inviate += Number(ultimoEsito?.inviate) || 0;
    const fallite = Number(ultimoEsito?.fallite) || 0;
    const transitorie = Number(ultimoEsito?.falliteTransitorie) || 0;
    fallitePermanenti += Math.max(0, fallite - transitorie);
    (ultimoEsito?.stati || []).forEach((stato) => stati.add(stato));
    if (!esitoChatDaRiprovare(ultimoEsito)) break;
  }

  const transitorieFinali = Number(ultimoEsito?.falliteTransitorie) || 0;
  const esito = {
    inviate,
    fallite: fallitePermanenti + transitorieFinali,
    configurata: ultimoEsito?.configurata !== false,
    tentativi,
  };
  if (stati.size) esito.stati = [...stati];
  if (!inviate) {
    esito.motivo = ultimoEsito?.motivo
      || (stati.size ? `push-service-${[...stati][0]}` : 'errore-invio');
  }
  return esito;
}
