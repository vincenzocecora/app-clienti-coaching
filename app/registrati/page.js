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
    const emailPulita = email.trim().toLowerCase();

    // Se l'account esiste già e le credenziali sono corrette, non è una
    // nuova registrazione: un cliente disattivato deve vedere "Accesso non
    // riuscito", non il messaggio di registrazione ricevuta/in attesa.
    const { data: accesso, error: erroreAccesso } = await supabase.auth.signInWithPassword({
      email: emailPulita,
      password,
    });
    if (!erroreAccesso && accesso.user) {
      const { data: profiloEsistente } = await supabase
        .from('profiles')
        .select('ruolo, stato')
        .eq('id', accesso.user.id)
        .maybeSingle();
      // Solo locale: la verifica non deve buttare fuori l'account da altri
      // dispositivi (per esempio il coach che prova la registrazione).
      try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* sessione già rimossa */ }
      if (profiloEsistente?.stato === 'pending') {
        setFatto(true);
      } else if (profiloEsistente?.stato === 'approved' || profiloEsistente?.ruolo === 'coach') {
        setErrore('Account già registrato: accedi con email e password.');
      } else {
        setErrore('Accesso non riuscito.');
      }
      setCaricamento(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({ email: emailPulita, password });
    if (error) {
      // Email già registrata (per esempio account disattivato con password
      // diversa da quella inserita): mai mostrare "registrazione ricevuta".
      if (/already registered|already exists|user.*exists|email.*exists/i.test(error.message)) {
        setErrore('Accesso non riuscito.');
      } else {
        setErrore(`Registrazione non riuscita: ${error.message}`);
      }
      setCaricamento(false);
      return;
    }
    const user = data.user;
    if (!user) {
      setErrore('Registrazione non completata. Se nelle impostazioni Supabase è attiva la conferma email, disattivala (in v1 non c’è verifica email) e riprova.');
      setCaricamento(false);
      return;
    }
    // Con la conferma email attiva Supabase può restituire un utente senza
    // identità per un'email già registrata: anche in questo caso non è una
    // nuova registrazione e non va mostrato il messaggio di attesa.
    if (Array.isArray(user.identities) && user.identities.length === 0) {
      setErrore('Accesso non riuscito.');
      setCaricamento(false);
      return;
    }
    const { error: perr } = await supabase.from('profiles').insert({
      id: user.id, email: emailPulita, nome: nome.trim(), ruolo: 'cliente', stato: 'pending',
    });
    if (perr) {
      if (/duplicate|already exists|unique/i.test(perr.message)) {
        setErrore('Accesso non riuscito.');
      } else {
        setErrore(`Account creato ma profilo non salvato: ${perr.message}. Contatta il coach.`);
      }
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
