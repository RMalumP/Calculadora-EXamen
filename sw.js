/* Service worker: la app funciona sin conexión.
   Las páginas se piden primero a la red (para recibir actualizaciones) y, si no hay
   conexión, se sirven desde la caché. Los datos del usuario NO están aquí: viven en
   localStorage del navegador y el service worker nunca los toca. */
const VERSION = 'calc-234a299ef8'; // tools/generar-paginas.sh la cambia en cada versión de index.html
const CORE = [
  './',
  'index.html',
  'plazos/',
  'plazos/cotizacion/',
  'plazos/beneficios/',
  'basica/',
  'examen/',
  'tribunal/',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'icons/apple-touch-icon.png',
  'icons/favicon-32.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(VERSION)
      .then(c => Promise.all(CORE.map(u => c.add(new Request(u, {cache: 'reload'})).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const put = (key, res) => caches.open(VERSION).then(c => c.put(key, res));
const scopeUrl = () => new URL('./', self.registration.scope).href;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Páginas: red primero (máx. 3 s), caché si no hay conexión o tarda demasiado.
  if (req.mode === 'navigate') {
    const key = url.origin + url.pathname; // sin parámetros (?utm=…) para no llenar la caché
    const fromCache = () => caches.match(key)
      .then(r => r || (url.pathname.endsWith('/') ? null
        : caches.match(key + '/').then(m => m ? Response.redirect(key + '/' + url.search, 301) : null)));
    // Sin conexión y sin copia de esa URL: a la portada (redirigiendo, para que sus rutas relativas funcionen).
    const offline = () => fromCache()
      .then(r => r || (key === scopeUrl() ? null : Response.redirect(scopeUrl(), 302)));
    const net = fetch(req).then(res => {
      if (res.ok && res.type === 'basic') e.waitUntil(put(key, res.clone()));
      return res;
    });
    e.respondWith(new Promise(resolve => {
      let done = false;
      const use = r => { if (r && !done) { done = true; resolve(r); } return r; };
      const t = setTimeout(() => { if (!done) fromCache().then(use); }, 3000);
      net.then(res => { clearTimeout(t); use(res); })
         .catch(() => { clearTimeout(t); if (!done) offline().then(r => { if (!use(r) && !done) resolve(Response.error()); }); });
    }));
    return;
  }

  // Fuentes de Google y recursos propios: caché primero y se refresca en segundo plano.
  const fonts = /^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (url.origin === location.origin || fonts) {
    e.respondWith(
      caches.match(req).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok || res.type === 'opaque') e.waitUntil(put(req, res.clone()));
          return res;
        });
        if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
        return net;
      })
    );
  }
});
