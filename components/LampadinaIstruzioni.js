'use client';

import { useRef, useState } from 'react';
import PopupSulPosto from './PopupSulPosto';
import TastoX from './TastoX';
import { useChiusuraClickFuori } from '../lib/chiusura-click-fuori';

// Lampadina istruzioni (Vincenzo, 2026-12-23): tasto in alto a
// destra in Generatore e Allenamento; pop-up tipo P (fondo
// #F2F2F2, bordo bordeaux 2, raggio 14, ombra), ancorato alla
// lampadina, sopra tutto, chiusura con ×, lampadina o fuori.
// Ridimensionato per entrare in UNA pagina: testo compatto,
// niente scorrimento interno (overflow hidden); l'altezza massima
// segue lo schermo (100dvh meno barra e margini) solo come rete
// di sicurezza sugli schermi più bassi. Nei testi niente tempi
// tecnici: ricalcolo e salvataggi sono "istantanei".
const ISTRUZIONI = {
  generatore: {
    sottotitolo: 'GENERATORE MACRO',
    sezioni: [
      ['MANUALE / AUTOMATICO', 'Il diario si apre sempre sul giorno attuale e a mezzanotte passa al nuovo giorno; navigando puoi vedere le altre date finché resti in pagina. Sullo stesso giorno resta la modalità lasciata, anche dopo refresh; cambiando giorno torna MANUALE. In MANUALE decidi tutto tu e ON/OFF cambia solo il target. In AUTOMATICO le grammature libere si ricalcolano istantaneamente sul target: priorità a carboidrati, proteine e grassi sulle kcal, equilibri mantenuti e le fonti adatte (carboidrati complessi, proteine nobili, grassi principalmente dall\'olio, che sale o scende per i grassi esatti tenendo conto di quelli già presenti nella fonte proteica) superano i limiti in proporzione quanto serve, anche se sono l\'unica fonte; verdure e frutta restano di supporto e l\'avviso compare solo se manca davvero una fonte adatta.'],
      ['FIX — ALIMENTI FISSATI', 'Scorri un alimento verso destra per fissarlo (FIX) o sbloccarlo, in entrambe le modalità. In AUTOMATICO fissa anche il cambio grammi; in MANUALE il cambio grammi non fissa. Il FIX resta cambiando modalità.'],
      ['ELIMINARE UN ALIMENTO', 'Scorri verso sinistra e tocca Elimina, oppure scorri completamente la barra verso sinistra per eliminarlo subito.'],
      ['AGGIUNGERE ALIMENTI', 'I RECENTI di quel pasto sono nascosti: tocca il timer effimero a sinistra nella barra, accanto al codice a barre, per mostrarli; toccalo di nuovo per chiuderli. Scrivi in “Cerca alimento…” e tocca un suggerimento, oppure la lente a destra nella barra per vedere tutti i risultati. L’alimento entra con la grammatura usata l’ultima volta in quel pasto (100 g se mai usato, dose etichetta integratori). Sotto, la ricerca sul web.'],
      ['CALENDARIO E SALVATAGGI', 'Primo tocco su un giorno: vedi i dati. Secondo tocco sullo stesso giorno: lo selezioni. La giornata si salva istantaneamente da sola. La freccia download SALVA conserva la giornata in GIORNATE SALVATE; dentro, la freccia upload CARICA la carica nel giorno scelto dal calendario.'],
    ],
  },
  allenamento: {
    sottotitolo: 'ALLENAMENTO',
    sezioni: [
      ['SETTIMANA E PROGRAMMA', 'Con SELEZIONA SETTIMANA scorri i numeri col dito o toccane uno: la settimana scelta si ferma nella pillola bordeaux al centro. Sotto trovi PROGRAMMA A, B, C… con Attivazione e Defaticamento quando presenti.'],
      ['COME LEGGERE LA TABELLA', 'Esercizio · Set · Rep · Rec · Kg · Rep chiuse · Tecnica. Set, Rep, Rec e Tecnica sono le indicazioni del coach; Kg e Rep chiuse li segni tu per la settimana selezionata.'],
      ['SEGNARE CARICHI E REP', 'Tocca Kg o Rep chiuse e scrivi il valore. Il numero grigio chiaro è il suggerimento della settimana precedente. Tutto si salva istantaneamente da solo.'],
      ['TIMER RECUPERO', 'Nella barra in alto imposta minuti e secondi con le rotelle (secondi solo 00, 15, 30 o 45), premi play per partire, pausa per fermare e reset per azzerare. A fine recupero suona l’avviso.'],
      ['NOTE E PROGRAMMA PRECEDENTE', 'In Note generali appunti ciò che vuoi, con riferimento alla settimana. La P si trova solo sulla prima settimana del nuovo programma: tienila premuta per vedere i programmi precedenti; rilascia per chiudere. I testi lunghi si scorrono col dito.'],
    ],
  },
};

