// Numerino coach (percorso separato): messaggi clienti non letti +
// pesi non visti + feedback macro non visti + nuovi clienti pending.
// Il check 20 minuti NON conta. Feedback: log notifiche dopo
// l'ultimo "visti" sincronizzato dal pannello (tabella dedicata);
// prima della sincronizzazione contano solo i feedback notificati
// dopo l'attivazione del numerino, mai lo storico.
export const NUMERINO_COACH_DAL = '2026-12-20T11:34:00.000Z';

export async function conteggioNumerinoCoach(admin, coachId) {
  try {
    const { data: profili, error: errProfili } = await admin
      .from('profiles').select('id, ruolo, stato');
    if (errProfili) return null;
    const approvati = new Set((profili || [])
      .filter((p) => p.ruolo === 'cliente' && p.stato === 'approved').map((p) => p.id));
    const pending = (profili || [])
      .filter((p) => p.ruolo === 'cliente' && p.stato === 'pending').length;

    const [msg, pesi, stato] = await Promise.all([
      admin.from('messaggi').select('cliente_id')
        .eq('autore', 'cliente').eq('letto', false),
      admin.from('checks').select('cliente_id')
        .eq('letto', false).not('peso', 'is', null),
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
