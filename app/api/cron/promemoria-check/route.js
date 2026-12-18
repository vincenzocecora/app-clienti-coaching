import { NextResponse } from 'next/server';
import { clientAdmin, configurazioneSupabase } from '../../../../lib/api-auth';
import { inviaPushCliente } from '../../../../lib/push-server';
import { ordinaSchedePerDataProgrammazione } from '../../../../lib/scheda';
import {
  chiavePromemoria,
  dataIsoValida,
  finestraPromemoria,
  normalizzaOraCheck,
  promemoriaGiaInviato,
  testoPromemoria,
} from '../../../../lib/promemoria-check';

// GET /api/cron/promemoria-check — chiamato ogni ora da Vercel Cron
// (vercel.json). Agisce solo tra le 9:00 e le 11:59 Europe/Rome:
// per ogni cliente approvato il cui prossimo check (ultima
// programmazione, come in home) è domani, inserisce UNA volta il
// messaggio coach in chat (non letto) e invia il banner push ai
// dispositivi con campanella attiva. Anti-doppione: log
// promemoria_check con chiave unica + controllo appuntamento spostato.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function autorizzato(req) {
  const segreto = process.env.CRON_SECRET || '';
  if (!segreto) return false;
  const header = req.headers.get('authorization') || '';
  return header === `Bearer ${segreto}`;
}

export async function GET(req) {
  if (!autorizzato(req)) {
    return NextResponse.json({ errore: 'Non autorizzato.' }, { status: 401 });
  }
  const finestra = finestraPromemoria(new Date());
  if (!finestra.attiva) {
    return NextResponse.json({ ok: true, saltato: true, motivo: 'fuori finestra 9-12 Europe/Rome', ...finestra });
  }
  if (!configurazioneSupabase()) {
    return NextResponse.json({ errore: 'Configurazione Supabase mancante sul server.' }, { status: 500 });
  }
  const admin = clientAdmin();

  const [{ data: clienti, error: errClienti }, { data: schede, error: errSchede }, { data: logs, error: errLogs }] = await Promise.all([
    admin.from('profiles').select('id, nome, email, ruolo, stato').eq('ruolo', 'cliente').eq('stato', 'approved'),
    admin.from('schede').select('id, cliente_id, dati, created_at'),
    admin.from('promemoria_check').select('id, cliente_id, scheda_id, data_check, ora_check, chiave, messaggio_id, stato, created_at'),
  ]);
  if (errClienti || errSchede || errLogs) {
    return NextResponse.json({ errore: (errClienti || errSchede || errLogs).message }, { status: 500 });
  }

  // Recupero claim bloccati (run caduta tra claim e messaggio): oltre
  // 15 minuti senza messaggio il claim si libera e si riprova; se il
  // messaggio esiste già si riallinea il log senza rimandarlo.
  const logValidi = [];
  for (const log of logs || []) {
    const bloccato = log.stato === 'in_corso' && !log.messaggio_id
      && Date.now() - new Date(log.created_at).getTime() > 15 * 60 * 1000;
    if (!bloccato) { logValidi.push(log); continue; }
    const { data: esistente } = await admin
      .from('messaggi').select('id').eq('chiave_promemoria', log.chiave).maybeSingle();
    if (esistente) {
      await admin.from('promemoria_check')
        .update({ messaggio_id: esistente.id, stato: 'inviato', inviato_at: new Date().toISOString() })
        .eq('id', log.id);
      logValidi.push({ ...log, messaggio_id: esistente.id, stato: 'inviato' });
    } else {
      await admin.from('promemoria_check').delete().eq('id', log.id);
    }
  }

  const schedePerCliente = new Map();
  for (const scheda of schede || []) {
    if (scheda.dati?.cestinata) continue;
    const lista = schedePerCliente.get(scheda.cliente_id) || [];
    lista.push(scheda);
    schedePerCliente.set(scheda.cliente_id, lista);
  }

  const esiti = [];
  for (const cliente of clienti || []) {
    const ultima = ordinaSchedePerDataProgrammazione(schedePerCliente.get(cliente.id) || [])[0];
    const prossimo = ultima?.dati?.prossimoCheck;
    const dataCheck = dataIsoValida(prossimo?.data);
    if (!ultima || dataCheck !== finestra.domani) continue;
    const oraCheck = normalizzaOraCheck(prossimo?.ora);
    const chiave = chiavePromemoria({ clienteId: cliente.id, schedaId: ultima.id, dataCheck, oraCheck });

    if (promemoriaGiaInviato(logValidi, { clienteId: cliente.id, schedaId: ultima.id, dataCheck, oraCheck })) {
      esiti.push({ clienteId: cliente.id, esito: 'gia-inviato' });
      continue;
    }

    // Claim atomico: la chiave unica impedisce doppioni tra run paralleli.
    const { data: log, error: errClaim } = await admin
      .from('promemoria_check')
      .insert({
        cliente_id: cliente.id,
        scheda_id: ultima.id,
        data_check: dataCheck,
        ora_check: oraCheck || null,
        chiave,
        stato: 'in_corso',
      })
      .select('id')
      .single();
    if (errClaim) {
      esiti.push({ clienteId: cliente.id, esito: 'gia-inviato' });
      continue;
    }
    logValidi.push({ cliente_id: cliente.id, scheda_id: ultima.id, data_check: dataCheck, ora_check: oraCheck || null, chiave });

    const nome = cliente.nome || ultima.dati?.clienteNome || '';
    const testo = testoPromemoria({ nome, dataCheck, oraCheck });
    const { data: messaggio, error: errMsg } = await admin
      .from('messaggi')
      .insert({
        cliente_id: cliente.id,
        autore: 'coach',
        testo,
        letto: false,
        tipo: 'promemoria_check',
        chiave_promemoria: chiave,
      })
      .select('id')
      .single();
    if (errMsg) {
      // Libera il claim: il prossimo giro del cron riprova.
      await admin.from('promemoria_check').delete().eq('id', log.id);
      esiti.push({ clienteId: cliente.id, esito: 'errore-messaggio', errore: errMsg.message });
      continue;
    }

    const push = await inviaPushCliente(admin, cliente.id, {
      titolo: 'Promemoria check',
      corpo: testo,
      url: '/cliente',
      tag: chiave,
    });
    await admin.from('promemoria_check').update({
      messaggio_id: messaggio.id,
      stato: 'inviato',
      push_inviate: push.inviate,
      push_fallite: push.fallite,
      inviato_at: new Date().toISOString(),
    }).eq('id', log.id);
    esiti.push({ clienteId: cliente.id, esito: 'inviato', messaggioId: messaggio.id, push });
  }

  return NextResponse.json({ ok: true, ...finestra, esiti });
}
