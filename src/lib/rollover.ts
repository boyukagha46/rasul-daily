import type { ArchivedTask, PersistedState, Task } from '../types';

const MAX_ARCHIVE_ITEMS = 200;

/**
 * Performs automatic day transition:
 * - Completed tasks from earlier days are moved cleanly to `archive` (deduplicated).
 * - Unfinished tasks from earlier days are moved into `staleTasks` so the user
 *   can pull them into Today in 1 tap (or dismiss them).
 */
export function applyDayRollover(state: PersistedState, todayKey: string): PersistedState {
  const hasPreviousDayTasks = state.tasks.some((t) => t.dateKey < todayKey);
  if (state.lastActiveDate === todayKey && !hasPreviousDayTasks) {
    return state;
  }

  const todayTasks: Task[] = [];
  const newlyCompletedArchive: ArchivedTask[] = [];
  const existingArchiveIds = new Set(state.archive.map((a) => a.id));
  const existingStaleIds = new Set(state.staleTasks.map((t) => t.id));
  const nextStale: Task[] = [...state.staleTasks];

  for (const task of state.tasks) {
    if (task.dateKey >= todayKey) {
      todayTasks.push(task);
      continue;
    }

    if (task.completed) {
      if (!existingArchiveIds.has(task.id)) {
        newlyCompletedArchive.push({
          id: task.id,
          title: task.title,
          dateKey: task.dateKey,
          completedAt: task.completedAt ?? Date.now(),
        });
        existingArchiveIds.add(task.id);
      }
    } else if (!existingStaleIds.has(task.id)) {
      nextStale.push(task);
      existingStaleIds.add(task.id);
    }
  }

  const nextArchive = [...newlyCompletedArchive, ...state.archive].slice(0, MAX_ARCHIVE_ITEMS);

  return {
    ...state,
    lastActiveDate: todayKey,
    tasks: todayTasks,
    staleTasks: nextStale,
    archive: nextArchive,
  };
}

/**
 * Moves all unfinished tasks from previous days into Today in 1 tap,
 * preserving their title and clearing outdated timestamps so they don't instantly spam overdue alerts.
 */
export function carryStaleTasksToToday(state: PersistedState, todayKey: string): PersistedState {
  if (state.staleTasks.length === 0) return state;

  const existingIds = new Set(state.tasks.map((t) => t.id));
  const moved: Task[] = state.staleTasks
    .filter((t) => !existingIds.has(t.id))
    .map((t) => ({
      ...t,
      dateKey: todayKey,
      dueAt: null,
      notifiedAt: null,
      completed: false,
      completedAt: null,
    }));

  return {
    ...state,
    tasks: [...moved, ...state.tasks],
    staleTasks: [],
  };
}
