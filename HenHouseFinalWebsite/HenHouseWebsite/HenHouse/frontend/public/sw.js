const CACHE_NAME = 'henhouse-v1';

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(clients.claim());
});

self.addEventListener('push', e => {
  if (!e.data) return;
  const data = e.data.json();

  const options = {
    body: data.body || data.message,
    icon: '/favicon.svg',
    badge: '/favicon.svg',
    tag: data.type || 'henhouse-alert',
    renotify: true,
    requireInteraction: data.severity === 'critical',
    vibrate: data.severity === 'critical' ? [200, 100, 200, 100, 200] : [200],
    data: {
      url: data.url || '/',
      type: data.type,
      severity: data.severity
    },
    actions: data.severity === 'critical' ? [
      { action: 'view', title: 'عرض التفاصيل' },
      { action: 'dismiss', title: 'تجاهل' }
    ] : []
  };

  e.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'dismiss') return;

  const url = e.notification.data?.url || '/';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true })
      .then(windowClients => {
        for (const client of windowClients) {
          if (client.url.includes(self.location.origin) && 'focus' in client) {
            client.navigate(url);
            return client.focus();
          }
        }
        return clients.openWindow(url);
      })
  );
});
