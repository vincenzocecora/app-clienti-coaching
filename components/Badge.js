'use client';

// Punto 24 audit anomalie 2026-12-23 (approvato da Vincenzo):
// un solo componente badge, tre ruoli dichiarati. Le vecchie
// definizioni inline (conteggio novità grigio, CREATO separato,
// pallini 10/11px) sono eliminate: nessuna regola doppia.
// 1. Conteggio: pillola bordeaux #4d0000, testo bianco grassetto
//    font 11; a 0 sparisce.
// 2. Etichetta: stessa famiglia bordeaux/bianco, piccola font 8
//    perché sta dentro la riga alimento (CREATO).
// 3. Stato: pallino unico 10px; verde/giallo/rosso sono le
//    eccezioni funzionali dichiarate al Punto 18 e vivono solo
//    in lib/colori-stato.js.
// Eccezione dichiarata: il numerino sull'icona lo disegna
// iPhone (Badging API, lib/numerino-client.js); conteggio,
// azzeramento a lettura reale e campanella restano intatti.
// I pallini pienezza del calendario COACH sono segni del
// calendario, non badge: invariati.
import { COLORE_STATO_ATTESA, COLORE_STATO_OK, COLORE_STATO_SCADUTO } from '../lib/colori-stato';
import { COLORE_BORDEAUX as BORDEAUX } from '../lib/gradiente-bordeaux';

export function BadgeConteggio({ numero, singolare = 'nuovo', plurale = 'nuovi' }) {
  const n = Math.max(0, Math.floor(Number(numero) || 0));
  if (n === 0) return null;
  return (
    <span
      style={{
        display: 'inline-block',
        background: BORDEAUX,
        color: '#fff',
        borderRadius: 999,
        padding: '1px 7px',
        fontSize: 11,
        fontWeight: 700,
        lineHeight: 1.4,
        marginLeft: 6,
        verticalAlign: 'middle',
      }}
    >
      {n} {n === 1 ? singolare : plurale}
    </span>
  );
}

export function BadgeEtichetta({ children }) {
  return (
    <span
      style={{
        flexShrink: 0,
        background: BORDEAUX,
        color: '#fff',
        borderRadius: 999,
        padding: '1px 5px',
        fontSize: 8,
        fontWeight: 800,
        letterSpacing: 0.5,
        lineHeight: 1.4,
      }}
    >
      {children}
    </span>
  );
}

const COLORI_STATO = {
  ok: COLORE_STATO_OK,
  attesa: COLORE_STATO_ATTESA,
  scaduto: COLORE_STATO_SCADUTO,
};

export function PallinoStato({ stato, titolo, style }) {
  const colore = COLORI_STATO[stato];
  if (!colore) return null;
  return (
    <span
      title={titolo}
      style={{
        display: 'inline-block',
        flex: '0 0 auto',
        width: 10,
        height: 10,
        borderRadius: '50%',
        background: colore,
        verticalAlign: 'middle',
        ...style,
      }}
    />
  );
}
