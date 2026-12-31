// Service worker: makes the app installable and usable offline (rec center basements included).
// vite.config.ts fills in the two placeholders at build time.
const VERSION = '__VERSION__';
const FILES = __FILES__;

self.addEventListener('install', (event) => {
  // Take over right away instead of waiting for every window to close. main.tsx then reloads the page.
  self.skipWaiting();
  // Skip the browser's own cache, so a new version never picks up old files.
  const fresh = FILES.map((file) => new Request(file, { cache: 'reload' }));
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(fresh)));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) if (key !== VERSION && key !== 'now') await caches.delete(key);
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  const key = event.request.mode === 'navigate' ? '/' : event.request;
  event.respondWith(
    caches
      .open(VERSION)
      .then((cache) => cache.match(key))
      .then((hit) => hit ?? fetch(event.request)),
  );
});

/* Reminders. The server works out what to say, so this only shows it. */
const show = (message) =>
  self.registration.showNotification(message.title, {
    body: message.body,
    tag: message.kind ?? 'ease-in',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge.png',
    data: { url: message.url ?? '#/', day: message.day },
    actions: message.actions ?? [],
  });

/** After a trip, this is how the server learns the new time zone without the app being opened. */
async function tellZone(zone) {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  if (zone && timeZone && zone !== timeZone) await post('zone', { zone: timeZone }).catch(() => {});
}

async function remind(message) {
  const working = await (await (await caches.open('now')).match('/now'))?.text();
  const about = ['day', 'later', 'heart', 'before'].includes(message.kind);
  if (!about || !message.day || working !== message.day) return show(message);
  // They're already working out, so there's nothing to remind them of. If the app is in view, stay quiet.
  if ((await windows()).some((client) => client.visibilityState === 'visible')) return;
  return show({
    ...message,
    title: 'Your workout is still open',
    body: 'Tap to pick up where you left off.',
    url: '#/workout',
    actions: [],
  });
}

self.addEventListener('push', (event) => {
  let message = { title: 'Ease In', body: 'Open the app to see your plan.' };
  try {
    message = event.data.json();
  } catch {
    // Browsers require something to be shown for every message.
  }
  event.waitUntil(Promise.all([remind(message), tellZone(message.zone)]));
});

const post = (path, body) =>
  fetch(`/api/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
const windows = () => self.clients.matchAll({ type: 'window', includeUncontrolled: true });

self.addEventListener('notificationclick', (event) => {
  const { notification, action } = event;
  const { url, day } = notification.data;
  notification.close();
  event.waitUntil(
    (async () => {
      if (action) {
        try {
          const response = await post('act', { action, day });
          if (!response.ok) throw new Error(String(response.status));
          for (const client of await windows()) client.postMessage('sync');
          return show({ ...(await response.json()), kind: 'done' });
        } catch {
          return show({
            title: "That didn't go through",
            body: 'Tap to change it in the app.',
            kind: 'done',
          });
        }
      }
      const [open] = await windows();
      if (!open) return self.clients.openWindow(`/${url}`);
      await open.focus();
      open.postMessage({ go: url });
    })(),
  );
});

// Browsers replace a subscription now and then. Without this, reminders would quietly stop.
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      const { key } = await (await post('push/key', {})).json();
      const subscription = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      await post('push', { subscription: subscription.toJSON() });
    })(),
  );
});
