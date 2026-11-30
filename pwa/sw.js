/**
 * Service Worker – Tarjeta QR
 *
 * Plantilla: `npm run build` (scripts/build-pwa.mjs) la copia a dist/sw.js y
 * reemplaza los marcadores de versión y de lista de archivos por la versión
 * del build y la lista real de archivos (los bundles de Expo llevan un hash
 * en el nombre, por eso la lista se genera automáticamente).
 *
 *  - install  → precachea el App Shell completo (HTML, JS, íconos, manifest).
 *  - activate → elimina cachés de versiones anteriores.
 *  - fetch    → Cache First, Network Fallback.
 */

const CACHE_PREFIX = 'tarjeta-qr-';
const CACHE_NAME = `${CACHE_PREFIX}__CACHE_VERSION__`;

/** Rutas relativas al scope del SW (funciona en la raíz o en una subruta). */
const APP_SHELL = __PRECACHE_MANIFEST__;

// ── INSTALL: cachear el App Shell ────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      // Activa la nueva versión sin esperar a que se cierren todas las pestañas.
      .then(() => self.skipWaiting()),
  );
});

// ── ACTIVATE: limpiar cachés antiguas ────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
            .map((key) => {
              console.log('[SW] Eliminando caché antigua:', key);
              return caches.delete(key);
            }),
        ),
      )
      // Toma el control de las pestañas abiertas inmediatamente.
      .then(() => self.clients.claim()),
  );
});

// ── FETCH: Cache First, Network Fallback ─────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // la app no usa recursos externos

  // Navegaciones (abrir la app, recargar, ?modo=presentar): siempre el HTML
  // del App Shell, guardado como "./" (la raíz del scope). Es una SPA, así que
  // cualquier ruta se resuelve en el cliente. No se usa "index.html" porque
  // varios hosts (Vercel, Netlify, Firebase) lo redirigen a "/", y el navegador
  // rechaza responder una navegación con una respuesta redirigida.
  if (request.mode === 'navigate') {
    event.respondWith(
      caches
        .match(self.registration.scope)
        .then((cached) => cached || fetch(request)),
    );
    return;
  }

  event.respondWith(
    caches.match(request, { ignoreSearch: true }).then((cached) => {
      // 1) Cache First: si está en caché, se sirve sin tocar la red.
      if (cached) return cached;

      // 2) Network Fallback: si no está, se pide a la red y se guarda una copia.
      return fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    }),
  );
});
