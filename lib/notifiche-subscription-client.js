// Subscription push lato client con sostituzione sicura (audit C):
// una subscription funzionante non viene mai cancellata prima che
// la sostituzione sia confermata dal server, oppure viene
// ripristinata (rollback) se creazione/salvataggio falliscono.
//
// - Esistente con la stessa chiave pubblica del server e nessuna
//   ricreazione richiesta: si riusa e si salva sul server. Se il
//   salvataggio fallisce, la subscription resta viva e consegnabile.
// - Chiave diversa o ricreazione richiesta (endpoint rifiutato dal
//   push service): il browser impone unsubscribe prima di una
//   nuova subscribe con chiave diversa. Si conserva la vecchia
//   chiave: se subscribe/salvataggio falliscono, si disiscrive la
//   nuova eventuale e si risottoscrive con la vecchia chiave,
//   risalvando sul server (best-effort) così la riga torna a
//   puntare a una subscription viva.
// - Nessuna esistente: se il salvataggio fallisce, la nuova
//   subscription viene disiscritta (rollback allo stato iniziale);
//   la prossima sincronizzazione riprova da capo.
//
// `salva(subscriptionJson)` deve lanciare se il server non conferma.
// Comportamento visibile campanella invariato.

function byteUguali(a, b) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

function chiaveSubscription(subscription) {
  const grezza = subscription?.options?.applicationServerKey;
  if (!grezza) return null;
  try {
    return grezza instanceof Uint8Array ? grezza : new Uint8Array(grezza);
  } catch {
    return null;
  }
}

export async function attivaSubscriptionSicura({
  registrazione,
  chiavePubblicaByte,
  salva,
  forzaFresca = false,
}) {
  if (!registrazione?.pushManager) {
    throw new Error('Questo browser non supporta le notifiche.');
  }
  if (!chiavePubblicaByte?.length) {
    throw new Error('Notifiche non ancora configurate sul server.');
  }
  const esistente = await registrazione.pushManager.getSubscription();
  if (esistente && !forzaFresca
    && byteUguali(chiaveSubscription(esistente), chiavePubblicaByte)) {
    // Nessuna cancellazione: conferma server sulla subscription
    // già funzionante. Un errore qui la lascia intatta.
    await salva(esistente.toJSON());
    return { subscription: esistente, riusata: true, ripristinata: false };
  }

  const vecchiaChiave = esistente ? chiaveSubscription(esistente) : null;
  if (esistente) {
    try { await esistente.unsubscribe(); } catch { /* ricrea comunque */ }
  }
  let nuova = null;
  try {
    nuova = await registrazione.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: chiavePubblicaByte,
    });
    await salva(nuova.toJSON());
    return { subscription: nuova, riusata: false, ripristinata: false };
  } catch (errore) {
    // Rollback: via la nuova non confermata, indietro la vecchia
    // con la sua chiave e risalvataggio server best-effort.
    if (nuova) {
      try { await nuova.unsubscribe(); } catch { /* già morta */ }
    }
    if (esistente && vecchiaChiave?.length) {
      try {
        const ripristinata = await registrazione.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: vecchiaChiave,
        });
        await salva(ripristinata.toJSON()).catch(() => { /* riprova la sync */ });
      } catch { /* rollback non riuscito: riprova la sync */ }
    }
    throw errore;
  }
}
