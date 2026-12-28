// Hält die App offline bereit. Bei jeder Veröffentlichung VERSION erhöhen.
const VERSION = 'v5';
const DATEIEN = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'js/app.js', 'js/config.js', 'js/datum.js', 'js/ferien.js',
  'js/speicher.js', 'js/cloud.js', 'js/rechnen.js', 'js/vorgaben.js', 'firebase/firebase-app.js', 'firebase/firebase-auth.js',
  'firebase/firebase-firestore.js', 'schrift/inter.woff2', 'schrift/bricolage.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];
const NAME = 'urlaubsplaner-' + VERSION;
self.addEventListener('install', e => e.waitUntil(
  caches.open(NAME).then(c => c.addAll(DATEIEN.map(d => new Request(d, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('urlaubsplaner-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
