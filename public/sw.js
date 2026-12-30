/* eslint-disable no-restricted-globals */
const FALLBACK_CACHE = 'segodnya-static-v1';
const RUNTIME_CACHE = 'segodnya-runtime-v1';
const IDB_NAME = 'segodnya-db';
const IDB_STORE = 'kv';
const IDB_STATE_KEY = 'app_state';
const SYNC_CHANNEL = 'segodnya-sync';
const VIBRATE_PATTERN = [200, 100, 200, 100, 300];

const CORE_FALLBACK_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './icons/badge-72.png',
];

function resolveInScope(relPath) {
  return new URL(relPath, self.registration.scope).toString();
}

async function precacheAppShell() {
  let cacheName = FALLBACK_CACHE;
  let urls = CORE_FALLBACK_URLS;

  try {
    const manifestRes = await fetch(resolveInScope('./precache-manifest.json'), {
      cache: 'no-store',
    });
    if (manifestRes.ok) {
      const data = await manifestRes.json();
      if (data && typeof data.version === 'string' && Array.isArray(data.urls)) {
        cacheName = data.version;
        urls = data.urls;
      }
    }
  } catch {
    // Dev server or offline: fall back to core shell URLs
  }

  const cache = await caches.open(cacheName);
  await Promise.allSettled(
    urls.map(async (u) => {
      const fullUrl = resolveInScope(u);
      const req = new Request(fullUrl, { cache: 'reload' });
      const res = await fetch(req);
      if (res.ok) {
        await cache.put(fullUrl, res);
      }
    }),
  );

  // Clean obsolete precaches
  const keys = await caches.keys();
  await Promise.all(
    keys
      .filter((k) => k !== cacheName && k !== RUNTIME_CACHE)
      .map((k) => caches.delete(k)),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    precacheAppShell().then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Cache Google Fonts stylesheets & font files for crisp offline Cyrillic typography
  if (url.origin === 'https://fonts.googleapis.com' || url.origin === 'https://fonts.gstatic.com') {
    event.respondWith(
      caches.open(RUNTIME_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const network = await fetch(request);
          if (network.ok) cache.put(request, network.clone());
          return network;
        } catch {
          return new Response('', { status: 504 });
        }
      }),
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Navigation requests: network-first with offline index.html fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        try {
          const networkRes = await fetch(request);
          if (networkRes.ok) {
            const cache = await caches.open(RUNTIME_CACHE);
            cache.put(resolveInScope('./index.html'), networkRes.clone());
          }
          return networkRes;
        } catch {
          const cachedIndex =
            (await caches.match(resolveInScope('./index.html'))) ||
            (await caches.match(resolveInScope('./')));
          return (
            cachedIndex ||
            new Response('Оффлайн. Открой приложение ещё раз при наличии сети.', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' },
            })
          );
        }
      })(),
    );
    return;
  }

  // Same-origin static assets: cache-first + stale-while-revalidate
  event.respondWith(
    (async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const networkRes = await fetch(request);
        if (networkRes.ok) {
          const cache = await caches.open(RUNTIME_CACHE);
          cache.put(request, networkRes.clone());
        }
        return networkRes;
      } catch {
        return new Response('', { status: 504 });
      }
    })(),
  );
});

// ================= Shared IndexedDB Helpers =================

