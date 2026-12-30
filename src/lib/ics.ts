import type { NotificationTone, Task } from '../types';
import { generateCatchyNotification } from './notifications';

function escapeICS(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function formatUTCDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  );
}

/**
 * Generates an RFC 5545 .ics calendar event with a zero-offset VALARM so iOS
 * opens the native Calendar sheet and sets a reliable system alert in 1 tap.
 */
export function buildTaskICS(
  task: Task,
  tone: NotificationTone = 'humor',
  now: Date = new Date(),
): string {
  const startMs =
    task.dueAt && task.dueAt > now.getTime()
      ? task.dueAt
      : now.getTime() + 15 * 60_000;
  const startDate = new Date(startMs);
  const endDate = new Date(startMs + 15 * 60_000);

  const { notification } = generateCatchyNotification(task.title, tone);
  const summary = escapeICS(task.title);
  const description = escapeICS(`${notification.title}: ${notification.body}`);
  const uid = `${task.id}@segodnya.pwa`;

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Segodnya//Daily PWA for Rasul//RU',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${formatUTCDate(now)}`,
    `DTSTART:${formatUTCDate(startDate)}`,
    `DTEND:${formatUTCDate(endDate)}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${escapeICS(notification.body)}`,
    'TRIGGER:PT0S',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

export function downloadTaskICS(task: Task, tone: NotificationTone): void {
  const content = buildTaskICS(task, tone);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  const a = document.createElement('a');
  a.href = url;
  a.download = `segodnya-${task.id.slice(0, 8)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
