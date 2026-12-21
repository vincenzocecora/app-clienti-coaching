import { gestisciCampanellaNotifiche } from '../../../../lib/notifiche-campanella-handler';

// POST /api/cliente/notifiche — campanella del cliente.
// Endpoint separato da quello coach: handler condiviso
// (lib/notifiche-campanella-handler.js) con ruolo cliente,
// riquadro SI/NO primo accesso/riapprovazione e nessun specchio
// coach check 20. Tabella notifiche_dispositivi, solo cliente
// approvato e solo per se stesso.
export const dynamic = 'force-dynamic';

export async function POST(req) {
  return gestisciCampanellaNotifiche(req, {
    ruolo: 'cliente',
    richiestaIniziale: true,
    messaggioChiaviNonValide: 'Chiavi notifiche del server non valide: avvisa il coach.',
  });
}
