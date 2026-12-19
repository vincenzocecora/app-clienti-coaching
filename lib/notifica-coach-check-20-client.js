import { fetchAutenticata } from './sessione-api.js';

// Ripiego lato pannello della notifica coach 20 minuti prima del
// check: chiede al server di eseguire la stessa corsa separata
// del cron ogni minuto. Silenzioso e senza interfaccia: nessun
// avviso dentro l'app, nessun messaggio in chat, solo l'eventuale
// banner push. Anti-duplicati sul server: chiamarla ogni minuto
// dal pannello aperto non duplica mai la notifica.
export async function controllaNotificaCoachCheck20(userId) {
  try {
    await fetchAutenticata('/api/coach/notifica-check-20', {
      method: 'POST',
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json' },
      body: '{}',
    }, { userId, timeoutMs: 20000 });
  } catch {
    // Rete/sessione non pronta: riprova il minuto successivo o
    // ci pensa il cron; il pannello non deve mostrare errori.
  }
}
