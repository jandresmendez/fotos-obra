// ArqNotes: guarda la app en el teléfono para que abra sin internet.
// Con internet carga siempre la versión más reciente; sin internet usa la copia guardada.
// El lector de PDF (cdn.jsdelivr.net) se guarda la primera vez y luego se usa desde el teléfono.
const CACHE = 'arqnotes-v10';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const CDN = 'cdn.jsdelivr.net';

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(FILES.map(f => fetch(f, { cache: 'reload' }).then(r => r.ok && c.put(f, r)).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k =>
        // conserva el lector de PDF ya descargado al cambiar de versión
        caches.open(k).then(old => old.keys().then(reqs => Promise.all(reqs.filter(r => new URL(r.url).host === CDN)
          .map(r => old.match(r).then(res => res && caches.open(CACHE).then(c => c.put(r, res)))))))
          .then(() => caches.delete(k)))))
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
  const u = new URL(e.request.url);
  if (u.host === CDN) {
    // archivos con versión fija: primero la copia guardada
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    })));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith(
    fromNet(e.request, 4000).catch(() =>
      caches.match(e.request, { ignoreSearch: true })
        .then(hit => hit || caches.match('index.html'))
    )
  );
});
