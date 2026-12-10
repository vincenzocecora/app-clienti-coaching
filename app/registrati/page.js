'use client';

import { useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';

export default function Registrati() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errore, setErrore] = useState('');
  const [fatto, setFatto] = useState(false);
  const [caricamento, setCaricamento] = useState(false);

  const registra = async (e) => {
    e.preventDefault();
    setErrore('');
    if (password.length < 8) {
      setErrore('La password deve avere almeno 8 caratteri.');
      return;
    }
    setCaricamento(true);
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) {
      setErrore(`Registrazione non riuscita: ${error.message}`);
      setCaricamento(false);
      return;
    }
    const user = data.user;
    if (!user) {
      setErrore('Registrazione non completata. Se nelle impostazioni Supabase è attiva la conferma email, disattivala (in v1 non c’è verifica email) e riprova.');
      setCaricamento(false);
      return;
    }
    const { error: perr } = await supabase.from('profiles').insert({
      id: user.id, email, nome, ruolo: 'cliente', stato: 'pending',
    });
    if (perr) {
      setErrore(`Account creato ma profilo non salvato: ${perr.message}. Contatta il coach.`);
      setCaricamento(false);
      return;
    }
    setFatto(true);
    setCaricamento(false);
  };

  if (fatto) {
    return (
      <div className="card" style={{ maxWidth: 480, margin: '40px auto' }}>
        <h1>Registrazione ricevuta</h1>
        <p>Il tuo account è in attesa di approvazione da parte del coach. Appena ti approva potrai accedere con email e password.</p>
        <p><Link href="/login">Torna all’accesso</Link></p>
      </div>
    );
  }

  return (
    <div className="card" style={{ maxWidth: 480, margin: '40px auto' }}>
      <h1>Registrati</h1>
      <p>Registrandoti accetti l’informativa privacy (<Link href="/privacy">leggi qui</Link>). I dati di peso, misure e BIA sono dati sanitari: servono solo per la tua programmazione.</p>
      {errore && <div className="errore">{errore}</div>}
      <form onSubmit={registra}>
        <div style={{ marginBottom: 12 }}><label>Nome e cognome</label>
          <input required value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div style={{ marginBottom: 12 }}><label>Email</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div style={{ marginBottom: 12 }}><label>Password (minimo 8 caratteri)</label>
          <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn" disabled={caricamento}>{caricamento ? 'Registrazione…' : 'Registrati'}</button>
      </form>
      <p className="etichetta" style={{ marginTop: 16 }}>Hai già un account? <Link href="/login">Accedi</Link>.</p>
    </div>
  );
}
