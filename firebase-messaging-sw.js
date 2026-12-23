// notificações do app da Clack
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('push', (e) => {
  let d = {}; try { const j = e.data.json(); d = j.data || j.notification || {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.titulo || 'Clack School', {
    body: d.texto || 'Tem novidade pra você no app.', icon: 'icon-192.png', badge: 'icon-192.png', lang: 'pt-BR',
    tag: d.tag || undefined, data: { ir: d.ir || '' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ir = (e.notification.data || {}).ir || '', url = new URL('./' + (ir ? '#' + ir : ''), self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const c = l.find((x) => x.url.startsWith(self.registration.scope));
    return c ? c.focus().then((w) => { w.postMessage({ ir }); }) : self.clients.openWindow(url);
  }));
});
