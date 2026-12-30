const RU_MONTHS_GENITIVE = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];

const RU_WEEKDAYS = [
  'воскресенье',
  'понедельник',
  'вторник',
  'среда',
  'четверг',
  'пятница',
  'суббота',
];

/** Local calendar key YYYY-MM-DD */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatHeaderDate(date: Date = new Date()): { dateLabel: string; weekdayLabel: string } {
  const day = date.getDate();
  const month = RU_MONTHS_GENITIVE[date.getMonth()];
  const weekday = RU_WEEKDAYS[date.getDay()];
  return {
    dateLabel: `${day} ${month}`,
    weekdayLabel: weekday,
  };
}

export function formatTimeHM(timestamp: number): string {
  const d = new Date(timestamp);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** Build today's timestamp from HH:MM string (local time) */
export function parseTodayTimeHM(hm: string, now: Date = new Date()): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hours, minutes, 0, 0);
  return target.getTime();
}

export function addMinutesFromNow(minutes: number, nowMs: number = Date.now()): number {
  const target = new Date(nowMs + minutes * 60_000);
  target.setSeconds(0, 0);
  return target.getTime();
}

export function snoozeDueTime(currentDueAt: number | null, minutes: number, nowMs: number = Date.now()): number {
  const base = currentDueAt && currentDueAt > nowMs ? currentDueAt : nowMs;
  const target = new Date(base + minutes * 60_000);
  target.setSeconds(0, 0);
  return target.getTime();
}

export function formatRelativeDue(dueAt: number, nowMs: number = Date.now()): {
  label: string;
  isOverdue: boolean;
  isSoon: boolean;
} {
  const diffMin = Math.round((dueAt - nowMs) / 60_000);
  const clock = formatTimeHM(dueAt);
  if (diffMin < -1) {
    const lateMin = Math.abs(diffMin);
    if (lateMin < 60) {
      return { label: `${clock} (−${lateMin}м)`, isOverdue: true, isSoon: false };
    }
    return { label: `${clock} просрочено`, isOverdue: true, isSoon: false };
  }
  if (diffMin <= 15) {
    return { label: diffMin <= 0 ? `${clock} сейчас` : `${clock} (${diffMin}м)`, isOverdue: false, isSoon: true };
  }
  return { label: clock, isOverdue: false, isSoon: false };
}

export function pluralizeTasksRu(count: number): string {
  const abs = Math.abs(count) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return `${count} задач`;
  if (last === 1) return `${count} задача`;
  if (last >= 2 && last <= 4) return `${count} задачи`;
  return `${count} задач`;
}
