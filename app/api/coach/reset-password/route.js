import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { uuidValido } from '../../../../lib/uuid';
import { traduciErrore } from '../../../../lib/errori';

// POST /api/coach/reset-password
// Reimposta la password di un cliente. Solo il coach può farlo.
// Sicurezza: la rotta verifica che chi chiama sia autenticato e abbia ruolo
// coach in public.profiles, poi usa la service-role key (solo server) per
// aggiornare la password in Supabase Auth.
// v1: niente recupero password via email — la password la reimposta il coach.
export async function POST(req) {
  const { user, admin, errore } = await utenteAutorizzato(req, { ruoli: ['coach'], stati: ['approved'] });
  if (errore) {
    if (errore.status === 403) {
      return NextResponse.json({ errore: 'Solo il coach può reimpostare le password.' }, { status: 403 });
    }
    return errore;
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ errore: 'Richiesta non valida.' }, { status: 400 });
  }
  const { userId, nuovaPassword } = body || {};
  if (!uuidValido(userId) || !nuovaPassword || String(nuovaPassword).length < 8 || String(nuovaPassword).length > 200) {
    return NextResponse.json({ errore: 'Servono userId e una nuova password di almeno 8 caratteri.' }, { status: 400 });
  }
  if (userId === user.id) {
    return NextResponse.json({ errore: 'Non puoi reimpostare la password del tuo account coach da qui.' }, { status: 403 });
  }
  // Solo clienti: prima la rotta reimpostava la password di QUALSIASI
  // account Auth (coach compreso) a chiunque avesse ruolo coach.
  const { data: target, error: errTarget } = await admin
    .from('profiles').select('ruolo').eq('id', userId).maybeSingle();
  if (errTarget) return NextResponse.json({ errore: 'Verifica cliente non riuscita. Riprova.' }, { status: 503 });
  if (!target || target.ruolo !== 'cliente') {
    return NextResponse.json({ errore: 'Cliente non trovato.' }, { status: 404 });
  }

  const { error } = await admin.auth.admin.updateUserById(userId, { password: String(nuovaPassword) });
  if (error) return NextResponse.json({ errore: traduciErrore(error, { esito: 'Password non reimpostata', ruolo: 'coach' }) }, { status: 500 });

  return NextResponse.json({ ok: true });
}
