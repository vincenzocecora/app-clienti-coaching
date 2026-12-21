'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '../../lib/supabase';
import { leggiEmailRicordata, ricordaEmail } from '../../lib/email-ricordata';
import { avvisaCoachNuovoCliente } from '../../lib/notifica-nuovo-cliente-client';

export default function Registrati() {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errore, setErrore] = useState('');
  const [fatto, setFatto] = useState(false);
  const [caricamento, setCaricamento] = useState(false);
  const [sesso, setSesso] = useState('');
  const [bounce, setBounce] = useState(false);

  useEffect(() => {
    const emailRicordata = leggiEmailRicordata();
    if (emailRicordata) setEmail((corrente) => corrente || emailRicordata);
  }, []);

  const registra = async (e) => {
    e.preventDefault();
    setErrore('');
    // Leggi anche dal form: alcuni gestori password compilano i campi
    // senza aggiornare subito lo stato React.
    const datiForm = new FormData(e.currentTarget);
    const nomeInserito = String(datiForm.get('name') || nome);
    const emailPulita = String(datiForm.get('username') || email).trim().toLowerCase();
    const passwordInserita = String(datiForm.get('password') || password);
    setNome(nomeInserito);
    setEmail(emailPulita);
    setPassword(passwordInserita);
    if (!sesso) { setErrore('Seleziona il sesso: M o F.'); return; }
    if (passwordInserita.length < 8) {
      setErrore('La password deve avere almeno 8 caratteri.');
      return;
    }
    setCaricamento(true);

    // Se l'account esiste già e le credenziali sono corrette, non è una
    // nuova registrazione: un cliente disattivato deve vedere "Accesso non
    // riuscito", non il messaggio di registrazione ricevuta/in attesa.
    const { data: accesso, error: erroreAccesso } = await supabase.auth.signInWithPassword({
      email: emailPulita,
      password: passwordInserita,
    });
    if (!erroreAccesso && accesso.user) {
      let { data: profiloEsistente } = await supabase
        .from('profiles')
        .select('ruolo, stato')
        .eq('id', accesso.user.id)
        .maybeSingle();
      if (!profiloEsistente) {
        // Recupero account orfano: Auth creato ma profilo non salvato
        // in un tentativo precedente. Ricrea il profilo pending.
        const { error: errProfilo } = await supabase.from('profiles').insert({
          id: accesso.user.id, email: emailPulita, nome: nomeInserito.trim(), ruolo: 'cliente', stato: 'pending', sesso,
        });
        if (!errProfilo) profiloEsistente = { ruolo: 'cliente', stato: 'pending' };
      }
      if (profiloEsistente?.stato === 'pending') {
        // Recupero notifica approvazione se la prima chiamata si era
        // persa: log server anti-duplicati, mai secondo banner.
        await avvisaCoachNuovoCliente(accesso.session?.access_token);
      }
      // Solo locale: la verifica non deve buttare fuori l'account da altri
      // dispositivi (per esempio il coach che prova la registrazione).
      try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* sessione già rimossa */ }
      if (profiloEsistente?.stato === 'pending') {
        ricordaEmail(emailPulita);
        setFatto(true);
      } else if (profiloEsistente?.stato === 'approved' || profiloEsistente?.ruolo === 'coach') {
        ricordaEmail(emailPulita);
        setErrore('Account già registrato: accedi con email e password.');
      } else {
        setErrore('Accesso non riuscito.');
      }
      setCaricamento(false);
      return;
    }

    const { data, error } = await supabase.auth.signUp({ email: emailPulita, password: passwordInserita });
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
      id: user.id, email: emailPulita, nome: nomeInserito.trim(), ruolo: 'cliente', stato: 'pending', sesso,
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
    // Modulo separato: avvisa il coach della richiesta di
    // approvazione. Non blocca mai la registrazione se la
    // notifica non parte (campanella coach spenta o rete).
    await avvisaCoachNuovoCliente(data.session?.access_token);
    ricordaEmail(emailPulita);
    // La navigazione dopo l'invio aiuta iCloud/Google a riconoscere la
    // registrazione riuscita e proporre il salvataggio della password.
    window.location.href = '/login?attesa=1';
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
      <form id="registrazione-form" name="registrazione" method="post" autoComplete="on" onSubmit={registra}>
        <div style={{ marginBottom: 12 }}><label htmlFor="name">Nome e cognome</label>
          <input id="name" name="name" type="text" autoComplete="name" required value={nome} onChange={(e) => setNome(e.target.value)} />
        </div>
        <div style={{ marginBottom: 12 }}><label htmlFor="email">Email</label>
          <input id="email" name="username" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div style={{ marginBottom: 12 }}><label htmlFor="password">Password (minimo 8 caratteri)</label>
          <input id="password" name="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <button type="submit" className={bounce ? 'btn tasto-bounce' : 'btn'} onClick={() => { setBounce(false); requestAnimationFrame(() => setBounce(true)); }} disabled={caricamento}>{caricamento ? 'Registrazione…' : 'Registrati'}</button>
          {['Uomo', 'Donna'].map((sx) => (
            <label key={sx} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
              <input type="radio" name="sesso" value={sx} required checked={sesso === sx} onChange={() => setSesso(sx)} style={{ width: 18, height: 18, minHeight: 0, accentColor: '#4d0000' }} /> {sx === 'Donna' ? 'F' : 'M'}
            </label>
          ))}
        </div>
      </form>
      <p className="etichetta" style={{ marginTop: 16 }}>Hai già un account? <Link href="/login">Accedi</Link>.</p>
      <p style={{ textAlign: 'center', marginTop: 18 }}><Link href="/login" style={{ color: '#4d0000', fontSize: 13, fontWeight: 800, textDecoration: 'underline' }}>Torna ad Home</Link></p>
    </div>
  );
}
