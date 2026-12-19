import { timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { configurazioneSupabase } from '../../../../lib/api-auth';
import { clientAdminNotificaCoachCheck20 } from '../../../../lib/notifica-coach-check-20-admin';
import { inviaPushCoachCheck20 } from '../../../../lib/notifica-coach-check-20-dispositivi';
import { eseguiNotificaCoachCheck20 } from '../../../../lib/notifica-coach-check-20';

// GET /api/cron/notifica-coach-check-20
// Cron Vercel ogni minuto: la finestra vera (da 20 minuti prima
// del check fino all'ora del check, Europe/Rome, retry solo se
// non consegnato) è in lib/notifica-coach-check-20.js. Modulo
// separato e cancellabile: togliere questo cron da vercel.json
// ferma tutto senza toccare campanella, chat, promemoria check
// cliente e promemoria peso.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
export const maxDuration = 60;

const INTESTAZIONI_SENZA_CACHE = {
  'Cache-Control': 'no-store, max-age=0',
};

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
    return NextResponse.json({ errore: 'Cron non configurato.' }, { status: 503, headers: INTESTAZIONI_SENZA_CACHE });
  }
  if (!cronAutorizzato(req)) {
    return NextResponse.json({ errore: 'Non autorizzato.' }, { status: 401, headers: INTESTAZIONI_SENZA_CACHE });
  }

  // Client dedicato senza Data Cache: ogni corsa rilegge davvero
  // appuntamenti, log e dispositivi da Supabase.
  const admin = clientAdminNotificaCoachCheck20(configurazioneSupabase());
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante.' }, { status: 503, headers: INTESTAZIONI_SENZA_CACHE });
  }

  try {
    const esito = await eseguiNotificaCoachCheck20({ admin, inviaPush: inviaPushCoachCheck20 });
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
    }, { status: esito.ok ? 200 : 503, headers: INTESTAZIONI_SENZA_CACHE });
  } catch (e) {
    console.error('Notifica coach check 20 fallita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica coach check 20 non riuscita.' }, { status: 503, headers: INTESTAZIONI_SENZA_CACHE });
  }
}
