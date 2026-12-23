import {
  LIMITE_CARATTERI_MESSAGGIO_CHAT,
  contaCaratteriMessaggioChat,
  messaggioChatTroppoLungo,
} from '../lib/limite-messaggio-chat';

// Contatore unico chat cliente/coach: sempre visibile sotto la
// casella, bordeaux e grassetto quando si supera il limite.
export default function ContatoreMessaggioChat({ testo }) {
  const caratteri = contaCaratteriMessaggioChat(testo);
  const oltre = messaggioChatTroppoLungo(testo);
  return (
    <div
      aria-live="polite"
      style={{
        textAlign: 'right',
        fontSize: 11,
        lineHeight: 1.2,
        marginTop: 3,
        color: oltre ? '#8a1f1f' : '#888',
        fontWeight: oltre ? 800 : 400,
      }}
    >
      {caratteri}/{LIMITE_CARATTERI_MESSAGGIO_CHAT}
      {oltre ? ' · troppo lungo' : ''}
    </div>
  );
}
