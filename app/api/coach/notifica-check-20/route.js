import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushAccount } from '../../../../lib/push-server';
import { eseguiNotificaCoachCheck20 } from '../../../../lib/notifica-coach-check-20';

// POST /api/coach/notifica-check-20
// Ripiego della notifica coach 20 minuti prima del check: il
// pannello coach aperto chiama questa rotta all'apertura e ogni
// 60 secondi, così la stessa corsa separata parte anche se il
// cron Vercel ogni minuto non scatta o ritarda. Solo coach
// approvato autenticato; anti-duplicati nel log dedicato, quindi
// cron e pannello insieme non duplicano mai il banner. Nessun
// messaggio in chat, nessun avviso dentro l'app: solo push.
// Modulo separato: eliminare rotta, chiamata in app/coach/page.js,
// cron, lib, test e docs ferma tutto senza toccare campanella,
// chat, promemoria check cliente e promemoria peso.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(req) {
  const { admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['coach'],
    stati: ['approved'],
  });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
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
    console.log('Notifica coach check 20 (pannello):', JSON.stringify({
      candidati: esito.candidati,
      candidatiRpc: esito.candidatiRpc ?? null,
      candidatiManualiDiretti: esito.candidatiManualiDiretti ?? null,
      candidatiGrezzi: esito.candidatiGrezzi ?? null,
      conteggi,
      motivi,
    }));
    return NextResponse.json({
      ok: esito.ok,
      candidati: esito.candidati,
      candidatiRpc: esito.candidatiRpc ?? null,
      candidatiManualiDiretti: esito.candidatiManualiDiretti ?? null,
      candidatiGrezzi: esito.candidatiGrezzi ?? null,
      conteggi,
      motivi,
      ...(esito.errore ? { errore: esito.errore } : {}),
    }, { status: esito.ok ? 200 : 503 });
  } catch (e) {
    console.error('Notifica coach check 20 (pannello) fallita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica coach check 20 non riuscita.' }, { status: 503 });
  }
}
