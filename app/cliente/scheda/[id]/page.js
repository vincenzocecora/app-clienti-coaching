'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import { pulisciScheda, formattaData } from '../../../../lib/scheda';
import SchedaView from '../../../../components/SchedaView';

export default function SchedaCliente() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [userId, setUserId] = useState(null);
  const [errore, setErrore] = useState('');
  const [salvataggio, setSalvataggio] = useState('');
  const [modificato, setModificato] = useState(false);
  // Sezione aperta: null = menu della scheda, altrimenti 'dati' | 'macro' | 'allenamento'.
  const [sezione, setSezione] = useState(null);
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi (stesso
  // meccanismo della pagina coach).
  const datiRef = useRef(null);
  useEffect(() => { datiRef.current = dati; }, [dati]);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!user || !profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
        router.replace('/login');
        return;
      }
      setUserId(user.id);
      // RLS garantisce che un cliente legga solo le proprie schede: la query
      // è filtrata anche per cliente_id, così un ID indovinato non mostra nulla.
      const { data } = await supabase
        .from('schede')
        .select('*')
        .eq('id', params.id)
        .eq('cliente_id', user.id)
        .maybeSingle();
      if (!data) { setErrore('Scheda non trovata.'); return; }
      // Una scheda nel Cestino non è visibile al cliente, nemmeno
      // aprendo il link diretto.
      if (data.dati?.cestinata) { setErrore('Scheda non trovata.'); return; }
      setDati(data.dati);
    });
  }, [params.id, router]);

  const salva = async () => {
    const snapshot = datiRef.current;
    if (!snapshot || !userId) return;
    setSalvataggio('Salvataggio…');
    const pulita = pulisciScheda(snapshot);
    const { error } = await supabase
      .from('schede')
      .update({ dati: pulita, updated_at: new Date().toISOString() })
      .eq('id', params.id)
      .eq('cliente_id', userId);
    if (error) { setSalvataggio(`Errore nel salvataggio: ${error.message}`); }
    else {
      setSalvataggio('Kg e rep chiuse salvati.');
      // Non fare setDati(pulita): lo stato locale resta com'è.
      // Se i dati sono cambiati durante il salvataggio, resta
      // modificato così parte un altro autosave con i dati nuovi.
      if (datiRef.current === snapshot) setModificato(false);
      else setModificato(true);
    }
  };

  // Salvataggio automatico 2 secondi dopo l'ultima modifica.
  // Dipende da dati e modificato: ogni battitura azzera e riavvia il timer.
  useEffect(() => {
    if (!modificato || !dati) return;
    const t = setTimeout(salva, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dati, modificato]);

  // Solo i Kg: aggiorna dati.programmi[pi].esercizi[ei].kg nello stato
  // locale; nient'altro della scheda è modificabile da qui.
  const aggiornaKg = (pi, ei, nuovoKg) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? { ...e, kg: nuovoKg } : e)) } : pr,
    );
    setDati({ ...base, programmi });
    setModificato(true);
  };

  // Come i Kg: aggiorna dati.programmi[pi].esercizi[ei].repChiuse
  // nello stato locale, con lo stesso autosave a 2 secondi.
  const aggiornaRepChiuse = (pi, ei, nuoveRep) => {
    const base = datiRef.current || dati;
    if (!base) return;
    const programmi = (base.programmi || []).map((pr, k) =>
      k === pi ? { ...pr, esercizi: (pr.esercizi || []).map((e, j) => (j === ei ? { ...e, repChiuse: nuoveRep } : e)) } : pr,
    );
    setDati({ ...base, programmi });
    setModificato(true);
  };

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  // Vista di una sezione: pagina nuova a tutto schermo, stessa grafica.
  if (sezione) {
    const numeri = { dati: [1], macro: [2, 3], allenamento: [4, 5, 6, 7] };
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 100, overflowY: 'auto', background: '#fff' }}>
        <div className="no-stampa" style={{ background: '#4d0000', padding: '10px 12px' }}>
          <button type="button" onClick={() => setSezione(null)} style={{ background: 'none', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', padding: 0 }}>‹ Indietro</button>
        </div>
        <div style={{ maxWidth: 960, margin: '0 auto', padding: '12px 12px 24px' }}>
          {sezione === 'allenamento' && (
            <>
              <div className="no-stampa" style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                <button className="btn" onClick={salva}>Salva kg e rep chiuse</button>
                <span className="etichetta">{salvataggio}</span>
              </div>
              <p className="messaggio no-stampa" style={{ background: '#f0f0f0', borderColor: '#ccc' }}>
                Segna i carichi e le ripetizioni chiuse nelle sezioni apposite, situate nelle due colonne a destra degli esercizi (Kg; Rep chiuse). Una volta segnati si salvano da soli.
              </p>
            </>
          )}
          <SchedaView dati={dati} onKgChange={sezione === 'allenamento' ? aggiornaKg : undefined} onRepChiuseChange={sezione === 'allenamento' ? aggiornaRepChiuse : undefined} sezioni={numeri[sezione]} />
        </div>
      </div>
    );
  }

  // Menu della scheda: tre bottoni affiancati + prossimo check sotto.
  return (
    <div>
      <div className="no-stampa">
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <button className="btn secondario" onClick={() => router.push('/cliente')}>← Torna alle mie schede</button>
          <button className="btn secondario" onClick={() => window.print()}>Scarica / stampa PDF</button>
        </div>
        <div style={{ fontSize: 17, fontWeight: 800, color: '#4d0000', marginBottom: 12 }}>Programma {formattaData(dati.dataScheda)}</div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" onClick={() => setSezione('dati')} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 8, padding: '14px 6px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Dati</button>
          <button type="button" onClick={() => setSezione('macro')} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 8, padding: '14px 6px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Macro &amp; Integrazione</button>
          <button type="button" onClick={() => setSezione('allenamento')} style={{ flex: 1, background: '#4d0000', color: '#fff', border: 'none', borderRadius: 8, padding: '14px 6px', fontWeight: 700, fontSize: 13, cursor: 'pointer' }}>Allenamento</button>
        </div>
        <div style={{ marginTop: 16 }}>
          <SchedaView dati={dati} sezioni={[8]} />
        </div>
      </div>
      {/* Stampa PDF: la scheda intera, visibile solo in stampa. */}
      <div className="solo-stampa">
        <SchedaView dati={dati} onKgChange={aggiornaKg} onRepChiuseChange={aggiornaRepChiuse} />
      </div>
    </div>
  );
}
