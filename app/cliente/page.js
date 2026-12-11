'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';

import { formattaData } from '../../lib/scheda';

const KG_MIN = 30;
const KG_MAX = 200;
const kgOpzioni = Array.from({ length: KG_MAX - KG_MIN + 1 }, (_, i) => KG_MIN + i);
const grammiOpzioni = Array.from({ length: 10 }, (_, i) => i);

function Spunta() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
  );
}

export default function Cliente() {
  const router = useRouter();
  const [caricamento, setCaricamento] = useState(true);
  const [schede, setSchede] = useState([]);
  const [checks, setChecks] = useState([]);
  const [pesoKg, setPesoKg] = useState('');
  const [pesoGr, setPesoGr] = useState('0');
  const [feedback, setFeedback] = useState('');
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

  const ricaricaChecks = async () => {
    const { data } = await supabase.from('checks').select('*').eq('cliente_id', userId).order('created_at', { ascending: false });
    setChecks(data || []);
  };

  const inviaPeso = async () => {
    if (!pesoKg) { setMessaggio('Seleziona il peso da inviare.'); return; }
    const peso = parseFloat(`${pesoKg}.${pesoGr}`);
    const { error } = await supabase.from('checks').insert({ cliente_id: userId, peso, note: null });
    if (error) setMessaggio(`Errore: ${error.message}`);
    else {
      setMessaggio('Peso inviato al coach.');
      setPesoKg('');
      setPesoGr('0');
      ricaricaChecks();
    }
  };

  const inviaFeedback = async () => {
    if (!feedback.trim()) { setMessaggio('Scrivi un feedback da inviare.'); return; }
    const { error } = await supabase.from('checks').insert({ cliente_id: userId, peso: null, note: feedback.trim() });
    if (error) setMessaggio(`Errore: ${error.message}`);
    else {
      setMessaggio('Feedback inviato al coach.');
      setFeedback('');
      ricaricaChecks();
    }
  };

  if (caricamento) return <p>Caricamento…</p>;

  const nomeGrezzo = schede[0]?.dati?.clienteNome || '';
  const nomeCliente = nomeGrezzo.includes('@') ? '' : nomeGrezzo.split(' ')[0];

  return (
    <div style={{ maxWidth: 400, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 800, color: '#4d0000' }}>Ciao{nomeCliente ? `, ${nomeCliente}` : '!'}</div>
          <div style={{ fontSize: 10, color: '#666', marginTop: 1 }}>Ecco le tue programmazioni</div>
        </div>
        <button className="btn secondario" onClick={esci} style={{ minHeight: 'auto', padding: '4px 8px', fontSize: 10 }}>Esci</button>
      </div>
      {messaggio && <div className="ok">{messaggio}</div>}
      {schede.length === 0 && <p>Nessuna scheda ancora: il coach la preparerà per te.</p>}
      {schede.map((s) => (
        <div key={s.id} className="card" style={{ borderLeft: '4px solid #4d0000', padding: 8 }}>
          <div style={{ fontSize: 12, fontWeight: 800 }}>{s.dati?.clienteNome || 'Programmazione'}</div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '3px 7px', marginTop: 2 }}>
            <span style={{ fontSize: 10, color: '#666' }}>{formattaData(s.dati?.dataScheda)}</span>
            {s.dati?.prossimoCheck?.data && <span style={{ background: '#f6e8e8', color: '#4d0000', fontSize: 9, fontWeight: 600, borderRadius: 5, padding: '2px 5px' }}>Prossimo check: {formattaData(s.dati.prossimoCheck.data)}{s.dati.prossimoCheck.ora ? ` ore ${s.dati.prossimoCheck.ora}` : ''}</span>}
          </div>
          <div style={{ marginTop: 7 }}><Link href={`/cliente/scheda/${s.id}`} style={{ display: 'inline-block', background: '#4d0000', color: '#fff', borderRadius: 5, padding: '4px 12px', fontWeight: 700, fontSize: 11, textDecoration: 'none' }}>Apri la scheda</Link></div>
        </div>
      ))}

      <div className="card" style={{ padding: 8 }}>
        <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Aggiornamento peso</h2>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
          <div style={{ width: 84 }}>
            <select value={pesoKg} onChange={(e) => setPesoKg(e.target.value)} style={{ width: '100%', padding: 5, fontSize: 12, minHeight: 30 }} aria-label="Chilogrammi">
              <option value="">—</option>
              {kgOpzioni.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
            <div style={{ fontSize: 8, color: '#666', marginTop: 2 }}>kg</div>
          </div>
          <div style={{ width: 84 }}>
            <select value={pesoGr} onChange={(e) => setPesoGr(e.target.value)} style={{ width: '100%', padding: 5, fontSize: 12, minHeight: 30 }} aria-label="Grammi">
              {grammiOpzioni.map((g) => <option key={g} value={g}>.{g}</option>)}
            </select>
            <div style={{ fontSize: 8, color: '#666', marginTop: 2 }}>grammi</div>
          </div>
          <button type="button" onClick={inviaPeso} aria-label="Invia solo il peso" style={{ width: 30, height: 30, minWidth: 30, minHeight: 30, background: '#4d0000', border: 'none', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}><Spunta /></button>
        </div>
      </div>

      <div className="card" style={{ padding: 8 }}>
        <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>Feedback programmazione</h2>
        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
          <textarea rows={2} value={feedback} onChange={(e) => setFeedback(e.target.value)} style={{ flex: 1, padding: 6, fontSize: 13, minHeight: 30 }} />
          <button type="button" onClick={inviaFeedback} aria-label="Invia solo il feedback" style={{ width: 30, height: 30, minWidth: 30, minHeight: 30, background: '#4d0000', border: 'none', borderRadius: 5, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0, cursor: 'pointer' }}><Spunta /></button>
        </div>
      </div>

      <div className="card" style={{ padding: 8 }}>
        <h2 style={{ fontSize: 12, margin: '0 0 4px' }}>I miei check inviati</h2>
        {checks.length === 0 && <p className="etichetta">Nessun check inviato.</p>}
        {checks.map((k) => (
          <div key={k.id} style={{ marginBottom: 3, fontSize: 10 }}>
            <strong>{new Date(k.created_at).toLocaleString('it-IT')}</strong> — {[k.peso ? `Peso: ${k.peso} kg` : null, k.note].filter(Boolean).join(' — ') || '—'}
          </div>
        ))}
      </div>
    </div>
  );
}
