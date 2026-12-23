'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { sessioneCorrente } from '../lib/auth';
import { supabaseConfigured } from '../lib/supabase';
import { CaricamentoPagina } from '../components/Caricamento';

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    if (!supabaseConfigured) return;
    sessioneCorrente().then(({ user, profile }) => {
      if (!user) router.replace('/login');
      else if (profile?.ruolo === 'coach') router.replace('/coach');
      else if (profile?.stato === 'approved') router.replace('/cliente');
      else if (profile?.stato === 'pending') router.replace('/login?attesa=1');
      else router.replace('/login?nonriuscito=1');
    });
  }, [router]);
  if (!supabaseConfigured) {
    return (
      <div className="card">
        <h1>Vincenzo Cecora app coaching</h1>
        <p>Configurazione mancante: imposta <code>NEXT_PUBLIC_SUPABASE_URL</code> e <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> in Vercel (vedi README).</p>
      </div>
    );
  }
  return <CaricamentoPagina />;
}
