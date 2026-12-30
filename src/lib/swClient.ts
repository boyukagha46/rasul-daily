import type { GeneratedNotification } from './notifications';
import type { Task } from '../types';
import { triggerHaptic } from './haptics';

export const VIBRATE_PATTERN: number[] = [200, 100, 200, 100, 300];

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function registerAppServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });
    return registration;
  } catch (err) {
    console.warn('[sw] registration failed:', err);
    return null;
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return getNotificationPermission();
  }
}

export interface ShowNotificationResult {
  delivered: 'sw' | 'window' | 'fallback';
}

/**
 * Displays a catchy interactive notification through the active Service Worker
 * (with actions `Сделал` and `Через 15 мин`, vibration pattern, requireInteraction),
 * gracefully falling back to window Notification or in-app banner on iOS Safari browser mode.
 */
export async function showTaskNotification(
  task: Pick<Task, 'id' | 'title'>,
  generated: GeneratedNotification,
): Promise<ShowNotificationResult> {
  triggerHaptic('alert');

  if (getNotificationPermission() !== 'granted') {
    return { delivered: 'fallback' };
  }

  const options: NotificationOptions & {
    vibrate?: number[];
    actions?: Array<{ action: string; title: string }>;
    renotify?: boolean;
  } = {
    body: generated.body,
    icon: './icons/icon-192.png',
    badge: './icons/badge-72.png',
    tag: `segodnya-${task.id}`,
    renotify: true,
    requireInteraction: true,
    vibrate: VIBRATE_PATTERN,
    data: {
      taskId: task.id,
      taskTitle: task.title,
      url: './',
    },
    actions: [
      { action: 'done', title: 'Сделал' },
      { action: 'snooze15', title: 'Через 15 мин' },
    ],
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready;
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(generated.title, options);
        return { delivered: 'sw' };
      }
    }
  } catch {
    // Fall through to window Notification or in-app banner
  }

  try {
    new Notification(generated.title, {
      body: generated.body,
      icon: './icons/icon-192.png',
      tag: `segodnya-${task.id}`,
    });
    return { delivered: 'window' };
  } catch {
    return { delivered: 'fallback' };
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function subscribeToWebPush(vapidPublicKey: string): Promise<PushSubscription | null> {
  if (!vapidPublicKey.trim()) return null;
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  const reg = await navigator.serviceWorker.ready;
  if (!reg.pushManager) return null;

  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;

  return reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey.trim()),
  });
}

export async function syncTaskToPushBackend(
  backendUrl: string,
  subscription: PushSubscription,
  task: Task,
  generated: GeneratedNotification,
): Promise<boolean> {
  if (!backendUrl.trim() || !task.dueAt) return false;
  try {
    const endpoint = `${backendUrl.replace(/\/+$/, '')}/schedule`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        taskId: task.id,
        taskTitle: task.title,
        dueAt: task.dueAt,
        title: generated.title,
        body: generated.body,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function cancelTaskOnPushBackend(
  backendUrl: string,
  taskId: string,
): Promise<boolean> {
  if (!backendUrl.trim() || !taskId) return false;
  try {
    const endpoint = `${backendUrl.replace(/\/+$/, '')}/cancel`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
