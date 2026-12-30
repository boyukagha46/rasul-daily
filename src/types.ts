import type { ThemeId } from './lib/themes';

export type NotificationTone = 'calm' | 'humor' | 'challenge';

export interface Task {
  id: string;
  title: string;
  /** Local calendar date YYYY-MM-DD this task belongs to */
  dateKey: string;
  /** Optional scheduled timestamp in ms (epoch) */
  dueAt: number | null;
  completed: boolean;
  completedAt: number | null;
  createdAt: number;
  /** Last timestamp a reminder notification was sent for current dueAt */
  notifiedAt: number | null;
}

export interface ArchivedTask {
  id: string;
  title: string;
  dateKey: string;
  completedAt: number;
}

export interface AppSettings {
  theme: ThemeId;
  tone: NotificationTone;
  notificationsEnabled: boolean;
  iosGuideDismissed: boolean;
  pushBackendUrl: string;
  vapidPublicKey: string;
  recentTemplateIds: string[];
}

export interface PersistedState {
  version: 1;
  updatedAt: number;
  lastActiveDate: string;
  tasks: Task[];
  staleTasks: Task[];
  archive: ArchivedTask[];
  settings: AppSettings;
}

export const DEFAULT_PUSH_BACKEND_URL = 'https://segodnya-push-worker.boyukagha46.workers.dev';
export const DEFAULT_VAPID_PUBLIC_KEY =
  'BLEhD40e7jpHXs28KQa-WUPYCjUB8IX92EyvT3A_ZXsD0v22LXVu1vAP6HuCPzSo4iXhF5wJNFni2aT96fm3R9c';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'amber',
  tone: 'humor',
  notificationsEnabled: false,
  iosGuideDismissed: false,
  pushBackendUrl: DEFAULT_PUSH_BACKEND_URL,
  vapidPublicKey: DEFAULT_VAPID_PUBLIC_KEY,
  recentTemplateIds: [],
};

export const TONE_LABELS: Record<NotificationTone, { name: string; hint: string }> = {
  calm: {
    name: 'Спокойный',
    hint: 'Мягко, по делу и без давления',
  },
  humor: {
    name: 'С юмором',
    hint: 'Ирония, интрига и лёгкие квесты',
  },
  challenge: {
    name: 'Жёсткий челлендж',
    hint: 'Проверка на дисциплину без кринжа',
  },
};
