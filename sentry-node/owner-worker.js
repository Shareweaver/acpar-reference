// Runs on the owner's phone when a message arrives. It shows the message and opens the owner's page.
// It keeps nothing and fetches nothing, not even an icon: a sleeping phone may not reach the server,
// and the message would wait for it. The gate sends only fixed words.
const PAGE = '/acpar/owner';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json().notification;
  } catch {
    // Something must be shown all the same, or the phone switches the alerts off.
  }
  event.waitUntil(
    self.registration.showNotification(message.title || 'Your AI server', {
      body: message.body || 'Open the page to see what is new.',
      vibrate: [200, 100, 200],
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window' }).then((pages) => {
      const open = pages.find((p) => new URL(p.url).pathname === PAGE);
      return open ? open.focus() : self.clients.openWindow(PAGE);
    })
  );
});
