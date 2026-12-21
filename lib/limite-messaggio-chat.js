// Regola unica Vincenzo (2026-12-21): messaggi chat cliente/coach
// massimo 1500 caratteri. Conteggio per caratteri Unicode, come
// char_length nel database: un'emoji conta uno, non due.
export const LIMITE_CARATTERI_MESSAGGIO_CHAT = 1500;
export const ERRORE_MESSAGGIO_CHAT_TROPPO_LUNGO =
  `Messaggio troppo lungo: massimo ${LIMITE_CARATTERI_MESSAGGIO_CHAT} caratteri.`;

export function contaCaratteriMessaggioChat(testo) {
  return [...String(testo || '')].length;
}

export function messaggioChatTroppoLungo(testo) {
  return contaCaratteriMessaggioChat(testo) > LIMITE_CARATTERI_MESSAGGIO_CHAT;
}

export function messaggioChatValido(testo) {
  const pulito = String(testo || '').trim();
  return Boolean(pulito) && !messaggioChatTroppoLungo(pulito);
}
