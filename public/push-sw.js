// Se importa dentro del service worker generado por vite-plugin-pwa.
self.addEventListener('push', event => {
  let data = { title: 'Finanzas Claras', body: 'Tienes pagos por vencer.' }
  try {
    data = { ...data, ...event.data.json() }
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: 'recordatorio-pagos',
      data: { url: '/pagos' },
    }),
  )
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) if ('focus' in c) return c.navigate(url).then(w => (w || c).focus())
      return self.clients.openWindow(url)
    }),
  )
})