function IconaLampadina() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-4 10.5c.8.7 1 1.5 1 2.5h6c0-1 .2-1.8 1-2.5A6 6 0 0 0 12 3z" />
    </svg>
  );
}

export default function LampadinaIstruzioni({ tipo }) {
  const [aperto, setAperto] = useState(false);
  const tastoRef = useRef(null);
  useChiusuraClickFuori(() => setAperto(false));
  const istruzioni = ISTRUZIONI[tipo] || ISTRUZIONI.generatore;
  return (
    <span data-popup-sul-posto style={{ display: 'inline-flex' }}>
      <button
        ref={tastoRef}
        type="button"
        aria-label={`Istruzioni ${istruzioni.sottotitolo.toLowerCase()}`}
        aria-expanded={aperto}
        onClick={() => setAperto((v) => !v)}
        style={{
          background: aperto ? '#fff' : 'none',
          color: aperto ? '#4d0000' : '#fff',
          border: 'none',
          borderRadius: 'var(--radius-tasto)',
          cursor: 'pointer',
          padding: 0,
          width: 26,
          height: 26,
          minWidth: 26,
          minHeight: 26,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <IconaLampadina />
      </button>
      {aperto && (
        <PopupSulPosto
          ancora={tastoRef}
          allineamento="destra"
          scarto={8}
          role="dialog"
          aria-label={`Istruzioni ${istruzioni.sottotitolo.toLowerCase()}`}
          stile={{
            width: 'min(94dvw, 420px)',
            maxHeight: 'calc(100dvh - 72px)',
            overflow: 'hidden',
            background: '#F2F2F2',
            color: '#1c1c1c',
            border: '2px solid #4d0000',
            borderRadius: 14,
            boxShadow: '0 14px 40px rgba(0,0,0,.35)',
            boxSizing: 'border-box',
            padding: '10px 12px 12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
            <span style={{ color: '#4d0000', display: 'inline-flex', marginTop: 1 }}><IconaLampadina /></span>
            <div style={{ flex: 1, minWidth: 0, lineHeight: 1.15 }}>
              <div style={{ fontSize: 17, fontWeight: 800, letterSpacing: '.02em' }}>ISTRUZIONI</div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#4d0000', letterSpacing: '.05em' }}>{istruzioni.sottotitolo}</div>
            </div>
            <TastoX variante="chiusura" aria-label="Chiudi istruzioni" onClick={() => setAperto(false)} />
          </div>
          <div aria-hidden="true" style={{ borderTop: '1px solid #D8D8D8', margin: '8px 0 2px' }} />
          {istruzioni.sezioni.map(([titolo, testo]) => (
            <section key={titolo} style={{ marginTop: 8 }}>
              <h3 style={{ margin: 0, fontSize: 12, fontWeight: 800, color: '#4d0000', letterSpacing: '.03em', lineHeight: 1.2 }}>{titolo}</h3>
              <p style={{ margin: '2px 0 0', fontSize: 12, lineHeight: 1.32 }}>{testo}</p>
            </section>
          ))}
        </PopupSulPosto>
      )}
    </span>
  );
}
