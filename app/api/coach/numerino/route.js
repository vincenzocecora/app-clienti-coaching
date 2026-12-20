import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { conteggioNumerinoCoach } from '../../../../lib/numerino-coach';

// Numerino coach, percorso separato: il pannello sincronizza
// "feedback macro visti" e riceve il conteggio server.
export const dynamic = 'force-dynamic';

export async function POST(req) {
  const { user, admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['coach'], stati: ['approved'],
  });
  if (errore) return errore;
  if (!admin) return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  let body = {};
  try { body = await req.json(); } catch { body = {}; }
  if (body?.feedbackVisti === true) {
    const adesso = new Date().toISOString();
    const { error } = await admin.from('numerino_coach_stato').upsert({
      coach_id: user.id, feedback_visti_at: adesso, updated_at: adesso,
    }, { onConflict: 'coach_id' });
    if (error) {
      console.error('Numerino coach, sincronizzazione feedback:', error.code || '');
      return NextResponse.json({ errore: 'Sincronizzazione non riuscita.' }, { status: 503 });
    }
  }
  const numerino = await conteggioNumerinoCoach(admin, user.id);
  return NextResponse.json({ ok: true, numerino });
}
