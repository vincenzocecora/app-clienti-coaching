'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { supabase } from '../../lib/supabase';
import Contatti from '../../components/Contatti';
import { leggiCache, riprendiSincronizzazioneCoda } from '../../lib/offline';
import { leggiEmailRicordata, ricordaEmail } from '../../lib/email-ricordata';
import { riprendiSessioneApi } from '../../lib/sessione-api';
import { mostraAvviso } from '../../lib/avvisi';
import { CaricamentoPagina, testoTastoInAzione } from '../../components/Caricamento';

// Come nelle grammature: clic/focus sulla password seleziona subito
// tutti i caratteri già presenti, così si scrive sopra quelli inseriti.
function selezionaPassword(e) {
  const campoPassword = e.currentTarget;
  requestAnimationFrame(() => {
    try {
      campoPassword.select();
      campoPassword.setSelectionRange(0, campoPassword.value.length);
    } catch { /* selezione non disponibile: il campo resta modificabile */ }
  });
}

function ModuloLogin() {
  const params = useSearchParams();
  const inAttesa = params.get('attesa') === '1';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const setErrore = (testo) => mostraAvviso(testo, 'errore');
  useEffect(() => { if (params.get('nonriuscito') === '1') mostraAvviso('Accesso non riuscito.', 'errore'); }, []);
  const [caricamento, setCaricamento] = useState(false);
  const [verificaSessione, setVerificaSessione] = useState(true);

  // Un account disattivato (o comunque non approvato e non in attesa) non
  // deve restare loggato né vedere il messaggio di registrazione ricevuta:
  // chiudiamo la sessione e mostriamo solo "Accesso non riuscito".
  const chiudiSessioneNonValida = async () => {
    try { await supabase.auth.signOut({ scope: 'local' }); } catch { /* rete assente */ }
  };

  // Precompila soltanto l'ultima email usata su questo dispositivo.
  // La password resta affidata esclusivamente a iCloud/Google.
  useEffect(() => {
    const emailRicordata = leggiEmailRicordata();
    if (emailRicordata) setEmail((corrente) => corrente || emailRicordata);
  }, []);

  // Se c'è già una sessione valida, non mostrare mai il modulo di login:
  // chi riapre l'app va diretto alla sua area.
  useEffect(() => {
    let attivo = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      const user = data?.session?.user;
      if (!user) {
        if (attivo) setVerificaSessione(false);
        return;
      }
      let profile = null;
      try { ({ data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle()); } catch { /* offline */ }
      if (!profile) profile = leggiCache(`profilo:${user.id}`);
      if (!attivo) return;
      if (!profile) {
        setVerificaSessione(false);
        return;
      }
      if (profile.ruolo === 'coach') window.location.replace('/coach');
      else if (profile.stato === 'approved') window.location.replace('/cliente');
      else if (profile.stato === 'pending') {
        if (!inAttesa) window.location.replace('/login?attesa=1');
        else setVerificaSessione(false);
      } else {
        await chiudiSessioneNonValida();
        if (!attivo) return;
        setErrore('Accesso non riuscito.');
        setVerificaSessione(false);
      }
    })();
    return () => { attivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (verificaSessione) return <CaricamentoPagina />;

  const accedi = async (e) => {
    e.preventDefault();
    setErrore('');
    setCaricamento(true);
    // Leggi anche dal form: alcuni gestori password compilano i campi
    // senza aggiornare subito lo stato React.
    const datiForm = new FormData(e.currentTarget);
    const emailInserita = String(datiForm.get('username') || email).trim().toLowerCase();
    const passwordInserita = String(datiForm.get('password') || password);
    setEmail(emailInserita);
    setPassword(passwordInserita);
    const { data, error } = await supabase.auth.signInWithPassword({ email: emailInserita, password: passwordInserita });
    if (error) {
      setErrore('Accesso non riuscito. Controlla email e password; se hai dimenticato la password, chiedi al coach di reimpostarla.');
      setCaricamento(false);
      return;
    }
    riprendiSessioneApi();
    riprendiSincronizzazioneCoda();
    const user = data.user;
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (!profile) {
      setErrore('Accesso non riuscito. Account senza profilo: contatta il coach.');
      setCaricamento(false);
      return;
    }
    if (profile.ruolo === 'coach' || profile.stato === 'approved' || profile.stato === 'pending') {
      ricordaEmail(emailInserita);
    }
    if (profile.ruolo === 'coach') window.location.replace('/coach');
    else if (profile.stato === 'approved') window.location.replace('/cliente');
    else if (profile.stato === 'pending') window.location.replace('/login?attesa=1');
    else {
      await chiudiSessioneNonValida();
      setErrore('Accesso non riuscito.');
      setCaricamento(false);
    }
  };

  return (
    <>
      <div style={{ textAlign: 'center' }}>
        <img src="/logo-black.png" alt="Natural Bodybuilding &amp; Fitness" className="login-logo" />
        <div className="testo-sfumato-login testo-sfumato-login-centrato" style={{ fontWeight: 800, letterSpacing: '2px', fontSize: 15, textAlign: 'center', marginTop: 2 }}>VINCENZO CECORA</div>
        <div className="login-titolo testo-sfumato-login testo-sfumato-login-centrato">NATURAL BODYBUILDING &amp; FITNESS</div>
        <div className="login-sottotitolo testo-sfumato-login testo-sfumato-login-centrato">APP COACHING</div>
        <div className="login-dettagli testo-sfumato-login testo-sfumato-login-centrato">Dott. Vincenzo Cecora</div>
      </div>
      <div className="login-card">
        <h1>Accedi</h1>
        {inAttesa && <div className="messaggio messaggio-info">Registrazione ricevuta. Il tuo account è in attesa di approvazione da parte del coach: appena ti approva potrai accedere.</div>}
        <form id="login-form" name="login" method="post" autoComplete="on" onSubmit={accedi}>
          <div style={{ marginBottom: 12 }}><label htmlFor="email">Email</label>
            <input id="email" name="username" type="email" autoComplete="username" inputMode="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div style={{ marginBottom: 12 }}><label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} onFocus={selezionaPassword} onClick={selezionaPassword} />
          </div>
          <button type="submit" data-bounce="1" className="btn" disabled={caricamento}>{testoTastoInAzione(caricamento, 'Accesso…', 'Accedi')}</button>
        </form>
        <Link href="/info" data-bounce="1" className="btn tasto-info-login" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '50%', margin: '12px auto 0', padding: '3px 0', fontSize: 13, lineHeight: 1.2, textDecoration: 'none', textAlign: 'center' }}>INFO</Link>
        <p className="testo-sfumato-login testo-sfumato-login-centrato" style={{ margin: '14px 0 0' }}>Se non hai un account, <Link href="/registrati">registrati qui</Link>.</p>
        <p className="etichetta testo-sfumato-login testo-sfumato-login-centrato" style={{ marginTop: 12 }}>Password dimenticata? In questa versione non c’è recupero via email: chiedi al coach di reimpostarla.</p>
      </div>
      <div style={{ marginTop: 18 }}><Contatti chiaro centro /></div>
    </>
  );
}

export default function Login() {
  return (
    <div className="pagina-login">
      <Suspense fallback={<CaricamentoPagina />}>
        <ModuloLogin />
      </Suspense>
    </div>
  );
}
