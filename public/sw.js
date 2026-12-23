/* Service worker — Vincenzo Cecora app coaching.
   Dopo il primo accesso online, schermate e risorse già caricate restano
   consultabili offline. I dati personali NON passano di qui: Supabase e
   /api/ non vengono mai messi in cache (li gestisce lib/offline.js con
   snapshot per utente, cancellati al logout). */
const VERSIONE = 'v11';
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
            event.waitUntil(caches.open(CACHE_PAGINE).then((cache) => cache.put(request, copia)).catch(() => {}));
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
      // Anche precache shell (manifest/logo/icone in CACHE_PAGINE).
      const inCache = await cache.match(request)
        || await caches.open(CACHE_PAGINE).then((pagine) => pagine.match(request));
      const rete = fetch(request)
        .then(async (risposta) => {
          if (risposta.ok) await cache.put(request, risposta.clone()).catch(() => {});
          return risposta;
        })
        .catch(() => inCache);
      if (inCache) event.waitUntil(rete.catch(() => {}));
      return inCache || rete;
    }),
  );
});

// Notifiche push/banner (campanella in home cliente): nuovi
// messaggi del coach, anche ad app aperta, in background,
// chiusa e da sloggato (la subscription è del dispositivo).
self.addEventListener('push', (event) => {
  let dati = {};
  try { dati = event.data ? event.data.json() : {}; } catch { dati = { corpo: event.data ? event.data.text() : '' }; }
  // iOS aggiunge "from VINCENZO CECORA APP COACHING" dal nome Home:
  // se il payload ripete il nome app, usa un titolo contestuale.
  // Eccezione: la notifica coach 20 minuti prima del check è solo
  // push e porta titoloEsatto: il titolo va mostrato così com'è.
  const titoloGrezzo = String(dati.titolo || '').trim();
  const titolo = (dati.titoloEsatto === true && titoloGrezzo
    ? titoloGrezzo
    : (!titoloGrezzo || titoloGrezzo.toLocaleLowerCase('it') === 'vincenzo cecora app coaching'
      ? 'Nuovo avviso'
      : titoloGrezzo)).slice(0, 120);
  const corpo = String(dati.corpo || 'Apri l\'app per leggere l\'avviso.').slice(0, 300);
  // Solo destinazioni interne note: un payload manomesso non deve
  // aprire URL esterni (//host) al tocco sulla notifica.
  const url = typeof dati.url === 'string' && /^\/(cliente|coach|login)([/?#]|$)/.test(dati.url)
    ? dati.url
    : '/cliente';
  const tag = typeof dati.tag === 'string' && dati.tag.length <= 120
    ? dati.tag
    : 'vincenzo-cecora-app';
  // userVisibleOnly: una push senza notifica visibile può far
  // revocare la subscription. Se le opzioni complete vengono
  // rifiutate (icona/badge/tag su qualche browser), ripiega sulla
  // notifica minima invece di non mostrare nulla.
  const aggiornaNumerino = (async () => {
    try {
      if (Number.isInteger(dati.numerino) && dati.numerino >= 0) {
        if (dati.numerino > 0 && typeof self.navigator?.setAppBadge === 'function') {
          await self.navigator.setAppBadge(dati.numerino);
        } else if (typeof self.navigator?.clearAppBadge === 'function') {
          await self.navigator.clearAppBadge();
        }
      }
    } catch { /* Badging API non disponibile su questo telefono */ }
  })();
  event.waitUntil(Promise.all([aggiornaNumerino,
    self.registration.showNotification(titolo, {
      body: corpo,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      tag,
      renotify: true,
      silent: false,
      data: { url },
    }).catch(() => self.registration.showNotification(titolo, {
      body: corpo,
      data: { url },
    }))]),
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
    const corpo = JSON.stringify({
      vecchioEndpoint: vecchia.endpoint,
      subscription: nuova.toJSON(),
    });
    // Una riprova su rete/5xx: senza, la rotazione restava persa
    // fino alla prossima apertura app.
    for (let tentativo = 0; tentativo < 2; tentativo += 1) {
      try {
        const risposta = await fetch('/api/cliente/notifiche-rotazione', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: corpo,
        });
        if (risposta.ok || risposta.status < 500) return;
      } catch { /* riprova una volta */ }
    }
  })().catch(() => { /* la sincronizzazione campanella alla riapertura riallinea */ }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlGrezzo = event.notification.data && event.notification.data.url;
  const url = typeof urlGrezzo === 'string' && /^\/(cliente|coach|login)([/?#]|$)/.test(urlGrezzo)
    ? urlGrezzo
    : '/cliente';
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
