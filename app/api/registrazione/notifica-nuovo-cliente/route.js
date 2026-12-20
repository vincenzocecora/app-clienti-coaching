import { NextResponse } from 'next/server';
import { utenteAutorizzato } from '../../../../lib/api-auth';
import { inviaPushAccount } from '../../../../lib/push-server';
import { conteggioNumerinoCoach } from '../../../../lib/numerino-coach';
import {
  chiaveNotificaNuovoCliente,
  contenutoNotificaNuovoCliente,
  classificaEsitiPushNuovoCliente,
} from '../../../../lib/notifica-nuovo-cliente';

// POST /api/registrazione/notifica-nuovo-cliente
// Percorso separato e rimovibile: avvisa gli account coach
// approvati quando un nuovo cliente ha creato il profilo pending
// e attende approvazione. Non scrive in chat e non tocca peso,
// feedback macro, promemoria check o campanella.
//
// Sicurezza: il browser manda solo il suo bearer token. Nome ed
// email arrivano dal profilo verificato sul server; un cliente
// approvato/disattivato o un coach non possono usare questa rotta.
// Anti-duplicati: log dedicato con cliente_id unico. Retry rete o
// doppio invio non duplicano il banner; campanella coach spenta è
// un esito definitivo, gli errori transitori rispondono 503.
export const dynamic = 'force-dynamic';

const COLONNE_LOG = 'id, chiave, cliente_id, tentativi, push_esito, push_inviata_at, completata_at, created_at, updated_at';
// Una consegna in corso dura secondi (push timeout 8s): prima di
// questo tetto un duplicato aspetta (409); dopo si recupera un
// claim rimasto appeso. Un tentativo già finito con esito
// transitorio può invece essere riprovato subito, con claim
// atomico, senza aspettare il tetto.
const CLAIM_IN_CORSO_MS = 90 * 1000;

async function registraEsito(admin, log, esiti, classificazione) {
  const adesso = new Date().toISOString();
  const definitivo = classificazione === 'consegnata' || classificazione === 'spenta';
  const { error } = await admin
    .from('notifiche_nuovo_cliente_log')
    .update({
      tentativi: Number(log.tentativi || 0) + 1,
      push_esito: esiti,
      push_inviata_at: classificazione === 'consegnata' ? adesso : null,
      completata_at: definitivo ? adesso : null,
      updated_at: adesso,
    })
    .eq('id', log.id);
  if (error) {
    // Se il banner è partito ma il log non si aggiorna, rispondere
    // ok evita che un retry lo duplichi.
    console.error('Notifica nuovo cliente, esito non registrato:', error.code || '');
  }
}

async function reclamaTentativo(admin, log) {
  const adesso = new Date().toISOString();

  // Tentativo precedente finito ma transitorio: push_esito è
  // presente e completata_at è vuota. L'update condizionato è il
  // claim atomico: solo una chiamata concorrente lo vince.
  const riprova = await admin
    .from('notifiche_nuovo_cliente_log')
    .update({ push_esito: null, updated_at: adesso })
    .eq('id', log.id)
    .is('completata_at', null)
    .not('push_esito', 'is', null)
    .select(COLONNE_LOG)
    .maybeSingle();
  if (riprova.error) return { errore: riprova.error };
  if (riprova.data) return { log: riprova.data };

  // Claim senza esito: in corso se recente, recuperabile se
  // rimasto appeso oltre il tetto.
  const soglia = new Date(Date.now() - CLAIM_IN_CORSO_MS).toISOString();
  const recupero = await admin
    .from('notifiche_nuovo_cliente_log')
    .update({ push_esito: null, updated_at: adesso })
    .eq('id', log.id)
    .is('completata_at', null)
    .is('push_esito', null)
    .lt('updated_at', soglia)
    .select(COLONNE_LOG)
    .maybeSingle();
  if (recupero.error) return { errore: recupero.error };
  if (recupero.data) return { log: recupero.data };

  return { inCorso: true };
}

