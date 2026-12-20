// Pep's service worker: the page keeps working without a network (a gym, a basement), for what was seen once online.
// - The page itself (navigation): the network first, else the copy kept last time.
// - The app's files (app.js, style.css, the language chunks, the icon, the fonts): the copy kept, refreshed in the
//   background; app.js and style.css have their version in their address (?v=…), so a deploy is a new address.
// - Exercise images (/api/images/:id): their id is their version, so a copy kept is good for ever.
// - The rest of the API is never kept here: the page keeps the day's data itself, and queues check-offs (offline.ts).
const CACHE = 'pep-v1';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.add('/')).catch(() => {}).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

/** Keeps a response, replacing older versions of the same file (same path, another ?v=). */
async function keep(req, res) {
  // The fonts' stylesheet comes opaque (no CORS): kept too.
  if (!res || (!res.ok && res.type !== 'opaque')) return res;
  const c = await caches.open(CACHE);
  const url = new URL(req.url);
  if (url.origin === location.origin && url.search) {
    for (const old of await c.keys()) { const u = new URL(old.url); if (u.pathname === url.pathname && u.search !== url.search) await c.delete(old); }
  }
  await c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => keep(new Request('/'), res)).catch(async () => (await caches.match('/')) || Response.error()));
    return;
  }
  if (url.origin === location.origin && url.pathname.startsWith('/api/images/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => keep(req, res))));
    return;
  }
  if (url.origin === location.origin && url.pathname.startsWith('/api/')) return;
  const own = url.origin === location.origin;
  const fonts = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!own && !fonts) return;
  const fresh = fetch(req).then(res => keep(req, res));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(req).then(hit => hit || fresh));
});
