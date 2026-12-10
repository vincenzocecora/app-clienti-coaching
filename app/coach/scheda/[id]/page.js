'use client';

import { useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import { nuovaSchedaVuota, pulisciScheda } from '../../../../lib/scheda';
import SchedaEditor from '../../../../components/SchedaEditor';
import SchedaView from '../../../../components/SchedaView';

export default function EditorScheda() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [salvataggio, setSalvataggio] = useState('');
  const [errore, setErrore] = useState('');
  const [modificato, setModificato] = useState(false);
  // Dati più recenti, sempre aggiornati: salva() deve leggere da qui,
  // mai da una closure di un timer creato con dati vecchi.
  const datiRef = useRef(null);
  useEffect(() => { datiRef.current = dati; }, [dati]);

  useEffect(() => {
    sessioneCorrente().then(async ({ profile }) => {
      if (!profile || profile.ruolo !== 'coach') { router.replace('/login'); return; }
      const { data } = await supabase.from('schede').select('*').eq('id', params.id).maybeSingle();
      if (!data) { setErrore('Scheda non trovata.'); return; }
      setDati(data.dati || nuovaSchedaVuota());
    });
  }, [params.id, router]);

  const salva = async () => {
    const snapshot = datiRef.current;
    if (!snapshot) return;
    setSalvataggio('Salvataggio…');
    const pulita = pulisciScheda(snapshot);
    const { error } = await supabase
      .from('schede')
      .update({ dati: pulita, updated_at: new Date().toISOString() })
      .eq('id', params.id);
    if (error) { setErrore(`Errore nel salvataggio: ${error.message}`); setSalvataggio(''); }
    else {
      setSalvataggio('Salvata.');
      // Non fare setDati(pulita): la pulizia toglie le righe vuote e
      // una riga appena aggiunta sparirebbe dall'editor. Lo stato
      // locale resta com'è; solo il dato salvato è pulito.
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

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  return (
    <div>
      <div className="no-stampa" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <button className="btn" onClick={salva}>Salva</button>
        <button className="btn secondario" onClick={() => router.push('/coach')}>← Torna al pannello</button>
        <button className="btn secondario" onClick={() => window.print()}>Esporta / stampa PDF</button>
        <span className="etichetta">{salvataggio}</span>
      </div>
      <p className="messaggio no-stampa">
        Esportazione PDF: dal PC usa Stampa → Salva come PDF. Nel PDF va l'anteprima come la vede il cliente, pulita e senza i riquadri di modifica.
        Su iPhone usa Condividi dal foglio di stampa e scegli “Salva su File” o WhatsApp.
        Limite onesto: il PDF è fedele alla schermata ma una copia identica al 100%, pixel per pixel, non è garantibile da una pagina web.
      </p>
      <div className="no-stampa">
        <SchedaEditor dati={dati} onChange={(nuovi) => { setDati(nuovi); setModificato(true); }} />
      </div>
      <div style={{ marginTop: 16 }}>
        <h3 className="no-stampa">Anteprima come la vede il cliente</h3>
        <SchedaView dati={dati} />
      </div>
    </div>
  );
}
