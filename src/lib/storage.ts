import { DEFAULT_SETTINGS, type PersistedState } from '../types';
import { getLocalDateKey } from './date';
import { isValidThemeId } from './themes';

export const LS_KEY = 'segodnya_state_v1';
export const IDB_NAME = 'segodnya-db';
export const IDB_STORE = 'kv';
export const IDB_STATE_KEY = 'app_state';
export const SW_CHANNEL_NAME = 'segodnya-sync';

export function createInitialState(todayKey: string = getLocalDateKey()): PersistedState {
  return {
    version: 1,
    updatedAt: 0,
    lastActiveDate: todayKey,
    tasks: [],
    staleTasks: [],
    archive: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function normalizeState(raw: Partial<PersistedState> | null | undefined, todayKey: string): PersistedState {
  if (!raw || typeof raw !== 'object') {
    return createInitialState(todayKey);
  }
  return {
    version: 1,
    updatedAt: typeof raw.updatedAt === 'number' ? raw.updatedAt : 0,
    lastActiveDate: typeof raw.lastActiveDate === 'string' ? raw.lastActiveDate : todayKey,
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    staleTasks: Array.isArray(raw.staleTasks) ? raw.staleTasks : [],
    archive: Array.isArray(raw.archive) ? raw.archive : [],
    settings: {
      ...DEFAULT_SETTINGS,
      ...(raw.settings && typeof raw.settings === 'object' ? raw.settings : {}),
      theme: isValidThemeId(raw.settings?.theme) ? raw.settings.theme : DEFAULT_SETTINGS.theme,
      pushBackendUrl: raw.settings?.pushBackendUrl || DEFAULT_SETTINGS.pushBackendUrl,
      vapidPublicKey: raw.settings?.vapidPublicKey || DEFAULT_SETTINGS.vapidPublicKey,
      recentTemplateIds: Array.isArray(raw.settings?.recentTemplateIds)
        ? raw.settings.recentTemplateIds
        : [],
    },
  };
}

/** Synchronous fast hydration from localStorage to prevent startup flash */
export function loadStateSync(todayKey: string = getLocalDateKey()): PersistedState {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return createInitialState(todayKey);
    return normalizeState(JSON.parse(raw) as Partial<PersistedState>, todayKey);
  } catch {
    return createInitialState(todayKey);
  }
}

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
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

/** Loads latest state from IndexedDB (which the Service Worker can also mutate in background) */
export async function loadStateFromIDB(todayKey: string = getLocalDateKey()): Promise<PersistedState | null> {
  const db = await openIDB();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_STATE_KEY);
      req.onsuccess = () => {
        const val = req.result as Partial<PersistedState> | undefined;
        resolve(val ? normalizeState(val, todayKey) : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function persistState(state: PersistedState): Promise<void> {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Ignore private-mode storage quota errors
  }

  const db = await openIDB();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(state, IDB_STATE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}
