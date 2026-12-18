'use client';

import { useEffect, useRef, useState } from 'react';
import { pendentiOffline, sincronizzaCoda } from '../lib/offline';

// Registra il service worker, mostra solo l'avviso ⚠️ Offline e sincronizza
// la coda delle modifiche appena la rete torna. Nessun avviso "Di nuovo
// online": al ritorno della rete la sincronizzazione avviene in silenzio.
export default function Offline() {
  const [online, setOnline] = useState(true);
  const [mostraOffline, setMostraOffline] = useState(false);
  const offlineDa = useRef(null);
  const timerOffline = useRef(null);

  useEffect(() => {
    let registrazioneSW = null;
    let ultimoAggiornamentoSW = 0;
    const aggiornaSW = () => {
      if (!registrazioneSW || Date.now() - ultimoAggiornamentoSW < 5 * 60 * 1000) return;
      ultimoAggiornamentoSW = Date.now();
      registrazioneSW.update().catch(() => { /* resta il worker attuale */ });
    };
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      // updateViaCache 'none' + update() esplicito a ingresso, ritorno
      // visibile e focus (con tetto 5 minuti): una copia Home non deve
      // restare con un service worker vecchio (senza handler push
      // aggiornato) mentre la campanella risulta attiva.
      navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
        .then((registrazione) => { registrazioneSW = registrazione; aggiornaSW(); })
        .catch(() => { /* offline non disponibile su questo browser */ });
    }
    setOnline(navigator.onLine);
    if (navigator.onLine) sincronizzaCoda();

    // Il pop-up ⚠️ Offline compare fisso al centro appena sotto la barra
    // solo se la rete manca da più di 30 secondi (dall'apertura, se già
    // offline, o da quando la rete cade) e sparisce appena si torna online.
    // L'inizio del periodo offline resta nella sessione: refresh, Indietro
    // (anche da cache del browser) e passaggio pannello coach/editor non
    // fanno ripartire i 30 secondi. Il componente è nel layout radice,
    // quindi vale anche su /coach e /coach/scheda/[id], sopra le loro
    // barre sticky (z-index 500 contro 55 della barra e 60 dell'header).
    const CHIAVE_OFFLINE_DA = 'offline-da';
    const leggiOfflineDa = () => {
      try {
        const valore = Number(sessionStorage.getItem(CHIAVE_OFFLINE_DA));
        return Number.isFinite(valore) && valore > 0 ? valore : null;
      } catch { return null; }
    };
    const salvaOfflineDa = (valore) => {
      try {
        if (valore == null) sessionStorage.removeItem(CHIAVE_OFFLINE_DA);
        else sessionStorage.setItem(CHIAVE_OFFLINE_DA, String(valore));
      } catch { /* sessionStorage non disponibile: resta il riferimento in memoria */ }
    };
    const programmaBadge = () => {
      if (offlineDa.current == null) offlineDa.current = leggiOfflineDa() ?? Date.now();
      salvaOfflineDa(offlineDa.current);
      const resta = 30000 - (Date.now() - offlineDa.current);
      if (resta <= 0) { setMostraOffline(true); return; }
      clearTimeout(timerOffline.current);
      timerOffline.current = setTimeout(() => { if (!navigator.onLine) setMostraOffline(true); }, resta);
    };
    if (!navigator.onLine) programmaBadge();
    else salvaOfflineDa(null);

    const suOnline = () => {
      setOnline(true);
      offlineDa.current = null;
      salvaOfflineDa(null);
      clearTimeout(timerOffline.current);
      setMostraOffline(false);
      sincronizzaCoda();
    };
    const suOffline = () => { setOnline(false); programmaBadge(); };
    const ricontrolla = () => {
      if (navigator.onLine) suOnline();
      else { setOnline(false); programmaBadge(); }
    };
    const suVisibile = () => {
      if (document.visibilityState !== 'visible') return;
      aggiornaSW();
      ricontrolla();
    };
    const suFocus = () => aggiornaSW();
    window.addEventListener('focus', suFocus);
    window.addEventListener('online', suOnline);
    window.addEventListener('offline', suOffline);
    window.addEventListener('pageshow', ricontrolla);
    document.addEventListener('visibilitychange', suVisibile);
    const timer = setInterval(() => { if (navigator.onLine && pendentiOffline() > 0) sincronizzaCoda(); }, 60000);
    return () => {
      window.removeEventListener('online', suOnline);
      window.removeEventListener('offline', suOffline);
      window.removeEventListener('pageshow', ricontrolla);
      window.removeEventListener('focus', suFocus);
      document.removeEventListener('visibilitychange', suVisibile);
      clearInterval(timer);
      clearTimeout(timerOffline.current);
    };
  }, []);

  if (!mostraOffline || online) return null;
  return (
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
  );
}
