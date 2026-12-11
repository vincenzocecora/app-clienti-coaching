'use client';

import { useEffect, useRef } from 'react';
import { supabase } from '../lib/supabase';

// Mantiene viva la sessione mentre l'app è aperta o viene riaperta.
// - Quando l'app torna visibile, torna online o riprende il focus, rinnova
//   il token se c'è una sessione, così non scade mai durante l'uso.
// - Un timer rinnova la sessione ogni 30 minuti mentre l'app resta aperta.
// Non fa mai logout automatico e non reindirizza mai: il reindirizzo al
// login resta solo nelle pagine esistenti.
export default function AuthKeeper() {
  const inCorso = useRef(false);

  // Segnala la presenza: aggiorna ultimo_accesso del proprio profilo, così
  // il coach vede il pallino verde accanto al nome. Ogni 2 minuti mentre
  // l'app è aperta, più quando torna visibile, torna online o riprende il
  // focus. La funzione SQL aggiorna solo la riga dell'utente corrente;
  // se fallisce (es. rete assente) il pallino resta semplicemente spento.
  const segnaPresenza = async () => {
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session) await supabase.rpc('segna_presenza');
    } catch {
      // Presenza non segnalata: nessun effetto sull'app.
    }
  };

  useEffect(() => {
    const rinnovaSeServe = async () => {
      if (inCorso.current) return;
      inCorso.current = true;
      try {
        const { data } = await supabase.auth.getSession();
        if (data?.session) await supabase.auth.refreshSession();
      } catch {
        // Rinnovo fallito (es. rete assente): la sessione resta quella
        // salvata e il prossimo evento riproverà. Nessun logout.
      } finally {
        inCorso.current = false;
      }
    };

    const suVisibile = () => {
      if (document.visibilityState === 'visible') { rinnovaSeServe(); segnaPresenza(); }
    };
    const suFocus = () => { rinnovaSeServe(); segnaPresenza(); };
    const suOnline = () => { rinnovaSeServe(); segnaPresenza(); };

    // Iscrizione agli eventi di autenticazione: tiene attivo il meccanismo
    // di refresh del client e permette di reagire ai cambi di sessione.
    const { data: listener } = supabase.auth.onAuthStateChange(() => {});

    document.addEventListener('visibilitychange', suVisibile);
    window.addEventListener('online', suOnline);
    window.addEventListener('focus', suFocus);
    const timer = setInterval(rinnovaSeServe, 30 * 60 * 1000);
    segnaPresenza();
    const timerPresenza = setInterval(segnaPresenza, 2 * 60 * 1000);

    return () => {
      document.removeEventListener('visibilitychange', suVisibile);
      window.removeEventListener('online', suOnline);
      window.removeEventListener('focus', suFocus);
      clearInterval(timer);
      clearInterval(timerPresenza);
      listener?.subscription?.unsubscribe();
    };
  }, []);

  return null;
}
