// Pep's service worker: the page keeps working without a network (a gym, a basement), for what was seen once online.
// - The page itself (navigation): the network first, else the copy kept last time.
// - The app's files (app.js, style.css, the language chunks, the icon, the fonts): the copy kept, refreshed in the
//   background; app.js and style.css have their version in their address (?v=…), so a deploy is a new address.
// - Exercise images (/api/images/:id): their id is their version, so a copy kept is good for ever.
// - The rest of the API is never kept here: the page keeps the day's data itself, and queues check-offs (offline.ts).
// Reminders (Web Push, server/reminders.ts): a push shows its notification; touching it opens the day it names.
const CACHE = 'pep-v1';

self.addEventListener('install', e => {
  e.waitUntil(
    caches
      .open(CACHE)
      .then(c => c.add('/'))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** A page in place of a file: Cloudflare Pages answers a path it does not know with index.html and a 200, so a script
 *  asked for while a deploy spreads can come back as HTML. It is never kept, nor used if an older worker kept it. */
const isWrongFile = (req, res) => {
  const url = new URL(req.url);
  return (
    url.origin === self.location.origin &&
    /\.(?!html$)[a-z0-9]+$/i.test(url.pathname) &&
    /\btext\/html\b/i.test(res.headers.get('Content-Type') || '')
  );
};
/** A file from the network; around the browser's own cache when that one holds a page in its place. */
const getFile = async req => {
  const res = await fetch(req);
  return isWrongFile(req, res) ? fetch(new Request(req.url, { cache: 'reload' })) : res;
};

/** Keeps a response, replacing older versions of the same file (same path, another ?v=). */
async function keep(req, res) {
  // The fonts' stylesheet comes opaque (no CORS): kept too.
  if (!res || (!res.ok && res.type !== 'opaque') || isWrongFile(req, res)) return res;
  const c = await caches.open(CACHE);
  const url = new URL(req.url);
  if (url.origin === location.origin && url.search) {
    for (const old of await c.keys()) {
      const u = new URL(old.url);
      if (u.pathname === url.pathname && u.search !== url.search) await c.delete(old);
    }
  }
  await c.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => keep(new Request('/'), res))
        .catch(async () => (await caches.match('/')) || Response.error()),
    );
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
  const fresh = getFile(req).then(res => keep(req, res));
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.match(req).then(hit => (hit && !isWrongFile(req, hit) ? hit : fresh)));
});

// A reminder: { title, body, url, tag } (server/reminders.ts), encrypted for this browser; its push service decrypts it here.
self.addEventListener('push', e => {
  let d = {};
  try {
    d = e.data ? e.data.json() : {};
  } catch {}
  e.waitUntil(
    self.registration.showNotification(d.title || 'Pep', {
      body: d.body || '',
      tag: d.tag || 'pep',
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: { url: d.url || '/' },
    }),
  );
});
// Touching it: Pep's window, if one is open, goes to the day; else a new one opens there.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', location.origin).href;
  e.waitUntil(
    (async () => {
      const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const win = wins.find(w => new URL(w.url).origin === location.origin);
      if (win) {
        try {
          const moved = await win.navigate(url);
          await (moved || win).focus();
          return;
        } catch {}
        try {
          await win.focus();
          return;
        } catch {}
      }
      await self.clients.openWindow(url);
    })(),
  );
});
// The browser replaced the subscription (expired, renewed): the server moves this device's reminders to the new one.
self.addEventListener('pushsubscriptionchange', e => {
  e.waitUntil(
    (async () => {
      const old = e.oldSubscription,
        key = old && old.options && old.options.applicationServerKey;
      const sub =
        e.newSubscription ||
        (key ? await self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }) : null);
      if (!old || !sub) return;
      await fetch('/api/reminders/renew', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ oldEndpoint: old.endpoint, subscription: sub.toJSON() }),
      });
    })().catch(() => {}),
  );
});
