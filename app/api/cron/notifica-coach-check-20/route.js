import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { clientAdmin } from '../../../../lib/api-auth';
import { inviaPushAccount } from '../../../../lib/push-server';
import { eseguiNotificaCoachCheck20 } from '../../../../lib/notifica-coach-check-20';

// GET /api/cron/notifica-coach-check-20
// Cron Vercel ogni minuto: la finestra vera (da 20 minuti prima
// del check fino all'ora del check, Europe/Rome, retry solo se
// non consegnato) è in lib/notifica-coach-check-20.js. Modulo
// separato e cancellabile: togliere questo cron da vercel.json
// ferma tutto senza toccare campanella, chat, promemoria check
// cliente e promemoria peso.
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
    console.error('Notifica coach check 20: CRON_SECRET mancante, nessuna azione.');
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
    const esito = await eseguiNotificaCoachCheck20({ admin, inviaPush: inviaPushAccount });
    const conteggi = {};
    const motivi = {};
    for (const r of esito.risultati) {
      conteggi[r.esito] = (conteggi[r.esito] || 0) + 1;
      for (const push of r.push || []) {
        if (push?.motivo) motivi[push.motivo] = (motivi[push.motivo] || 0) + 1;
      }
    }
    // Solo conteggi nei log/risposta: niente nomi, orari o endpoint.
    console.log('Notifica coach check 20:', JSON.stringify({
      dataInizio: esito.dataInizio,
      dataFine: esito.dataFine,
      candidati: esito.candidati,
      candidatiRpc: esito.candidatiRpc ?? null,
      candidatiManualiDiretti: esito.candidatiManualiDiretti ?? null,
      candidatiGrezzi: esito.candidatiGrezzi ?? null,
      conteggi,
      motivi,
    }));
    return NextResponse.json({
      ok: esito.ok,
      dataInizio: esito.dataInizio,
      dataFine: esito.dataFine,
      candidati: esito.candidati,
      candidatiRpc: esito.candidatiRpc ?? null,
      candidatiManualiDiretti: esito.candidatiManualiDiretti ?? null,
      candidatiGrezzi: esito.candidatiGrezzi ?? null,
      conteggi,
      motivi,
      ...(esito.errore ? { errore: esito.errore } : {}),
    }, { status: esito.ok ? 200 : 503 });
  } catch (e) {
    console.error('Notifica coach check 20 fallita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica coach check 20 non riuscita.' }, { status: 503 });
  }
}
