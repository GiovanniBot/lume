/// <reference lib="webworker" />
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { REMINDER_SYNC_TAG, remindIfDue } from './reminder/deviceReminder';

declare const self: ServiceWorkerGlobalScope;

/** Chromium's Periodic Background Sync event (not in the WebWorker typings). */
interface PeriodicSyncEvent extends ExtendableEvent {
  tag: string;
}

// Offline app shell: every built file is cached; any page opens index.html and the router takes over.
// The mascot's one-shot reactions are loaded as `…/svg/acerto.svg?e=<event>` so each event replays its animation:
// the `e` parameter is ignored here, so they come from the precache too (offline included).
precacheAndRoute(self.__WB_MANIFEST, { ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^e$/] });
cleanupOutdatedCaches();
// The privacy and terms pages are plain HTML files, not app routes.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), { denylist: [/^\/privacidade/, /^\/termos/] }),
);

// Mermaid (the diagram of a base) is left out of the precache (vite.config.ts → mermaidOnlyFiles): its chunks are
// cached here the first time a diagram is drawn, cache first, so a diagram seen once works offline later. Every other
// script is precached and answered by the route above, so only those chunks reach this one. Their names carry a
// content hash, so a cached file never goes stale; the oldest are dropped past DIAGRAM_CACHE_MAX files (old versions).
const DIAGRAM_CACHE = 'lume-diagram-chunks';
const DIAGRAM_CACHE_MAX = 120;
registerRoute(
  ({ url, request }) => url.origin === self.location.origin && url.pathname.startsWith('/assets/') && request.destination === 'script',
  async ({ request }) => {
    const cache = await caches.open(DIAGRAM_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - DIAGRAM_CACHE_MAX)).map((key) => cache.delete(key)));
    }
    return response;
  },
);

// A new version takes over when the page asks (UpdateBanner does it on its own, then reloads).
self.addEventListener('message', (event) => {
  if ((event.data as { type?: string } | null)?.type === 'SKIP_WAITING') void self.skipWaiting();
});

// Woken up in the background (installed app, Chromium only): show the reminder if it's due.
self.addEventListener('periodicsync', (event) => {
  const sync = event as PeriodicSyncEvent;
  if (sync.tag !== REMINDER_SYNC_TAG) return;
  sync.waitUntil(remindIfDue((title, options) => self.registration.showNotification(title, options)));
});

// Tapping the reminder opens the app on Hoje (or focuses it if it's already open).
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data as { url?: string } | null)?.url ?? '/hoje';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows[0];
      if (open) {
        await open.focus();
        await open.navigate(url);
      } else {
        await self.clients.openWindow(url);
      }
    })(),
  );
});
