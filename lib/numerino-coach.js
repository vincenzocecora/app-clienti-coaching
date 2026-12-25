// Numerino coach (percorso separato): messaggi clienti non letti +
// pesi non visti + feedback macro non visti + nuovi clienti pending.
// Il check 20 minuti NON conta. Feedback: log notifiche dopo
// l'ultimo "visti" sincronizzato dal pannello (tabella dedicata);
// prima della sincronizzazione contano solo i feedback notificati
// dopo l'attivazione del numerino, mai lo storico.
//
// Punto 21 audit21: oltre 1000 righe PostgREST tronca in silenzio,
// quindi profili/messaggi/checks si leggono a pagine complete
// (lib/paginazione-supabase.js, ordine stabile su id) invece di una
// select unica. Campanella spenta: regola invariata, qui si conta
// soltanto e non si decide nessuna consegna.
import { caricaTutteLeRighe } from './paginazione-supabase.js';

export const NUMERINO_COACH_DAL = '2026-12-20T11:34:00.000Z';

export async function conteggioNumerinoCoach(admin, coachId) {
  try {
    const profili = await caricaTutteLeRighe(() => admin
      .from('profiles').select('id, ruolo, stato').order('id'));
    if (profili.error) return null;
    const approvati = new Set((profili.data || [])
      .filter((p) => p.ruolo === 'cliente' && p.stato === 'approved').map((p) => p.id));
    const pending = (profili.data || [])
      .filter((p) => p.ruolo === 'cliente' && p.stato === 'pending').length;

    const [msg, pesi, stato] = await Promise.all([
      caricaTutteLeRighe(() => admin.from('messaggi').select('id, cliente_id')
        .eq('autore', 'cliente').eq('letto', false).order('id')),
      caricaTutteLeRighe(() => admin.from('checks').select('id, cliente_id')
        .eq('letto', false).not('peso', 'is', null).order('id')),
      admin.from('numerino_coach_stato').select('feedback_visti_at')
        .eq('coach_id', coachId).maybeSingle(),
    ]);
    if (msg.error || pesi.error) return null;
    const messaggi = (msg.data || []).filter((m) => approvati.has(m.cliente_id)).length;
    const pesiNonVisti = (pesi.data || []).filter((k) => approvati.has(k.cliente_id)).length;

    const dal = stato?.data?.feedback_visti_at || NUMERINO_COACH_DAL;
    const { count: feedback, error: errFeedback } = await admin
      .from('notifiche_coach_log')
      .select('id', { count: 'exact', head: true })
      .eq('tipo', 'feedback-macro')
      .gt('created_at', dal);
    if (errFeedback) return null;

    return messaggi + pesiNonVisti + Number(feedback || 0) + pending;
  } catch {
    return null;
  }
}
