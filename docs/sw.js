/* Guarda la app en el dispositivo para abrirla sin conexión.
   Al cambiar cualquier archivo, sube el número de VERSION. */
const PREFIX = 'luz-de-casa-', VERSION = PREFIX + '15';
const FILES = ['./', 'index.html', 'styles.css', 'manifest.webmanifest', 'icono.svg', 'icono-192.png', 'icono-512.png', 'apple-touch-icon.png', 'fuentes/inter-latin.woff2', 'fuentes/inter-latin-ext.woff2',
'js/core.js', 'js/app.js', 'precios/historico.json'];
self.addEventListener('install', e => e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
/* Solo borra versiones viejas de esta app: el dominio puede compartirse con otras. */
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)).catch(() => e.request.mode === 'navigate' ? caches.open(VERSION).then(c => c.match('index.html')) : Response.error()));
});
