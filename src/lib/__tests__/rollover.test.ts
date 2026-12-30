import { describe, expect, it } from 'vitest';
import { applyDayRollover, carryStaleTasksToToday } from '../rollover';
import { createInitialState } from '../storage';
import type { Task } from '../../types';

function makeTask(overrides: Partial<Task>): Task {
  return {
    id: overrides.id ?? 't1',
    title: overrides.title ?? 'Тестовая задача',
    dateKey: overrides.dateKey ?? '2026-12-29',
    dueAt: overrides.dueAt ?? null,
    completed: overrides.completed ?? false,
    completedAt: overrides.completedAt ?? null,
    createdAt: overrides.createdAt ?? 1_700_000_000_000,
    notifiedAt: overrides.notifiedAt ?? null,
  };
}

describe('Day rollover & 1-tap carry-over', () => {
  it('archives completed tasks from previous days and moves unfinished tasks to staleTasks', () => {
    const initial = createInitialState('2026-12-27');
    initial.tasks = [
      makeTask({ id: 'done-1', title: 'Сделал позавчера', dateKey: '2026-12-27', completed: true, completedAt: 100 }),
      makeTask({ id: 'open-1', title: 'Не успел вчера', dateKey: '2026-12-29', completed: false, dueAt: 200 }),
      makeTask({ id: 'today-1', title: 'Уже на сегодня', dateKey: '2026-12-30', completed: false }),
    ];

    const rolled = applyDayRollover(initial, '2026-12-30');

    expect(rolled.lastActiveDate).toBe('2026-12-30');
    expect(rolled.tasks.map((t) => t.id)).toEqual(['today-1']);
    expect(rolled.archive.map((a) => a.id)).toEqual(['done-1']);
    expect(rolled.staleTasks.map((t) => t.id)).toEqual(['open-1']);

    // Idempotent if called again on same day
    const rolledAgain = applyDayRollover(rolled, '2026-12-30');
    expect(rolledAgain.archive).toHaveLength(1);
    expect(rolledAgain.staleTasks).toHaveLength(1);
  });

  it('carries stale tasks to today in 1 tap and resets outdated timestamps', () => {
    const initial = createInitialState('2026-12-30');
    initial.staleTasks = [
      makeTask({ id: 'open-1', title: 'Отправить документы', dateKey: '2026-12-29', dueAt: 123456, notifiedAt: 123456 }),
    ];

    const carried = carryStaleTasksToToday(initial, '2026-12-30');
    expect(carried.staleTasks).toHaveLength(0);
    expect(carried.tasks).toHaveLength(1);
    expect(carried.tasks[0].dateKey).toBe('2026-12-30');
    expect(carried.tasks[0].dueAt).toBeNull();
    expect(carried.tasks[0].notifiedAt).toBeNull();
    expect(carried.tasks[0].completed).toBe(false);
  });
});
