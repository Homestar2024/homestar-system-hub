// Homestar HQ service worker (Calvin 2026-11-29): receives HQ's own push notifications and opens HQ on tap. No caching - the app loads as before.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Homestar HQ', { body: d.body || '', icon: 'icon-192.png', tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || './#/board' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './#/board', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { return w.focus().then((f) => f && f.navigate ? f.navigate(url) : null); }
    return self.clients.openWindow(url);
  }));
});
