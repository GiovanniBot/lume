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
