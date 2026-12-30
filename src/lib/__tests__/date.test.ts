import { describe, expect, it } from 'vitest';
import {
  formatHeaderDate,
  getLocalDateKey,
  parseTodayTimeHM,
  pluralizeTasksRu,
  snoozeDueTime,
} from '../date';

describe('Date and time helpers', () => {
  it('formats local Russian date header and date key', () => {
    const d = new Date(2026, 11, 30, 14, 5, 0);
    expect(getLocalDateKey(d)).toBe('2026-12-30');
    expect(formatHeaderDate(d)).toEqual({
      dateLabel: '30 декабря',
      weekdayLabel: 'среда',
    });
  });

  it('parses HH:MM for today and rejects invalid strings', () => {
    const now = new Date(2026, 11, 30, 10, 0, 0);
    const parsed = parseTodayTimeHM('18:45', now);
    expect(parsed).toBe(new Date(2026, 11, 30, 18, 45, 0, 0).getTime());
    expect(parseTodayTimeHM('25:99', now)).toBeNull();
  });

  it('snoozes from future dueAt or from now if overdue/null', () => {
    const now = new Date(2026, 11, 30, 14, 0, 0).getTime();
    const future = new Date(2026, 11, 30, 15, 0, 0).getTime();
    const past = new Date(2026, 11, 30, 13, 0, 0).getTime();

    expect(snoozeDueTime(future, 15, now)).toBe(new Date(2026, 11, 30, 15, 15, 0).getTime());
    expect(snoozeDueTime(past, 15, now)).toBe(new Date(2026, 11, 30, 14, 15, 0).getTime());
    expect(snoozeDueTime(null, 30, now)).toBe(new Date(2026, 11, 30, 14, 30, 0).getTime());
  });

  it('pluralizes Russian task counts correctly', () => {
    expect(pluralizeTasksRu(1)).toBe('1 задача');
    expect(pluralizeTasksRu(2)).toBe('2 задачи');
    expect(pluralizeTasksRu(5)).toBe('5 задач');
    expect(pluralizeTasksRu(11)).toBe('11 задач');
    expect(pluralizeTasksRu(21)).toBe('21 задача');
  });
});
