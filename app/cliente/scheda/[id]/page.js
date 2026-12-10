'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '../../../../lib/supabase';
import { sessioneCorrente } from '../../../../lib/auth';
import SchedaView from '../../../../components/SchedaView';

export default function SchedaCliente() {
  const params = useParams();
  const router = useRouter();
  const [dati, setDati] = useState(null);
  const [errore, setErrore] = useState('');

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!user || !profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
        router.replace('/login');
        return;
      }
      // RLS garantisce che un cliente legga solo le proprie schede: la query
      // è filtrata anche per cliente_id, così un ID indovinato non mostra nulla.
      const { data } = await supabase
        .from('schede')
        .select('*')
        .eq('id', params.id)
        .eq('cliente_id', user.id)
        .maybeSingle();
      if (!data) { setErrore('Scheda non trovata.'); return; }
      setDati(data.dati);
    });
  }, [params.id, router]);

  if (errore) return <div className="errore">{errore}</div>;
  if (!dati) return <p>Caricamento…</p>;

  return (
    <div>
      <div className="no-stampa" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button className="btn secondario" onClick={() => router.push('/cliente')}>← Torna alle mie schede</button>
        <button className="btn" onClick={() => window.print()}>Scarica / stampa PDF</button>
      </div>
      <p className="messaggio no-stampa">
        Per salvare il PDF: dal PC usa Stampa → Salva come PDF. Su iPhone usa Condividi e scegli “Salva su File” o WhatsApp.
        Se chiudi la condivisione senza scegliere nulla, il pulsante per stampare resta qui in pagina.
      </p>
      <SchedaView dati={dati} />
    </div>
  );
}
