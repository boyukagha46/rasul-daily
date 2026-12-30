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
  tone: NotificationTone;
  notificationsEnabled: boolean;
  iosGuideDismissed: boolean;
  pushBackendUrl: string;
  vapidPublicKey: string;
  recentTemplateIds: string[];
}

export interface PersistedState {
  version: 1;
  lastActiveDate: string;
  tasks: Task[];
  staleTasks: Task[];
  archive: ArchivedTask[];
  settings: AppSettings;
}

export const DEFAULT_SETTINGS: AppSettings = {
  tone: 'humor',
  notificationsEnabled: false,
  iosGuideDismissed: false,
  pushBackendUrl: '',
  vapidPublicKey: '',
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
