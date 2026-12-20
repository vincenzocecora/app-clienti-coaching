// Numerino cliente (percorso separato): messaggi del coach non
// letti, promemoria e nuova programmazione inclusi perché sono
// messaggi in chat. Solo conteggio, nessuna modifica alle notifiche.
export async function conteggioNumerinoCliente(admin, clienteId) {
  try {
    const { count, error } = await admin
      .from('messaggi')
      .select('id', { count: 'exact', head: true })
      .eq('cliente_id', clienteId)
      .eq('autore', 'coach')
      .eq('letto', false);
    if (error) return null;
    return Math.max(0, Number(count || 0));
  } catch {
    return null;
  }
}
