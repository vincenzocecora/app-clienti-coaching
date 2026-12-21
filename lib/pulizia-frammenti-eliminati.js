// Pulizia automatica bimestrale dei frammenti rimasti dopo
// eliminazioni definitive di clienti/schede (regola Vincenzo
// 2026-12-21).
//
// Confini rigidi:
// - la RPC SQL elimina solo righe orfane provabili (cliente_id /
//   coach_id / scheda_id senza profilo/scheda corrispondente, o
//   cliente_id nullo dove una riga senza cliente non ha senso);
// - mai profili: clienti attivi, disattivati, pending e clienti
//   nel Cestino (stato trashed:...) restano sempre;
// - mai schede cestinate (dati.cestinata=true), anche se orfane:
//   sono recuperabili dal Cestino;
// - mai nomi manuali solo-calendario (cliente_id nullo con nome)
//   e mai log coach con cliente_id nullo e nome: possono essere
//   persone non registrate, non frammenti provabili;
// - account Auth: eliminato solo se esiste una registrazione in
//   eliminazioni_definitive_clienti (scritta dalla rotta di
//   eliminazione definitiva) E il profilo non esiste piu. Un
//   account Auth senza profilo ma senza registrazione puo essere
//   una registrazione incompleta recuperabile: non si tocca.
//
// Cron Vercel: 0 3 1 */2 * (1 gennaio/marzo/maggio/luglio/
// settembre/novembre, 03:00 UTC). Rimozione modulo: togliere il
// cron da vercel.json, rotta, questo file e test; in Supabase
// drop function public.pulizia_frammenti_eliminati() e
// drop table public.eliminazioni_definitive_clienti.

const LIMITE_REGISTRAZIONI = 500;

function authGiaAssente(error) {
  return /not found|non trovato|user not found/i.test(error?.message || '');
}

export async function eseguiPuliziaFrammentiEliminati({ admin } = {}) {
  if (!admin) throw new Error('Client admin mancante.');

  // 1) Frammenti database: una sola RPC transazionale con lock,
  // cosi corse parallele non si sovrappongono e un errore non
  // lascia una pulizia a meta.
  const { data: conteggi, error: erroreRpc } = await admin.rpc(
    'pulizia_frammenti_eliminati',
  );
  if (erroreRpc) throw erroreRpc;

  // 2) Account Auth residui di clienti eliminati definitivamente.
  const { data: registrazioni, error: erroreElenco } = await admin
    .from('eliminazioni_definitive_clienti')
    .select('cliente_id')
    .order('created_at', { ascending: true })
    .limit(LIMITE_REGISTRAZIONI);
  if (erroreElenco) throw erroreElenco;

  let authEliminati = 0;
  let authGiaAssenti = 0;
  let profiliPresenti = 0;
  let registrazioniRimosse = 0;
  let erroriAuth = 0;

  for (const registrazione of registrazioni || []) {
    const clienteId = registrazione?.cliente_id;
    if (!clienteId) continue;

    const { data: profilo, error: erroreProfilo } = await admin
      .from('profiles')
      .select('id')
      .eq('id', clienteId)
      .maybeSingle();
    if (erroreProfilo) {
      erroriAuth += 1;
      continue;
    }
    // Profilo presente (attivo o nel Cestino): mai toccare Auth e
    // conservare la registrazione per una futura pulizia.
    if (profilo) {
      profiliPresenti += 1;
      continue;
    }

    const { error: erroreAuth } = await admin.auth.admin.deleteUser(clienteId);
    if (erroreAuth && !authGiaAssente(erroreAuth)) {
      erroriAuth += 1;
      continue;
    }
    if (erroreAuth) authGiaAssenti += 1;
    else authEliminati += 1;

    const { error: erroreRimozione } = await admin
      .from('eliminazioni_definitive_clienti')
      .delete()
      .eq('cliente_id', clienteId);
    if (erroreRimozione) erroriAuth += 1;
    else registrazioniRimosse += 1;
  }

  return {
    ok: erroriAuth === 0,
    conteggi: conteggi || {},
    authEliminati,
    authGiaAssenti,
    profiliPresenti,
    registrazioniRimosse,
    erroriAuth,
  };
}