function openIDB() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function mutateTaskInIDB(taskId, mutator) {
  if (!taskId) return null;
  const db = await openIDB();
  if (!db) return null;

  return new Promise((resolve) => {
    let result = null;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const getReq = store.get(IDB_STATE_KEY);

      getReq.onsuccess = () => {
        const state = getReq.result;
        if (state && Array.isArray(state.tasks)) {
          let updatedTask = null;
          const nextTasks = state.tasks.map((task) => {
            if (task.id !== taskId) return task;
            updatedTask = mutator(task);
            return updatedTask;
          });
          const nextState = {
            ...state,
            updatedAt: Date.now(),
            tasks: nextTasks,
          };
          store.put(nextState, IDB_STATE_KEY);
          result = {
            task: updatedTask,
            pushBackendUrl: state.settings?.pushBackendUrl || '',
          };
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function syncSnoozeToBackend(pushBackendUrl, task) {
  if (!pushBackendUrl || !task || !task.dueAt) return;
  try {
    const sub = await self.registration.pushManager?.getSubscription();
    if (!sub) return;
    await fetch(`${pushBackendUrl.replace(/\/+$/, '')}/schedule`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: sub.toJSON(),
        taskId: task.id,
        taskTitle: task.title,
        dueAt: task.dueAt,
        title: '15 минут прошли',
        body: `Вернёмся к «${task.title}»? Самое время добить и забыть.`,
      }),
    });
  } catch {
    // Non-blocking background sync
  }
}

async function cancelTaskOnBackend(pushBackendUrl, taskId) {
  if (!pushBackendUrl || !taskId) return;
  try {
    await fetch(`${pushBackendUrl.replace(/\/+$/, '')}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    });
  } catch {
    // Non-blocking background cancel
  }
}

async function broadcastStateUpdate() {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(SYNC_CHANNEL);
      ch.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel unavailability
  }

  const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of allClients) {
    client.postMessage({ type: 'STATE_UPDATED', ts: Date.now() });
  }
}

// ================= Web Push & Interactive Notification Clicks =================

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Проверка на дисциплину',
    body: 'У тебя есть одно незакрытое дело на сегодня. Самое время добить и забыть.',
    taskId: '',
    taskTitle: '',
    tag: 'segodnya-push',
    url: './',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  event.waitUntil(
    (async () => {
      if (payload.taskId && payload.taskId !== 'test') {
        await mutateTaskInIDB(payload.taskId, (task) => ({
          ...task,
          notifiedAt: Date.now(),
        }));
        await broadcastStateUpdate();
      }

      await self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: resolveInScope('./icons/icon-192.png'),
        badge: resolveInScope('./icons/badge-72.png'),
        tag: payload.tag || (payload.taskId ? `segodnya-${payload.taskId}` : 'segodnya-push'),
        renotify: true,
        requireInteraction: true,
        vibrate: VIBRATE_PATTERN,
        data: {
          taskId: payload.taskId,
          taskTitle: payload.taskTitle,
          url: payload.url || './',
        },
        actions: [
          { action: 'done', title: 'Сделал' },
          { action: 'snooze15', title: 'Через 15 мин' },
        ],
      });
    })(),
  );
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const data = notification.data || {};
  const taskId = data.taskId;

  notification.close();

  if (action === 'done' && taskId) {
    event.waitUntil(
      (async () => {
        const res = await mutateTaskInIDB(taskId, (task) => ({
          ...task,
          completed: true,
          completedAt: Date.now(),
        }));
        await broadcastStateUpdate();
        if (res?.pushBackendUrl) {
          await cancelTaskOnBackend(res.pushBackendUrl, taskId);
        }
      })(),
    );
    return;
  }

  if (action === 'snooze15' && taskId) {
    event.waitUntil(
      (async () => {
        const res = await mutateTaskInIDB(taskId, (task) => {
          const now = Date.now();
          const base = task.dueAt && task.dueAt > now ? task.dueAt : now;
          return {
            ...task,
            dueAt: base + 15 * 60_000,
            notifiedAt: null,
          };
        });
        await broadcastStateUpdate();
        if (res?.pushBackendUrl && res?.task) {
          await syncSnoozeToBackend(res.pushBackendUrl, res.task);
        }
      })(),
    );
    return;
  }

  // Default tap: focus open PWA window or launch it
  event.waitUntil(
    (async () => {
      const targetUrl = resolveInScope(data.url || './');
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if (client.url.startsWith(self.registration.scope) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })(),
  );
});
