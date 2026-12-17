/* Service worker — Vincenzo Cecora app coaching.
   Dopo il primo accesso online, schermate e risorse già caricate restano
   consultabili offline. I dati personali NON passano di qui: Supabase e
   /api/ non vengono mai messi in cache (li gestisce lib/offline.js con
   snapshot per utente, cancellati al logout). */
const VERSIONE = 'v1';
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
