/* Service worker — Vincenzo Cecora app coaching.
   Dopo il primo accesso online, schermate e risorse già caricate restano
   consultabili offline. I dati personali NON passano di qui: Supabase e
   /api/ non vengono mai messi in cache (li gestisce lib/offline.js con
   snapshot per utente, cancellati al logout). */
const VERSIONE = 'v4';
const CACHE_PAGINE = `vincenzo-app-pagine-${VERSIONE}`;
const CACHE_RISORSE = `vincenzo-app-risorse-${VERSIONE}`;
const SHELL = ['/', '/login', '/cliente', '/coach', '/manifest.webmanifest', '/logo-black.png', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_PAGINE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((nomi) => Promise.all(nomi
        .filter((n) => n.startsWith('vincenzo-app-') && n !== CACHE_PAGINE && n !== CACHE_RISORSE)
        .map((n) => caches.delete(n))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  // Solo stessa origine: Supabase, Open Food Facts ecc. vanno sempre in rete.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigazioni e payload RSC di Next: rete prima, cache come ripiego.
  const isNavigazione = request.mode === 'navigate';
  const isRsc = url.searchParams.has('_rsc') || request.headers.get('RSC') === '1';
  if (isNavigazione || isRsc) {
    event.respondWith(
      fetch(request)
        .then((risposta) => {
          if (risposta.ok) {
            const copia = risposta.clone();
            caches.open(CACHE_PAGINE).then((cache) => cache.put(request, copia));
          }
          return risposta;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE_PAGINE);
          const esatta = await cache.match(request, { ignoreSearch: isNavigazione });
          if (esatta) return esatta;
          if (isNavigazione) {
            // Scheda mai aperta online: si ripiega sulla home dell'area,
            // da lì i dati già caricati restano consultabili.
            const ripiego = url.pathname.startsWith('/coach') ? '/coach' : url.pathname.startsWith('/cliente') ? '/cliente' : '/login';
            const shell = await cache.match(ripiego);
            if (shell) return shell;
          }
          return new Response('Offline: apri l\'app una prima volta con la rete attiva.', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' },
          });
        }),
    );
    return;
  }

  // Risorse statiche (JS/CSS con hash, immagini, icone): cache prima,
  // aggiornamento in sottofondo.
  event.respondWith(
    caches.open(CACHE_RISORSE).then(async (cache) => {
      const inCache = await cache.match(request);
      const rete = fetch(request)
        .then((risposta) => {
          if (risposta.ok) cache.put(request, risposta.clone());
          return risposta;
        })
        .catch(() => inCache);
      return inCache || rete;
    }),
  );
});

// Notifiche push/banner (campanella in home cliente): promemoria check
// e nuovi messaggi del coach, anche ad app aperta, in background,
// chiusa e da sloggato (la subscription è del dispositivo).
self.addEventListener('push', (event) => {
  let dati = {};
  try { dati = event.data ? event.data.json() : {}; } catch { dati = { corpo: event.data ? event.data.text() : '' }; }
  // iOS aggiunge "from VINCENZO CECORA APP COACHING" dal nome Home:
  // se il payload ripete il nome app, usa un titolo contestuale.
  const titoloGrezzo = String(dati.titolo || '').trim();
  const titolo = !titoloGrezzo || titoloGrezzo.toLocaleLowerCase('it') === 'vincenzo cecora app coaching'
    ? 'Nuovo avviso'
    : titoloGrezzo;
  const corpo = String(dati.corpo || 'Apri l\'app per leggere l\'avviso.');
  const url = typeof dati.url === 'string' && dati.url.startsWith('/') ? dati.url : '/cliente';
  // userVisibleOnly: una push senza notifica visibile può far
  // revocare la subscription. Se le opzioni complete vengono
  // rifiutate (icona/badge/tag su qualche browser), ripiega sulla
  // notifica minima invece di non mostrare nulla.
  event.waitUntil(
    self.registration.showNotification(titolo, {
      body: corpo,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag: dati.tag || 'vincenzo-cecora-app',
      renotify: true,
      silent: false,
      data: { url },
    }).catch(() => self.registration.showNotification(titolo, {
      body: corpo,
      data: { url },
    })),
  );
});

// Rotazione subscription decisa dal browser/push service (anche ad
// app chiusa o da sloggato): senza questo handler il server continua
// a inviare al vecchio endpoint morto e la consegna resta zero finché
// l'app non viene riaperta e la campanella risincronizza. Qui ci si
// reiscrive con la stessa chiave e si comunica la rotazione al
// server: il vecchio endpoint (segreto, noto solo a telefono e
// server) fa da prova per aggiornare la stessa riga, senza sessione.
self.addEventListener('pushsubscriptionchange', (event) => {
  const vecchia = event.oldSubscription || null;
  event.waitUntil((async () => {
    let nuova = event.newSubscription || null;
    if (!nuova) {
      const opzioni = vecchia?.options || { userVisibleOnly: true };
      nuova = await self.registration.pushManager.subscribe(opzioni);
    }
    if (!vecchia?.endpoint || !nuova?.endpoint || vecchia.endpoint === nuova.endpoint) return;
    await fetch('/api/cliente/notifiche-rotazione', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        vecchioEndpoint: vecchia.endpoint,
        subscription: nuova.toJSON(),
      }),
    });
  })().catch(() => { /* la sincronizzazione campanella alla riapertura riallinea */ }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/cliente';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (finestre) => {
      for (const finestra of finestre) {
        if (new URL(finestra.url).origin === self.location.origin && 'focus' in finestra) {
          try { await finestra.navigate(url); } catch { /* resta sulla pagina aperta */ }
          return finestra.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});
