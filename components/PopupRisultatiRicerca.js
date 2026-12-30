'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import TastoX from './TastoX';
import { BORDEAUX, GRIGIO_FONDO, GRIGIO_SCURO, SuggerimentoAlimento } from './alimentazione-ui';
import { formattaIntero, testoValoriAlimento } from '../lib/numeri-non-negativi';
import { calcolaTotaliAlimenti } from '../lib/giornate-salvate';

const useEffettoLayout = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Lente piccola con + dentro la barra ricerca del pasto
// (Vincenzo 2026-12-30, sostituisce tasto + e pop-up centrale
// Aggiungi): barra vuota lente pallida/trasparente e non
// cliccabile; digitando contorno, manico e + bordeaux pieni
// con interno bianco. Il tocco non deve rubare focus/tastiera
// alla ricerca: pointerdown/mousedown preventDefault, il click
// apre/chiude l'elenco completo sul posto sotto la barra.
export function TastoLenteRicerca({ attiva, aperta, nomePasto, onClick }) {
  const colore = attiva ? BORDEAUX : '#b4b4b4';
  return (
    <button
      type="button"
      disabled={!attiva}
      aria-label={`Mostra tutti i risultati ${nomePasto}`}
      aria-haspopup="dialog"
      aria-expanded={aperta}
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      style={{
        position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)',
        width: 30, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'transparent', border: 'none', padding: 0,
        cursor: attiva ? 'pointer' : 'default', opacity: attiva ? 1 : 0.45,
      }}
    >
      <svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="10.5" cy="10.5" r="6.5" fill={attiva ? '#fff' : 'transparent'} stroke={colore} strokeWidth="2" />
        <path d="M10.5 7.5v6M7.5 10.5h6" stroke={colore} strokeWidth="2" strokeLinecap="round" />
        <path d="M15.5 15.5L21 21" stroke={colore} strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

// Timer effimero recenti (Vincenzo 2026-12-30): i recenti del
// pasto restano nascosti e compaiono solo da questo tasto dentro
// la barra, a sinistra accanto al barcode; secondo tocco chiude.
// Logo come timer effimero WhatsApp: 8 punti intorno alle
// lancette, diametro 13px come il cerchio della lente. Chiuso
// punti+lancette bordeaux su trasparente; aperto disco bordeaux
// pieno con punti+lancette bianchi. Senza recenti o digitando
// la ricerca e pallido e non cliccabile, come la lente vuota.
export function TastoTimerRecenti({ attiva, aperta, nomePasto, onClick }) {
  const punti = [[12, 3], [18.4, 5.6], [21, 12], [18.4, 18.4], [12, 21], [5.6, 18.4], [3, 12], [5.6, 5.6]];
  const colore = aperta ? '#fff' : (attiva ? BORDEAUX : '#b4b4b4');
  return (
    <button
      type="button"
      disabled={!attiva}
      aria-label={`${aperta ? 'Chiudi' : 'Mostra'} alimenti recenti ${nomePasto}`}
      aria-expanded={aperta}
      onPointerDown={(e) => e.preventDefault()}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      style={{
        position: 'absolute', left: 2, top: '50%', transform: 'translateY(-50%)',
        width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'transparent', border: 'none', padding: 0,
        cursor: attiva ? 'pointer' : 'default', opacity: attiva ? 1 : 0.45,
      }}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
        {aperta && <circle cx="12" cy="12" r="11.5" fill={BORDEAUX} />}
        {punti.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.9" fill={colore} />)}
        <path d="M12 7.5V12l3.5 2" fill="none" stroke={colore} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

// Elenco completo dei risultati della ricerca del pasto, pop-up
// sul posto sotto la barra (mai centrale): ancorato alla barra
// del pasto, scroll interno, sopra la tastiera e sempre sotto
// TOTALE GIORNATA, che resta visibile. Geometria viewport
// visiva come TOTALE: rettangoli in coordinate visive, top/left
// convertiti una sola volta con offsetTop/offsetLeft della
// viewport visiva; altezza massima fino a 8px sopra il bordo
// inferiore visivo (tastiera aperta = sopra la tastiera).
// Segue barra a scroll pagina/contenitore e a tastiera che si
// apre/chiude, senza accumulare correzioni. zIndex 60: sotto
// la fascia TOTALE (61) anche se la geometria fosse in ritardo
// di un frame, sopra il contenuto del Generatore.
export default function PopupRisultatiRicerca({ indicePasto, nomePasto, testo, risultati, barreRicercaRef, onScegli, onChiudi }) {
  const [posizione, setPosizione] = useState(null);
  useEffettoLayout(() => {
    const viewportVisiva = window.visualViewport;
    let raf = 0;
    const posiziona = () => {
      raf = 0;
      const barra = barreRicercaRef.current[indicePasto];
      if (!barra) return;
      const rettangolo = barra.getBoundingClientRect();
      const totale = document.querySelector('.totale-giornata-fisso');
      const fondoTotale = totale ? totale.getBoundingClientRect().bottom : 0;
      const altezzaVisiva = viewportVisiva?.height || window.innerHeight;
      const topVisivo = Math.max(rettangolo.bottom + 6, fondoTotale + 8);
      const nuova = {
        left: rettangolo.left + (viewportVisiva?.offsetLeft || 0),
        top: topVisivo + (viewportVisiva?.offsetTop || 0),
        width: rettangolo.width,
        maxHeight: Math.max(0, altezzaVisiva - 8 - topVisivo),
      };
      setPosizione((vecchia) => (
        vecchia
          && Math.abs(vecchia.left - nuova.left) <= 0.5
          && Math.abs(vecchia.top - nuova.top) <= 0.5
          && Math.abs(vecchia.width - nuova.width) <= 0.5
          && Math.abs(vecchia.maxHeight - nuova.maxHeight) <= 0.5
          ? vecchia
          : nuova
      ));
    };
    const programma = () => { if (!raf) raf = requestAnimationFrame(posiziona); };
    posiziona();
    programma();
    viewportVisiva?.addEventListener('resize', programma, { passive: true });
    viewportVisiva?.addEventListener('scroll', programma, { passive: true });
    window.addEventListener('scroll', programma, { passive: true, capture: true });
    window.addEventListener('resize', programma, { passive: true });
    window.addEventListener('orientationchange', programma, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      viewportVisiva?.removeEventListener('resize', programma);
      viewportVisiva?.removeEventListener('scroll', programma);
      window.removeEventListener('scroll', programma, { capture: true });
      window.removeEventListener('resize', programma);
      window.removeEventListener('orientationchange', programma);
    };
  }, [indicePasto, barreRicercaRef]);

  // Chiusura toccando fuori da barra del pasto e pop-up stesso:
  // input, lente e x svuota stanno nella barra marcata, quindi
  // scrivere/chiudere dalla lente non chiude a meta gesto.
  useEffect(() => {
    const gestisci = (e) => {
      if (!e.target.closest?.(`[data-ricerca-completa="${indicePasto}"]`)) onChiudi();
    };
    const tasto = (e) => { if (e.key === 'Escape') onChiudi(); };
    document.addEventListener('pointerdown', gestisci);
    document.addEventListener('mousedown', gestisci);
    document.addEventListener('touchstart', gestisci);
    document.addEventListener('keydown', tasto);
    return () => {
      document.removeEventListener('pointerdown', gestisci);
      document.removeEventListener('mousedown', gestisci);
      document.removeEventListener('touchstart', gestisci);
      document.removeEventListener('keydown', tasto);
    };
  }, [indicePasto, onChiudi]);

  return (
    <div
      role="dialog"
      aria-label={`Tutti i risultati ${nomePasto}`}
      data-ricerca-completa={indicePasto}
      data-popup-sul-posto
      onKeyDown={(e) => { if (e.key === 'Escape') onChiudi(); }}
      style={{
        position: 'fixed',
        left: posizione ? posizione.left : 0,
        top: posizione ? posizione.top : 0,
        width: posizione ? posizione.width : 'auto',
        maxHeight: posizione ? posizione.maxHeight : 0,
        visibility: posizione ? 'visible' : 'hidden',
        zIndex: 60,
        background: GRIGIO_FONDO,
        color: '#000',
        border: `2px solid ${BORDEAUX}`,
        borderRadius: 14,
        boxShadow: '0 14px 40px rgba(0,0,0,.35)',
        boxSizing: 'border-box',
        padding: '8px 8px 8px 10px',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginBottom: 6 }}>
        <strong style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: BORDEAUX, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Tutti i risultati · {risultati.length}
        </strong>
        <TastoX
          variante="chiusura"
          aria-label="Chiudi tutti i risultati"
          onPointerDown={(e) => e.preventDefault()}
          onMouseDown={(e) => e.preventDefault()}
          onClick={onChiudi}
          style={{ padding: 2 }}
        />
      </div>
      <div
        data-lista-risultati-ricerca="1"
        style={{
          flex: '0 1 auto', minHeight: 0, overflowY: 'auto',
          overscrollBehavior: 'contain', WebkitOverflowScrolling: 'touch',
          display: 'flex', flexDirection: 'column', gap: 4, paddingRight: 2,
          boxSizing: 'border-box',
        }}
      >
        {risultati.length ? risultati.map(({ alimento: a, motivo, grammiBadge }) => {
          // Gia usato in questo pasto: badge sola grammatura e
          // valori calcolati su quella grammatura, come ricerca.
          const valori = grammiBadge === undefined
            ? testoValoriAlimento(a)
            : (() => {
              const totali = calcolaTotaliAlimenti([{ ...a, grammi: grammiBadge }]);
              return `K${formattaIntero(totali.kcal)}  C${formattaIntero(totali.c)}  P${formattaIntero(totali.p)}  G${formattaIntero(totali.g)}`;
            })();
          return (
            <SuggerimentoAlimento
              key={a.nome}
              nome={a.nome}
              motivo={motivo}
              valori={valori}
              grammiBadge={grammiBadge}
              onClick={() => onScegli(a.nome)}
            />
          );
        }) : (
          <div style={{ fontSize: 12, color: GRIGIO_SCURO, textAlign: 'center', padding: '6px 8px' }}>
            Nessun alimento trovato per “{testo}”.
          </div>
        )}
      </div>
    </div>
  );
}

