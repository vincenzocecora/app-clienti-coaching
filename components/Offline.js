'use client';

import { useEffect, useRef, useState } from 'react';
import { pendentiOffline, sincronizzaCoda } from '../lib/offline';

// Registra il service worker, mostra l'avviso offline/online e sincronizza
// la coda delle modifiche appena la rete torna.
export default function Offline() {
  const [online, setOnline] = useState(true);
  const [pendenti, setPendenti] = useState(0);
  const [sincronizzato, setSincronizzato] = useState(false);
  const [mostraOffline, setMostraOffline] = useState(false);
  const [mostraOnline, setMostraOnline] = useState(false);
  const timerOnline = useRef(null);
  const offlineDa = useRef(null);
  const timerOffline = useRef(null);

  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* offline non disponibile su questo browser */ });
    }
    setOnline(navigator.onLine);
    setPendenti(pendentiOffline());
    const mostraAvvisoOnline = () => { setMostraOnline(true); clearTimeout(timerOnline.current); timerOnline.current = setTimeout(() => setMostraOnline(false), 5000); };
    if (navigator.onLine) { if (pendentiOffline() > 0) mostraAvvisoOnline(); sincronizzaCoda(); }

    // Il pop-up ⚠️ Offline compare fisso al centro appena sotto la barra
    // solo se la rete manca da più di 30 secondi (dall'apertura, se già
    // offline, o da quando la rete cade) e sparisce appena si torna online.
    const programmaBadge = () => {
      if (offlineDa.current == null) offlineDa.current = Date.now();
      const resta = 30000 - (Date.now() - offlineDa.current);
      if (resta <= 0) { setMostraOffline(true); return; }
      clearTimeout(timerOffline.current);
      clearTimeout(timerOnline.current);
      timerOffline.current = setTimeout(() => { if (!navigator.onLine) setMostraOffline(true); }, resta);
    };
    if (!navigator.onLine) programmaBadge();

    const suOnline = () => {
      setOnline(true);
      offlineDa.current = null;
      clearTimeout(timerOffline.current);
      clearTimeout(timerOnline.current);
      setMostraOffline(false);
      mostraAvvisoOnline();
      sincronizzaCoda();
    };
    const suOffline = () => { setOnline(false); programmaBadge(); };
    const suCoda = (e) => setPendenti(e.detail?.pendenti ?? pendentiOffline());
    const suSync = () => { setSincronizzato(true); mostraAvvisoOnline(); setTimeout(() => setSincronizzato(false), 5000); };
    const suVisibile = () => {
      if (document.visibilityState !== 'visible') return;
      const mostraAvvisoOnline = () => { setMostraOnline(true); clearTimeout(timerOnline.current); timerOnline.current = setTimeout(() => setMostraOnline(false), 5000); };
    if (navigator.onLine) { if (pendentiOffline() > 0) mostraAvvisoOnline(); sincronizzaCoda(); }
      else programmaBadge();
    };
    window.addEventListener('online', suOnline);
    window.addEventListener('offline', suOffline);
    window.addEventListener('offline-coda', suCoda);
    window.addEventListener('offline-sincronizzato', suSync);
    document.addEventListener('visibilitychange', suVisibile);
    const timer = setInterval(() => { if (navigator.onLine && pendentiOffline() > 0) sincronizzaCoda(); }, 60000);
    return () => {
      window.removeEventListener('online', suOnline);
      window.removeEventListener('offline', suOffline);
      window.removeEventListener('offline-coda', suCoda);
      window.removeEventListener('offline-sincronizzato', suSync);
      document.removeEventListener('visibilitychange', suVisibile);
      clearInterval(timer);
      clearTimeout(timerOffline.current);
      clearTimeout(timerOnline.current);
    };
  }, []);

  const mostraPillola = (mostraOffline && !online) || (online && mostraOnline && (pendenti > 0 || sincronizzato));
  if (!mostraOffline && !mostraPillola) return null;
  const testo = !online
    ? `Offline: dati già caricati${pendenti > 0 ? ` · ${pendenti} ${pendenti === 1 ? 'modifica in attesa' : 'modifiche in attesa'}` : ''}`
    : sincronizzato && pendenti === 0
      ? 'Di nuovo online: modifiche sincronizzate'
      : `Di nuovo online: sincronizzazione in corso (${pendenti})`;
  return (
    <>
      {mostraOffline && !online && (
        <div
          role="status"
          className="no-stampa"
          style={{
            // Pop-up in sovrimpressione fisso al centro appena sotto la barra
            // (alta 103px + safe-area): resta visibile scrollando, dopo
            // refresh e tornando indietro, finché la rete non torna.
            position: 'fixed', left: '50%', transform: 'translateX(-50%)',
            top: 'calc(113px + env(safe-area-inset-top))', zIndex: 500,
            background: 'linear-gradient(90deg, #3a0000 0%, #4d0000 22%, #4d0000 78%, #3a0000 100%)',
            color: '#fff', fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap',
            border: '1px solid #1a0000', borderRadius: 999, padding: '8px 22px',
            boxShadow: '0 4px 14px rgba(0,0,0,.35)', pointerEvents: 'none',
          }}
        >
          ⚠️ Offline
        </div>
      )}
      {mostraPillola && (
        <div
          role="status"
          className="no-stampa"
          style={{
            position: 'fixed', left: '50%', transform: 'translateX(-50%)',
            bottom: 'calc(12px + env(safe-area-inset-bottom))', zIndex: 400,
            background: '#e6e6e6', color: '#4d0000', border: '1px solid #b4b4b4',
            borderRadius: 999, padding: '7px 16px', fontSize: 13, fontWeight: 700,
            boxShadow: '0 4px 14px rgba(0,0,0,.25)', maxWidth: '92vw', textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {testo}
        </div>
      )}
    </>
  );
}
