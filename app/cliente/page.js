'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';

import { formattaData } from '../../lib/scheda';

export default function Cliente() {
  const router = useRouter();
  const [caricamento, setCaricamento] = useState(true);
  const [schede, setSchede] = useState([]);
  const [checks, setChecks] = useState([]);
  const [peso, setPeso] = useState('');
  const [note, setNote] = useState('');
  const [messaggio, setMessaggio] = useState('');
  const [userId, setUserId] = useState(null);

  useEffect(() => {
    sessioneCorrente().then(async ({ user, profile }) => {
      if (!user || !profile || profile.ruolo !== 'cliente' || profile.stato !== 'approved') {
        router.replace('/login');
        return;
      }
      setUserId(user.id);
      const [s, k] = await Promise.all([
        supabase.from('schede').select('*').eq('cliente_id', user.id).order('updated_at', { ascending: false }),
        supabase.from('checks').select('*').eq('cliente_id', user.id).order('created_at', { ascending: false }),
      ]);
      setSchede((s.data || []).filter((x) => !x.dati?.cestinata));
      setChecks(k.data || []);
      setCaricamento(false);
    });
  }, [router]);

  const inviaCheck = async (e) => {
    e.preventDefault();
    if (!peso && !note) { setMessaggio('Inserisci almeno il peso o una nota.'); return; }
    const { error } = await supabase.from('checks').insert({ cliente_id: userId, peso: peso ? parseFloat(peso) : null, note });
    if (error) setMessaggio(`Errore: ${error.message}`);
    else {
      setMessaggio('Check inviato al coach.');
      setPeso('');
      setNote('');
      const { data } = await supabase.from('checks').select('*').eq('cliente_id', userId).order('created_at', { ascending: false });
      setChecks(data || []);
    }
  };

  if (caricamento) return <p>Caricamento…</p>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1>Le mie programmazioni</h1>
        <button className="btn secondario" onClick={esci}>Esci</button>
      </div>
      {messaggio && <div className="ok">{messaggio}</div>}
      {schede.length === 0 && <p>Nessuna scheda ancora: il coach la preparerà per te.</p>}
      {schede.map((s) => (
        <div key={s.id} className="card">
          <strong>{s.dati?.clienteNome || 'Programmazione'}</strong> — {formattaData(s.dati?.dataScheda)}
          {s.dati?.prossimoCheck?.data && <span> · Prossimo check: {formattaData(s.dati.prossimoCheck.data)}{s.dati.prossimoCheck.ora ? ` ore ${s.dati.prossimoCheck.ora}` : ''}</span>}
          <div style={{ marginTop: 8 }}><Link href={`/cliente/scheda/${s.id}`}>Apri la scheda</Link></div>
        </div>
      ))}

      <div className="card">
        <h2>Invia un check</h2>
        <p className="etichetta">Solo peso e note. In questa versione non si possono allegare foto.</p>
        <form onSubmit={inviaCheck}>
          <div style={{ marginBottom: 12 }}><label>Peso (kg)</label>
            <input inputMode="decimal" value={peso} onChange={(e) => setPeso(e.target.value)} placeholder="•" />
          </div>
          <div style={{ marginBottom: 12 }}><label>Note</label>
            <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          <button className="btn">Invia check</button>
        </form>
      </div>

      <div className="card">
        <h2>I miei check inviati</h2>
        {checks.length === 0 && <p className="etichetta">Nessun check inviato.</p>}
        {checks.map((k) => (
          <div key={k.id} style={{ marginBottom: 8 }}>
            <strong>{new Date(k.created_at).toLocaleString('it-IT')}</strong> — Peso: {k.peso ? `${k.peso} kg` : '—'}{k.note ? ` — ${k.note}` : ''}
          </div>
        ))}
      </div>
    </div>
  );
}
