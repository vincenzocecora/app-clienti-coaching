import { gestisciCampanellaNotifiche } from '../../../../lib/notifiche-campanella-handler';
import {
  specchiaCapDispositiviCoachCheck20,
  specchiaDispositivoCoachCheck20Dettaglio,
  statoSpecchioCoachCheck20,
} from '../../../../lib/notifica-coach-check-20-dispositivi';

// POST /api/coach/notifiche — campanella del profilo coach.
// Endpoint separato da quello cliente: handler condiviso
// (lib/notifiche-campanella-handler.js) con ruolo coach, niente
// riquadro SI/NO, tabella notifiche_dispositivi (cliente_id = id
// account coach). Solo coach approvato, solo per se stesso.
// Cliente e promemoria non sono toccati.
//
// Specchio dedicato notifica check 20 (push-only, separato):
// resta valido ad app chiusa e da sloggato anche se un altro
// account sullo stesso telefono riassegna l'endpoint nella tabella
// condivisa. Audit C: esito specchio in campo distinto
// coachCheck20/coachCheck20Cap della risposta (mai silenzioso, il
// client riprova), tetto 10 specchiato e stato riparabile a ogni
// sincronizzazione tramite statoSpecchioCoachCheck20.
export const dynamic = 'force-dynamic';

export async function POST(req) {
  return gestisciCampanellaNotifiche(req, {
    ruolo: 'coach',
    messaggioChiaviNonValide: 'Chiavi notifiche del server non valide.',
    statoExtra: async ({ admin, user, dispositivoId, rigaPrincipale, body, adesso }) => ({
      coachCheck20: await statoSpecchioCoachCheck20(admin, {
        coachId: user.id,
        dispositivoId,
        rigaPrincipale,
        userAgent: body.userAgent,
        adesso,
      }),
    }),
    dopoAttiva: async ({ admin, user, dispositivoId, subscription, body, adesso }) => ({
      coachCheck20: await specchiaDispositivoCoachCheck20Dettaglio(admin, {
        coachId: user.id,
        dispositivoId,
        attive: true,
        subscription,
        userAgent: body.userAgent,
        adesso,
      }),
    }),
    dopoCap: async ({ admin, user, dispositiviSpenti, adesso }) => ({
      coachCheck20Cap: await specchiaCapDispositiviCoachCheck20(admin, {
        coachId: user.id,
        dispositiviSpenti,
        adesso,
      }),
    }),
    dopoScelta: async ({ admin, user, dispositivoId, attive, body, adesso }) => ({
      // Scelta specchiata anche nel modulo separato: spegnere la
      // campanella coach spegne pure l'avviso check 20; scelta
      // attiva senza subscription cancella l'endpoint specchiato.
      coachCheck20: await specchiaDispositivoCoachCheck20Dettaglio(admin, {
        coachId: user.id,
        dispositivoId,
        attive,
        userAgent: body.userAgent,
        adesso,
      }),
    }),
  });
}
