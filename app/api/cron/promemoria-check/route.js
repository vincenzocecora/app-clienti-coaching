import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { clientAdmin } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import { eseguiPromemoriaCheck } from '../../../../lib/promemoria-check';

// GET /api/cron/promemoria-check
// Cron Vercel orario: la finestra vera (giorno prima, 09:00-11:59
// Europe/Rome, retry banner alle 10 e alle 11) è in
// lib/promemoria-check.js. Modulo separato e cancellabile: togliere
// il cron da vercel.json ferma tutto senza toccare campanella/chat.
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
    console.error('Promemoria: CRON_SECRET mancante, nessuna azione.');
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
    const esito = await eseguiPromemoriaCheck({ admin, inviaPush: inviaPushCliente });
    const conteggi = {};
    for (const r of esito.risultati) conteggi[r.esito] = (conteggi[r.esito] || 0) + 1;
    // Solo conteggi nei log/risposta: niente nomi, testi o endpoint.
    console.log('Promemoria check:', JSON.stringify({
      attiva: esito.attiva,
      dataCheck: esito.dataCheck,
      candidati: esito.candidati,
      conteggi,
    }));
    return NextResponse.json({
      ok: esito.ok,
      attiva: esito.attiva,
      dataCheck: esito.dataCheck,
      candidati: esito.candidati,
      conteggi,
      ...(esito.errore ? { errore: esito.errore } : {}),
    }, { status: esito.ok ? 200 : 503 });
  } catch (e) {
    console.error('Promemoria check fallito:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Promemoria non riuscito.' }, { status: 503 });
  }
}
