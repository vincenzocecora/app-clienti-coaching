import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { clientAdmin } from '../../../../lib/api-auth';
import { eseguiPuliziaFrammentiEliminati } from '../../../../lib/pulizia-frammenti-eliminati';

// GET /api/cron/pulizia-frammenti-eliminati
// Cron Vercel bimestrale (0 3 1 */2 *): elimina solo frammenti
// orfani di clienti/schede eliminati definitivamente. Mai Cestino
// recuperabile, mai clienti attivi. Logica e confini in
// lib/pulizia-frammenti-eliminati.js + RPC SQL dedicata.
// Modulo separato e cancellabile: togliere il cron da vercel.json
// ferma tutto senza toccare notifiche/chat/calendario.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const pulisci = (valore) => String(valore || '').trim().replace(/^['"]|['"]$/g, '');

function cronAutorizzato(req) {
  const segreto = pulisci(process.env.CRON_SECRET);
  if (!segreto) return false;
  const intestazione = req.headers.get('authorization') || '';
  const atteso = `Bearer ${segreto}`;
  const a = Buffer.from(intestazione);
  const b = Buffer.from(atteso);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req) {
  if (!pulisci(process.env.CRON_SECRET)) {
    console.error('Pulizia frammenti: CRON_SECRET mancante, nessuna azione.');
    return NextResponse.json({ errore: 'Cron non configurato.' }, { status: 503 });
  }
  if (!cronAutorizzato(req)) {
    return NextResponse.json({ errore: 'Non autorizzato.' }, { status: 401 });
  }

  const admin = clientAdmin();
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante.' }, { status: 503 });
  }

  try {
    const esito = await eseguiPuliziaFrammentiEliminati({ admin });
    // Solo conteggi nei log/risposta: niente nomi, email o id.
    console.log('Pulizia frammenti eliminati:', JSON.stringify(esito));
    return NextResponse.json(esito, { status: esito.ok ? 200 : 503 });
  } catch (e) {
    console.error('Pulizia frammenti fallita:', e?.code || e?.name || 'errore');
    return NextResponse.json({ errore: 'Pulizia frammenti non riuscita.' }, { status: 503 });
  }
}
