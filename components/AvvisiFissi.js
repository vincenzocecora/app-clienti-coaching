'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { DURATA_AVVISO_MS, EVENTO_AVVISO, EVENTO_PASTIGLIA_OFFLINE, pastigliaOfflineVisibile } from '../lib/avvisi';
import { GRADIENTE_BORDEAUX } from '../lib/gradiente-bordeaux';

// Pila unica degli avvisi: fissa sotto la barra superiore, sopra il
// contenuto senza spostare il layout. Il più nuovo sta in alto, i
// più vecchi scorrono in basso; ognuno sparisce da solo dopo 5
// secondi dal proprio arrivo (timer indipendente, nessuna barra di
// countdown).
//
// Punto 2 (una sola regola, vecchia altezza fissa eliminata): la
// distanza si misura sulla barra vera della schermata, marcata
// data-barra-superiore="1" (pannello COACH, editor anche quando va
// a capo, barre Indietro Alimentazione/sezioni/peso, overlay
// Report/Database/Crea). Avviso sempre 8px sotto quella barra.
// Schermate senza barra fissa (HOME, MENÙ, login, INFO): 12px dal
// bordo superiore, dalla regola .pila-avvisi in globals.css.
// Punto 17: la pastiglia ⚠️ Offline sta in questa stessa pila, in
// prima posizione finché la rete manca (da 30 secondi): gli avvisi
// scorrono sotto di lei, mai sovrapposti. Stessa pastiglia
// approvata, nessuna posizione fissa sua.
const DISTANZA_SOTTO_BARRA_PX = 8;

function misuraTopSottoBarra() {
  if (typeof document === 'undefined') return null;
  let fondoBarra = null;
  document.querySelectorAll('[data-barra-superiore="1"]').forEach((barra) => {
    const r = barra.getBoundingClientRect();
    // Solo barre ancorate in alto e visibili: una barra sotto un
    // overlay aperto o fuori schermo non detta la posizione.
    // Con tastiera aperta la barra bloccata sta al bordo
    // visibile: il rect è già rispetto alla viewport visiva,
    // il top fixed va riportato in coordinate layout.
    const spostamento = window.visualViewport ? Math.max(0, Math.round(window.visualViewport.offsetTop)) : 0;
    if (r.height > 0 && r.top <= 80 && r.bottom > 0 && r.bottom <= 240) {
      fondoBarra = fondoBarra === null ? r.bottom + spostamento : Math.max(fondoBarra, r.bottom + spostamento);
    }
  });
  return fondoBarra === null ? null : Math.round(fondoBarra) + DISTANZA_SOTTO_BARRA_PX;
}

export default function AvvisiFissi() {
  const [avvisi, setAvvisi] = useState([]);
  const [pastigliaOffline, setPastigliaOffline] = useState(pastigliaOfflineVisibile);
  const [top, setTop] = useState(null);
  const prossimoId = useRef(1);
  const timer = useRef(new Map());

  const aggiornaTop = useCallback(() => {
    setTop(misuraTopSottoBarra());
  }, []);

  useEffect(() => {
    const suAvviso = (e) => {
      const { testo, tipo } = e.detail || {};
      if (!testo) return;
      aggiornaTop();
      const id = prossimoId.current++;
      setAvvisi((correnti) => [{ id, testo, tipo }, ...correnti]);
      timer.current.set(id, setTimeout(() => {
        timer.current.delete(id);
        setAvvisi((correnti) => correnti.filter((a) => a.id !== id));
      }, DURATA_AVVISO_MS));
    };
    const suPastiglia = (e) => { aggiornaTop(); setPastigliaOffline(Boolean(e.detail?.visibile)); };
    window.addEventListener(EVENTO_AVVISO, suAvviso);
    window.addEventListener(EVENTO_PASTIGLIA_OFFLINE, suPastiglia);
    window.addEventListener('resize', aggiornaTop);
    window.addEventListener('orientationchange', aggiornaTop);
    window.visualViewport?.addEventListener('resize', aggiornaTop);
    window.visualViewport?.addEventListener('scroll', aggiornaTop);
    const timerAttivi = timer.current;
    return () => {
      window.removeEventListener(EVENTO_AVVISO, suAvviso);
      window.removeEventListener(EVENTO_PASTIGLIA_OFFLINE, suPastiglia);
      window.removeEventListener('resize', aggiornaTop);
      window.removeEventListener('orientationchange', aggiornaTop);
      window.visualViewport?.removeEventListener('resize', aggiornaTop);
      window.visualViewport?.removeEventListener('scroll', aggiornaTop);
      timerAttivi.forEach((t) => clearTimeout(t));
      timerAttivi.clear();
    };
  }, [aggiornaTop]);

  // La barra può cambiare altezza (editor che va a capo, overlay
  // aperto) mentre un avviso è visibile: rimisura a ogni arrivo.
  useEffect(() => {
    if (avvisi.length || pastigliaOffline) aggiornaTop();
  }, [avvisi.length, pastigliaOffline, aggiornaTop]);

  if (!avvisi.length && !pastigliaOffline) return null;
  return (
    <div
      className="pila-avvisi no-stampa"
      aria-live="polite"
      style={top === null ? undefined : { top }}
    >
      {pastigliaOffline && (
        <div
          role="status"
          style={{
            alignSelf: 'center', background: GRADIENTE_BORDEAUX,
            color: '#fff', fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap',
            border: '1px solid #330000', borderRadius: 999, padding: '8px 22px',
            boxShadow: '0 4px 14px rgba(0,0,0,.35)',
          }}
        >
          ⚠️ Offline
        </div>
      )}
      {avvisi.map((a) => (
        <div
          key={a.id}
          role={a.tipo === 'errore' ? 'alert' : 'status'}
          className={`messaggio avviso-fisso ${a.tipo === 'errore' ? 'messaggio-errore' : a.tipo === 'ok' ? 'messaggio-ok' : 'messaggio-info'}`}
        >
          {a.testo}
        </div>
      ))}
    </div>
  );
}
