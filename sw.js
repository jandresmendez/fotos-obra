// ArqNotes: guarda la app en el teléfono para que abra sin internet.
// Con internet carga siempre la versión más reciente; sin internet usa la copia guardada.
const CACHE = 'arqnotes-v3';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => r.ok && c.put(f, r)))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const fromNet = (req, ms) => new Promise((ok, ko) => {
  const t = setTimeout(() => ko(new Error('lento')), ms);
  fetch(req, { cache: 'no-cache' }).then(r => {
    clearTimeout(t);
    if (r && r.ok && new URL(req.url).origin === location.origin) {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(req, copy));
    }
    ok(r);
  }, err => { clearTimeout(t); ko(err); });
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fromNet(e.request, 4000).catch(() =>
      caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || caches.match('index.html'))
    )
  );
});
