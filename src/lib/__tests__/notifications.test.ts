import { describe, expect, it } from 'vitest';
import {
  generateCatchyNotification,
  getTemplatesByTone,
  NOTIFICATION_TEMPLATES,
} from '../notifications';
import type { NotificationTone } from '../../types';

describe('Catchy notification generator', () => {
  it('provides at least 50 unique Russian templates across all 3 tones', () => {
    expect(NOTIFICATION_TEMPLATES.length).toBeGreaterThanOrEqual(50);

    const ids = new Set(NOTIFICATION_TEMPLATES.map((t) => t.id));
    expect(ids.size).toBe(NOTIFICATION_TEMPLATES.length);

    const tones: NotificationTone[] = ['calm', 'humor', 'challenge'];
    for (const tone of tones) {
      expect(getTemplatesByTone(tone).length).toBeGreaterThanOrEqual(15);
    }
  });

  it('never repeats templates back-to-back across 25 consecutive calls', () => {
    let recent: string[] = [];
    let prevId = '';

    for (let i = 0; i < 25; i++) {
      const { notification, nextRecentIds } = generateCatchyNotification(
        'Позвонить тренеру',
        'humor',
        recent,
      );
      expect(notification.templateId).not.toBe(prevId);
      expect(notification.body).toContain('Позвонить тренеру');
      expect(notification.body).not.toContain('{task}');
      expect(notification.body).not.toContain('{задача}');
      prevId = notification.templateId;
      recent = nextRecentIds;
    }
  });

  it('safely preserves special regex replacement tokens like $& and $$ in task titles', () => {
    const specialTask = 'Оплатить $50 ($& бонус $$)';
    const { notification } = generateCatchyNotification(specialTask, 'challenge', [], () => 0);
    expect(notification.body).toContain(specialTask);
  });

  it('handles empty task title gracefully', () => {
    const { notification } = generateCatchyNotification('   ', 'calm', [], () => 0);
    expect(notification.body).toContain('важная задача');
  });
});
