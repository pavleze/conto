// Conto service worker
// - naši fajlovi: prvo mreža (uvek najnovija verzija), keš kad nema interneta
// - Firebase SDK (gstatic): keš, da aplikacija radi offline
// - Firestore/Auth pozivi: direktno na mrežu (Firestore ima svoj offline keš)
const CACHE = 'conto-v8';
const CORE = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/backend.js', 'js/backend-firebase.js', 'js/state.js', 'js/model.js', 'js/nav.js',
  'js/ui.js', 'js/icons.js', 'js/money.js', 'js/balance.js', 'js/text.js', 'js/platform.js',
  'js/views/login.js', 'js/views/home.js', 'js/views/activity.js', 'js/views/account.js', 'js/views/group.js', 'js/views/join.js',
  'js/sheets/expense.js', 'js/sheets/detail.js', 'js/sheets/settle.js', 'js/sheets/group.js', 'js/sheets/icon-picker.js',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then(res => {
    if (res.ok) cache.put(req, res.clone());
    return res;
  });
  // Na lošoj mreži ne čekamo večno: posle 4s vraćamo keš ako ga ima.
  const first = await Promise.race([net.catch(() => null), new Promise(r => setTimeout(r, 4000, null))]);
  if (first) return first;
  const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' })
    || (req.mode === 'navigate' && await cache.match('./'));
  return hit || net;
}

async function cacheFirst(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.hostname === 'www.gstatic.com') { e.respondWith(cacheFirst(req)); return; }
  if (url.origin !== location.origin) return;
  if (url.pathname.startsWith('/__/')) return; // Firebase auth handler
  e.respondWith(networkFirst(req));
});

// ——— Push notifikacije (šalje ih Cloud Function, vidi functions/index.js) ———
self.addEventListener('push', e => {
  let p = {};
  try { p = e.data?.json() || {}; } catch { /* nije JSON */ }
  const d = p.data || p;
  // iOS zahteva da svaki push prikaže notifikaciju
  e.waitUntil(self.registration.showNotification(d.title || 'Conto', {
    body: d.body || '',
    icon: 'icons/icon-192.png',
    badge: 'icons/icon-192.png',
    tag: d.tag,
    data: { hash: d.hash || '/' },
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const hash = e.notification.data?.hash || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    const c = list[0];
    if (c) { c.postMessage({ type: 'open', hash }); return c.focus(); }
    return self.clients.openWindow(new URL(`./#${hash}`, self.registration.scope).href);
  }));
});
