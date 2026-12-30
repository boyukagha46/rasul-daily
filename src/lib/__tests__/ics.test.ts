import { describe, expect, it } from 'vitest';
import { buildTaskICS } from '../ics';
import type { Task } from '../../types';

describe('RFC 5545 .ics export fallback', () => {
  it('generates valid CRLF .ics with VALARM and properly escaped Cyrillic text', () => {
    const now = new Date('2026-12-30T10:00:00Z');
    const task: Task = {
      id: 'abc-123',
      title: 'Купить кофе, молоко; зайти в банк\nи позвонить',
      dateKey: '2026-12-30',
      dueAt: new Date('2026-12-30T12:30:00Z').getTime(),
      completed: false,
      completedAt: null,
      createdAt: now.getTime(),
      notifiedAt: null,
    };

    const ics = buildTaskICS(task, 'humor', now);

    expect(ics).toContain('\r\n');
    expect(ics).toContain('BEGIN:VCALENDAR\r\n');
    expect(ics).toContain('BEGIN:VEVENT\r\n');
    expect(ics).toContain('DTSTART:20261230T123000Z\r\n');
    expect(ics).toContain('DTEND:20261230T124500Z\r\n');
    expect(ics).toContain('SUMMARY:Купить кофе\\, молоко\\; зайти в банк\\nи позвонить\r\n');
    expect(ics).toContain('BEGIN:VALARM\r\n');
    expect(ics).toContain('TRIGGER:PT0S\r\n');
    expect(ics).toContain('END:VCALENDAR\r\n');
  });

  it('defaults untimed tasks to +15 minutes from now', () => {
    const now = new Date('2026-12-30T10:00:00Z');
    const task: Task = {
      id: 'no-time',
      title: 'Проверить почту',
      dateKey: '2026-12-30',
      dueAt: null,
      completed: false,
      completedAt: null,
      createdAt: now.getTime(),
      notifiedAt: null,
    };

    const ics = buildTaskICS(task, 'calm', now);
    expect(ics).toContain('DTSTART:20261230T101500Z\r\n');
    expect(ics).toContain('DTEND:20261230T103000Z\r\n');
  });
});
