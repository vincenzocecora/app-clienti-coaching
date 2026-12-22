import { NextResponse } from 'next/server';
import { clientAdmin, cronAutorizzato, segretoCronConfigurato } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import { eseguiNotificaTimerAllenamento } from '../../../../lib/notifica-timer-allenamento';

// GET /api/cron/notifica-timer-allenamento
// Cron Vercel ogni minuto, percorso separato push fine recupero
// (punto 21): prenota i timer in scadenza entro 65s e aspetta fino
// alla scadenza esatta prima di inviare (lib/notifica-timer-
// allenamento.js). Modulo cancellabile: togliere questo cron da
// vercel.json ferma solo la push timer, senza toccare campanella,
// chat, promemoria check/peso e notifica coach check 20.
export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';
export const revalidate = 0;
// Attesa massima ~65s + invii: tetto largo ma finito.
export const maxDuration = 120;

const INTESTAZIONI_SENZA_CACHE = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET(req) {
  if (!segretoCronConfigurato()) {
    console.error('Notifica timer: CRON_SECRET mancante, nessuna azione.');
    return NextResponse.json(
      { errore: 'Cron non configurato.' },
      { status: 503, headers: INTESTAZIONI_SENZA_CACHE },
    );
  }
  if (!cronAutorizzato(req)) {
    return NextResponse.json(
      { errore: 'Non autorizzato.' },
      { status: 401, headers: INTESTAZIONI_SENZA_CACHE },
    );
  }
  const admin = clientAdmin();
  if (!admin) {
    return NextResponse.json(
      { errore: 'Configurazione Supabase mancante.' },
      { status: 503, headers: INTESTAZIONI_SENZA_CACHE },
    );
  }
  try {
    const esito = await eseguiNotificaTimerAllenamento({
      admin, inviaPush: inviaPushCliente,
    });
    const conteggi = {};
    const motivi = {};
    for (const r of esito.risultati) {
      conteggi[r.esito] = (conteggi[r.esito] || 0) + 1;
      if (r.push?.motivo) motivi[r.push.motivo] = (motivi[r.push.motivo] || 0) + 1;
    }
    // Solo conteggi nei log/risposta: niente account o endpoint.
    console.log('Notifica timer:', JSON.stringify({
      candidate: esito.candidate,
      prenotate: esito.prenotate,
      conteggi,
      motivi,
    }));
    return NextResponse.json({
      ok: true,
      candidate: esito.candidate,
      prenotate: esito.prenotate,
      conteggi,
      motivi,
    }, { headers: INTESTAZIONI_SENZA_CACHE });
  } catch (e) {
    console.error('Notifica timer fallita:', e?.name || 'errore', e?.message || '');
    return NextResponse.json(
      { errore: 'Notifica timer non riuscita.' },
      { status: 503, headers: INTESTAZIONI_SENZA_CACHE },
    );
  }
}
