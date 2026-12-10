'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import { sessioneCorrente, esci } from '../../lib/auth';
import { nuovaSchedaVuota, formattaData } from '../../lib/scheda';

export default function Coach() {
  const router = useRouter();
  const [caricamento, setCaricamento] = useState(true);
  const [clienti, setClienti] = useState([]);
  const [schede, setSchede] = useState([]);
  const [checks, setChecks] = useState([]);
  const [messaggio, setMessaggio] = useState('');
  const [sezioniAperte, setSezioniAperte] = useState({});
  const [ricerca, setRicerca] = useState('');
  const [nuovaPassword, setNuovaPassword] = useState({});
  const [confermaElimina, setConfermaElimina] = useState(null);
  const [confermaEliminaCliente, setConfermaEliminaCliente] = useState(null);
  const [disattivatiAperti, setDisattivatiAperti] = useState(false);

  const carica = async () => {
    const { profile } = await sessioneCorrente();
    if (!profile || profile.ruolo !== 'coach') {
      router.replace('/login');
      return;
    }
    const [c, s, k] = await Promise.all([
      supabase.from('profiles').select('*').order('created_at', { ascending: false }),
      supabase.from('schede').select('*').order('updated_at', { ascending: false }),
      supabase.from('checks').select('*').order('created_at', { ascending: false }),
    ]);
    setClienti(c.data || []);
    setSchede(s.data || []);
    setChecks(k.data || []);
    setCaricamento(false);
  };

  useEffect(() => { carica(); }, []);

  const impostaStato = async (id, stato) => {
    const { error } = await supabase.from('profiles').update({ stato }).eq('id', id);
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setMessaggio(`Cliente ${stato === 'approved' ? 'approvato' : 'disattivato'}.`); carica(); }
  };

  const reimpostaPassword = async (cliente) => {
    const pwd = nuovaPassword[cliente.id];
    if (!pwd || pwd.length < 8) {
      setMessaggio('La nuova password deve avere almeno 8 caratteri.');
      return;
    }
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setMessaggio('Sessione scaduta: accedi di nuovo.'); return; }
    const res = await fetch('/api/coach/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ userId: cliente.id, nuovaPassword: pwd }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) setMessaggio(`Errore: ${body.errore || 'impossibile reimpostare la password'}`);
    else {
      setMessaggio(`Password di ${cliente.nome || cliente.email} reimpostata. Comunicala al cliente in privato (non via email automatica).`);
      setNuovaPassword({ ...nuovaPassword, [cliente.id]: '' });
    }
  };

  const nuovaScheda = async (cliente) => {
    const dati = nuovaSchedaVuota();
    dati.clienteNome = cliente.nome || cliente.email;
    // Precompila dalla programmazione più recente del cliente: solo sesso,
    // data di nascita (l'età si calcola da sola), righe kcal/macro e programmi.
    // Tutto il resto della raccolta dati resta vuoto: niente peso, altezza,
    // circonferenze, pliche o BIA. La data scheda resta quella di oggi.
    const precedente = schede.find((s) => s.cliente_id === cliente.id);
    if (precedente?.dati) {
      const copia = (v) => JSON.parse(JSON.stringify(v));
      if (precedente.dati.sesso) dati.sesso = precedente.dati.sesso;
      if (precedente.dati.anagrafica?.dataNascita) dati.anagrafica.dataNascita = precedente.dati.anagrafica.dataNascita;
      if (precedente.dati.anagrafica?.altezza) dati.anagrafica.altezza = precedente.dati.anagrafica.altezza;
      if (Array.isArray(precedente.dati.kcal) && precedente.dati.kcal.length > 0) dati.kcal = copia(precedente.dati.kcal);
      if (Array.isArray(precedente.dati.programmi) && precedente.dati.programmi.length > 0) dati.programmi = copia(precedente.dati.programmi);
    }
    const { data, error } = await supabase.from('schede').insert({ cliente_id: cliente.id, dati }).select().single();
    if (error) setMessaggio(`Errore: ${error.message}`);
    else router.push(`/coach/scheda/${data.id}`);
  };

  const duplicaScheda = async (scheda) => {
    const dati = { ...scheda.dati, clienteNome: `${scheda.dati?.clienteNome || ''} (copia)` };
    const { data, error } = await supabase.from('schede').insert({ cliente_id: scheda.cliente_id, dati }).select().single();
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setMessaggio('Scheda duplicata.'); carica(); }
  };

  const eliminaScheda = async (id) => {
    const { error } = await supabase.from('schede').delete().eq('id', id);
    if (error) setMessaggio(`Errore: ${error.message}`);
    else { setMessaggio('Scheda eliminata.'); setConfermaElimina(null); carica(); }
  };

  const eliminaCliente = async (cliente) => {
    if (!cliente || cliente.ruolo === 'coach') return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) { setMessaggio('Sessione scaduta: accedi di nuovo.'); return; }
    const res = await fetch('/api/coach/elimina-cliente', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}` },
      body: JSON.stringify({ userId: cliente.id }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) setMessaggio(`Errore: ${body.errore || 'impossibile eliminare il cliente'}`);
    else { setMessaggio(`Cliente ${cliente.nome || cliente.email} eliminato.`); setConfermaEliminaCliente(null); carica(); }
  };

  const segnaLetto = async (id) => {
    await supabase.from('checks').update({ letto: true }).eq('id', id);
    carica();
  };

  if (caricamento) return <p>Caricamento…</p>;

  const clientiFiltrati = clienti
    .filter((c) => c.ruolo === 'cliente')
    .filter((c) => (c.nome || c.email || '').toLowerCase().includes(ricerca.toLowerCase()));
  const clientiAttivi = clientiFiltrati.filter((c) => c.stato !== 'disabled');
  const clientiDisattivati = clientiFiltrati.filter((c) => c.stato === 'disabled');
  const schedeSenzaCliente = schede.filter((s) => !s.cliente_id);

  const sezioneCliente = (cliente) => {
    const mieSchede = schede.filter((s) => s.cliente_id === cliente.id);
    const mieiCheck = checks.filter((k) => k.cliente_id === cliente.id);
    const aperta = sezioniAperte[cliente.id] === true;
    return (
      <div key={cliente.id} className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" onClick={() => setSezioniAperte({ ...sezioniAperte, [cliente.id]: !aperta })} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0 }}>
            {aperta ? '▾' : '▸'} {cliente.nome || cliente.email} ({mieSchede.length} schede)
          </button>
          <span className="etichetta">Stato: {cliente.stato === 'approved' ? 'Approvato' : cliente.stato === 'pending' ? 'In attesa' : cliente.stato}</span>
        </div>
        {aperta && (
          <div className="dettaglio-cliente" style={{ marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 6 }}>
              {cliente.stato !== 'approved' && <button className="btn" onClick={() => impostaStato(cliente.id, 'approved')}>Approva</button>}
              {cliente.stato === 'approved' && <button className="btn secondario" onClick={() => impostaStato(cliente.id, 'disabled')}>Disattiva</button>}
              {cliente.stato === 'disabled' && <button className="btn" onClick={() => impostaStato(cliente.id, 'approved')}>Riattiva</button>}
              <button className="btn secondario" onClick={() => nuovaScheda(cliente)}>+ Nuova scheda</button>
              {cliente.ruolo !== 'coach' && (confermaEliminaCliente === cliente.id ? (
                <span>
                  <button type="button" className="btn pericolo" onClick={() => eliminaCliente(cliente)}>Conferma elimina</button>{' '}
                  <button type="button" className="btn secondario" onClick={() => setConfermaEliminaCliente(null)}>Annulla</button>
                </span>
              ) : (
                <button type="button" className="btn pericolo" onClick={() => setConfermaEliminaCliente(cliente.id)}>Elimina cliente</button>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
              <input
                type="password"
                style={{ maxWidth: 260 }}
                placeholder="Nuova password cliente"
                value={nuovaPassword[cliente.id] || ''}
                onChange={(e) => setNuovaPassword({ ...nuovaPassword, [cliente.id]: e.target.value })}
              />
              <button className="btn secondario" onClick={() => reimpostaPassword(cliente)}>Reimposta password</button>
            </div>
            <h4>Schede</h4>
            {mieSchede.length === 0 && <p className="etichetta">Nessuna scheda.</p>}
            {mieSchede.map((s) => (
              <div key={s.id} style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                <span>{s.dati?.clienteNome || 'Scheda'} — {formattaData(s.dati?.dataScheda)}</span>
                <Link href={`/coach/scheda/${s.id}`}>Apri</Link>
                <button type="button" className="btn secondario" onClick={() => duplicaScheda(s)}>Duplica</button>
                {confermaElimina === s.id ? (
                  <span><button type="button" className="btn pericolo" onClick={() => eliminaScheda(s.id)}>Conferma elimina</button>{' '}
                  <button type="button" className="btn secondario" onClick={() => setConfermaElimina(null)}>Annulla</button></span>
                ) : (
                  <button type="button" className="btn pericolo" onClick={() => setConfermaElimina(s.id)}>Elimina</button>
                )}
              </div>
            ))}
            <h4>Check ricevuti</h4>
            {mieiCheck.length === 0 && <p className="etichetta">Nessun check.</p>}
            {mieiCheck.map((k) => (
              <div key={k.id} style={{ marginBottom: 4, background: k.letto ? 'transparent' : '#fff8e1', padding: 4, borderRadius: 6 }}>
                <strong>{new Date(k.created_at).toLocaleString('it-IT')}</strong> — Peso: {k.peso ? `${k.peso} kg` : '—'}{k.note ? ` — ${k.note}` : ''}
                {!k.letto && <button type="button" className="btn secondario" style={{ marginLeft: 5 }} onClick={() => segnaLetto(k.id)}>Segna letto</button>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="pannello-coach">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
        <h1>Pannello coach</h1>
        <button className="btn secondario" onClick={esci}>Esci</button>
      </div>
      {messaggio && <div className="ok">{messaggio}</div>}
      <div style={{ marginBottom: 10 }}>
        <label>Cerca cliente</label>
        <input value={ricerca} onChange={(e) => setRicerca(e.target.value)} placeholder="Nome cliente" />
      </div>
      <p className="etichetta">{clienti.filter((c) => c.ruolo === 'cliente' && c.stato === 'pending').length} clienti in attesa di approvazione.</p>
      {clientiAttivi.map(sezioneCliente)}
      {clientiDisattivati.length > 0 && (
        <div className="card">
          <button type="button" onClick={() => setDisattivatiAperti(!disattivatiAperti)} style={{ background: 'none', border: 'none', fontSize: 13, fontWeight: 700, textAlign: 'left', padding: 0 }}>
            {disattivatiAperti ? '▾' : '▸'} Clienti disattivati ({clientiDisattivati.length})
          </button>
          {disattivatiAperti && <div style={{ marginTop: 8 }}>{clientiDisattivati.map(sezioneCliente)}</div>}
        </div>
      )}
      {schedeSenzaCliente.length > 0 && (
        <div className="card">
          <h3>Senza nome</h3>
          {schedeSenzaCliente.map((s) => (
            <div key={s.id} style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <span>{s.dati?.clienteNome || 'Scheda'} — {formattaData(s.dati?.dataScheda)}</span>
              <Link href={`/coach/scheda/${s.id}`}>Apri</Link>
              <button type="button" className="btn secondario" onClick={() => duplicaScheda(s)}>Duplica</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