async function gestisci(req) {
  const { user, profile, admin, errore } = await utenteAutorizzato(req, {
    ruoli: ['cliente'], stati: ['pending'],
  });
  if (errore) return errore;
  if (!admin) {
    return NextResponse.json({ errore: 'Configurazione server mancante.' }, { status: 503 });
  }

  const chiave = chiaveNotificaNuovoCliente(user.id);

  let log = null;
  const claim = await admin
    .from('notifiche_nuovo_cliente_log')
    .insert({ chiave, cliente_id: user.id })
    .select(COLONNE_LOG)
    .single();
  if (!claim.error) {
    log = claim.data;
  } else if (claim.error.code === '23505') {
    const esistente = await admin
      .from('notifiche_nuovo_cliente_log')
      .select(COLONNE_LOG)
      .eq('cliente_id', user.id)
      .maybeSingle();
    if (esistente.error || !esistente.data) {
      console.error('Notifica nuovo cliente, lettura log:', esistente.error?.code || 'assente');
      return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
    }
    log = esistente.data;
  } else {
    console.error('Notifica nuovo cliente, claim log:', claim.error.code || '');
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }

  if (log.completata_at) {
    return NextResponse.json({
      ok: true,
      giaNotificato: true,
      consegnata: Boolean(log.push_inviata_at),
    });
  }

  if (claim.error) {
    const reclamo = await reclamaTentativo(admin, log);
    if (reclamo.errore) {
      console.error('Notifica nuovo cliente, reclamo log:', reclamo.errore.code || '');
      return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
    }
    if (reclamo.inCorso) {
      return NextResponse.json(
        { errore: 'Notifica in corso.', motivo: 'invio-in-corso' },
        { status: 409 },
      );
    }
    log = reclamo.log;
  }

  const { data: coach, error: errCoach } = await admin
    .from('profiles')
    .select('id')
    .eq('ruolo', 'coach')
    .eq('stato', 'approved');
  if (errCoach || !coach?.length) {
    if (errCoach) console.error('Notifica nuovo cliente, lettura coach:', errCoach.code || '');
    const esiti = [{
      inviate: 0,
      fallite: 0,
      configurata: false,
      motivo: errCoach ? 'errore-lettura-coach' : 'nessun-coach',
    }];
    await registraEsito(admin, log, esiti, 'riprova');
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }

  const contenuto = contenutoNotificaNuovoCliente({
    nomeCliente: profile?.nome,
    emailCliente: profile?.email,
  });
  const esiti = [];
  for (const profiloCoach of coach) {
    // In serie: di norma un solo coach; niente raffiche parallele
    // sullo stesso dispositivo se ci fossero più account coach.
    esiti.push(await inviaPushAccount(admin, profiloCoach.id, {
      titolo: contenuto.titolo,
      corpo: contenuto.corpo,
      url: '/coach',
      tag: chiave,
      numerino: await conteggioNumerinoCoach(admin, profiloCoach.id),
    }));
  }

  const classificazione = classificaEsitiPushNuovoCliente(esiti);
  await registraEsito(admin, log, esiti, classificazione);

  if (classificazione === 'riprova') {
    return NextResponse.json(
      { errore: 'Banner coach non consegnato. Riprova.', push: esiti },
      { status: 503 },
    );
  }
  return NextResponse.json({
    ok: true,
    consegnata: classificazione === 'consegnata',
    campanellaSpenta: classificazione === 'spenta',
    push: esiti,
  });
}

export async function POST(req) {
  try {
    return await gestisci(req);
  } catch (e) {
    // Mai HTML 500: la registrazione deve proseguire comunque e
    // il client può riprovare la sola notifica.
    console.error('Notifica nuovo cliente non partita:', e?.name || 'errore');
    return NextResponse.json({ errore: 'Notifica non riuscita. Riprova.' }, { status: 503 });
  }
}
