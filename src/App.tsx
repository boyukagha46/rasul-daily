import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCheck } from 'lucide-react';
import type { NotificationTone, PersistedState, Task } from './types';
import { formatTimeHM, getLocalDateKey, snoozeDueTime } from './lib/date';
import { applyDayRollover, carryStaleTasksToToday } from './lib/rollover';
import { generateCatchyNotification } from './lib/notifications';
import { downloadTaskICS } from './lib/ics';
import { isIOSSafariBrowser, triggerHaptic } from './lib/haptics';
import {
  loadStateFromIDB,
  loadStateSync,
  persistState,
  SW_CHANNEL_NAME,
} from './lib/storage';
import {
  cancelTaskOnPushBackend,
  getExistingPushSubscription,
  getNotificationPermission,
  registerAppServiceWorker,
  requestNotificationPermission,
  sendTestRemotePush,
  showTaskNotification,
  subscribeToWebPush,
  syncTaskToPushBackend,
  type NotificationPermissionState,
} from './lib/swClient';
import { DayHeader } from './components/DayHeader';
import { TaskRow } from './components/TaskRow';
import { QuickAddDock } from './components/QuickAddDock';
import { RolloverBanner } from './components/RolloverBanner';
import { FocusTimerPill } from './components/FocusTimerPill';
import { SettingsSheet } from './components/SettingsSheet';
import { IosInstallGuide } from './components/IosInstallGuide';
import { ToastBanner, type ToastNotification } from './components/ToastBanner';

function createTaskId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function playSoftTimerChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.58);
  } catch {
    // Ignore audio context autoplay blocks
  }
}

export function App() {
  const [state, setState] = useState<PersistedState>(() => {
    const todayKey = getLocalDateKey();
    return applyDayRollover(loadStateSync(todayKey), todayKey);
  });

  const [now, setNow] = useState<Date>(() => new Date());
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(() => {
    const initial = loadStateSync();
    return isIOSSafariBrowser() && !initial.settings.iosGuideDismissed;
  });
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermission(),
  );
  const [pushConnected, setPushConnected] = useState(false);
  const [toast, setToast] = useState<ToastNotification | null>(null);

  const [activeTimer, setActiveTimer] = useState<{
    taskId: string;
    taskTitle: string;
    remainingSec: number;
    paused: boolean;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const hasHydratedIDBRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const updateState = useCallback((updater: (prev: PersistedState) => PersistedState) => {
    setState((prev) => {
      const next = updater(prev);
      if (next === prev) return prev;
      return { ...next, updatedAt: Date.now() };
    });
  }, []);

  const showToast = useCallback((next: Omit<ToastNotification, 'id'>, durationMs = 5500) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: String(Date.now()), ...next });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, durationMs);
  }, []);

  // Persist every state change AFTER initial IDB hydration so we never clobber background SW mutations
  useEffect(() => {
    if (!hasHydratedIDBRef.current) return;
    void persistState(state);
  }, [state]);

  // Register Service Worker, hydrate latest IndexedDB state (e.g., after background SW action), and subscribe to SW broadcasts
  useEffect(() => {
    let active = true;
    void registerAppServiceWorker();

    async function checkExistingPush() {
      const { pushBackendUrl, vapidPublicKey, tone } = stateRef.current.settings;
      if (getNotificationPermission() !== 'granted' || !pushBackendUrl || !vapidPublicKey) return;
      try {
        let sub = await getExistingPushSubscription();
        if (!sub) {
          sub = await subscribeToWebPush(vapidPublicKey);
          if (sub) {
            await fetch(`${pushBackendUrl.replace(/\/+$/, '')}/subscribe`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ subscription: sub.toJSON(), tone }),
            }).catch(() => {});
          }
        }
        if (active && sub) {
          setPushConnected(true);
        }
      } catch {
        // Ignore if push manager unavailable
      }
    }

    async function hydrateFromIDB() {
      const todayKey = getLocalDateKey();
      const fromIDB = await loadStateFromIDB(todayKey);
      if (!active) return;

      let winningState = stateRef.current;
      if (fromIDB) {
        const rolled = applyDayRollover(fromIDB, todayKey);
        const shouldAdoptIDB =
          rolled.updatedAt > winningState.updatedAt ||
          (winningState.updatedAt === 0 &&
            (rolled.tasks.length > 0 ||
              rolled.archive.length > 0 ||
              rolled.staleTasks.length > 0));
        if (shouldAdoptIDB) {
          winningState = rolled;
          setState(rolled);
        }
      }

      hasHydratedIDBRef.current = true;
      void persistState(winningState);
      void checkExistingPush();
    }

    void hydrateFromIDB();

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(SW_CHANNEL_NAME);
      channel.onmessage = () => {
        void hydrateFromIDB();
      };
    }

    const onSwMessage = (event: MessageEvent) => {
      if (event.data?.type === 'STATE_UPDATED') {
        void hydrateFromIDB();
      }
    };
    navigator.serviceWorker?.addEventListener('message', onSwMessage);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        setNow(new Date());
        setPermission(getNotificationPermission());
        const todayKey = getLocalDateKey();
        updateState((prev) => applyDayRollover(prev, todayKey));
        void hydrateFromIDB();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      active = false;
      channel?.close();
      navigator.serviceWorker?.removeEventListener('message', onSwMessage);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [updateState]);

  // Clock tick (15s) + automatic midnight rollover + foreground reminder scheduler
  useEffect(() => {
    const checkDueReminders = async () => {
      const currentNow = new Date();
      setNow(currentNow);
      const todayKey = getLocalDateKey(currentNow);
      const current = stateRef.current;

      if (current.lastActiveDate !== todayKey) {
        updateState((prev) => applyDayRollover(prev, todayKey));
        return;
      }

      const nowMs = currentNow.getTime();
      const dueTask = current.tasks.find(
        (t) =>
          !t.completed &&
          t.dueAt !== null &&
          t.dueAt <= nowMs &&
          (t.notifiedAt === null || t.notifiedAt < t.dueAt),
      );

      if (!dueTask) return;

      const { notification, nextRecentIds } = generateCatchyNotification(
        dueTask.title,
        current.settings.tone,
        current.settings.recentTemplateIds,
      );

      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === dueTask.id ? { ...t, notifiedAt: nowMs } : t,
        ),
        settings: {
          ...prev.settings,
          recentTemplateIds: nextRecentIds,
        },
      }));

      // Cancel matching cloud cron job so foreground + background push don't double-notify
      if (current.settings.pushBackendUrl) {
        void cancelTaskOnPushBackend(current.settings.pushBackendUrl, dueTask.id);
      }

      await showTaskNotification(dueTask, notification);
      showToast(
        {
          title: notification.title,
          body: notification.body,
          taskId: dueTask.id,
        },
        12_000,
      );
    };

    const interval = window.setInterval(() => {
      void checkDueReminders();
    }, 10_000);

    return () => window.clearInterval(interval);
  }, [showToast, updateState]);

  // Built-in 1-tap focus timer countdown
  useEffect(() => {
    if (!activeTimer || activeTimer.paused) return;
    if (activeTimer.remainingSec <= 0) {
      const finishedTitle = activeTimer.taskTitle;
      const finishedId = activeTimer.taskId;
      setActiveTimer(null);
      playSoftTimerChime();
      triggerHaptic('alert');

      const { notification } = generateCatchyNotification(
        finishedTitle,
        stateRef.current.settings.tone,
        stateRef.current.settings.recentTemplateIds,
      );
      void showTaskNotification({ id: finishedId, title: finishedTitle }, notification);
      showToast(
        {
          title: 'Таймер вышел',
          body: notification.body,
          taskId: finishedId,
        },
        10_000,
      );
      return;
    }

    const id = window.setInterval(() => {
      setActiveTimer((prev) =>
        prev && !prev.paused
          ? { ...prev, remainingSec: Math.max(0, prev.remainingSec - 1) }
          : prev,
      );
    }, 1000);

    return () => window.clearInterval(id);
  }, [activeTimer, showToast]);

  const syncWithPushBackendIfConfigured = useCallback(async (task: Task) => {
    const { pushBackendUrl, vapidPublicKey, tone, recentTemplateIds } = stateRef.current.settings;
    if (!pushBackendUrl || !vapidPublicKey || !task.dueAt) return;
    try {
      const sub = await subscribeToWebPush(vapidPublicKey);
      if (!sub) return;
      const { notification } = generateCatchyNotification(task.title, tone, recentTemplateIds);
      const ok = await syncTaskToPushBackend(pushBackendUrl, sub, task, notification);
      if (ok) setPushConnected(true);
    } catch {
      // Non-blocking optional sync
    }
  }, []);

  const handleAddTask = useCallback(
    (title: string, dueAt: number | null) => {
      const todayKey = getLocalDateKey();
      const newTask: Task = {
        id: createTaskId(),
        title,
        dateKey: todayKey,
        dueAt,
        completed: false,
        completedAt: null,
        createdAt: Date.now(),
        notifiedAt: null,
      };

      updateState((prev) => ({
        ...prev,
        lastActiveDate: todayKey,
        tasks: [newTask, ...prev.tasks],
      }));

      if (dueAt) {
        void syncWithPushBackendIfConfigured(newTask);
      }
    },
    [syncWithPushBackendIfConfigured, updateState],
  );

  const handleToggleDone = useCallback(
    (id: string) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;
      const nextDone = !target.completed;
      triggerHaptic(nextDone ? 'complete' : 'tap');

      const updatedTask: Task = {
        ...target,
        completed: nextDone,
        completedAt: nextDone ? Date.now() : null,
      };

      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
      }));

      if (nextDone && stateRef.current.settings.pushBackendUrl) {
        void cancelTaskOnPushBackend(stateRef.current.settings.pushBackendUrl, id);
      } else if (!nextDone && updatedTask.dueAt && updatedTask.dueAt > Date.now()) {
        void syncWithPushBackendIfConfigured(updatedTask);
      }
      setExpandedTaskId((prev) => (prev === id ? null : prev));
    },
    [syncWithPushBackendIfConfigured, updateState],
  );

  const handleSnooze = useCallback(
    (id: string, minutes: number) => {
      const target = stateRef.current.tasks.find((t) => t.id === id);
      if (!target) return;

      triggerHaptic('snooze');
      const nextDue = snoozeDueTime(target.dueAt, minutes);
      const updatedTask: Task = { ...target, dueAt: nextDue, notifiedAt: null };

      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === id ? updatedTask : t)),
      }));

      showToast(
        {
          title: `Перенесено на ${formatTimeHM(nextDue)}`,
          body: updatedTask.title,
        },
        2800,
      );
      void syncWithPushBackendIfConfigured(updatedTask);
      setExpandedTaskId(null);
    },
    [showToast, syncWithPushBackendIfConfigured, updateState],
  );

  const handleDelete = useCallback(
    (id: string) => {
      triggerHaptic('delete');
      updateState((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
      }));
      if (stateRef.current.settings.pushBackendUrl) {
        void cancelTaskOnPushBackend(stateRef.current.settings.pushBackendUrl, id);
      }
      setExpandedTaskId((prev) => (prev === id ? null : prev));
      setActiveTimer((prev) => (prev?.taskId === id ? null : prev));
    },
    [updateState],
  );

  const handleExportICS = useCallback(
    (task: Task) => {
      triggerHaptic('tap');
      downloadTaskICS(task, stateRef.current.settings.tone);
      showToast({
        title: 'Событие .ics готово',
        body: 'Открой файл на iPhone, чтобы добавить системное напоминание в Календарь.',
      }, 4200);
      setExpandedTaskId(null);
    },
    [showToast],
  );

  const handleStartTimer = useCallback((task: Task, minutes: number) => {
    triggerHaptic('tap');
    setActiveTimer({
      taskId: task.id,
      taskTitle: task.title,
      remainingSec: minutes * 60,
      paused: false,
    });
    setExpandedTaskId(null);
  }, []);

  const handleCarryAllStale = useCallback(() => {
    triggerHaptic('complete');
    const todayKey = getLocalDateKey();
    updateState((prev) => carryStaleTasksToToday(prev, todayKey));
    showToast({ title: 'Задачи перенесены на сегодня' }, 2400);
  }, [showToast, updateState]);

  const handleDismissStale = useCallback(() => {
    triggerHaptic('tap');
    updateState((prev) => ({ ...prev, staleTasks: [] }));
  }, [updateState]);

  const handleChangeTone = useCallback(
    (tone: NotificationTone) => {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, tone },
      }));
    },
    [updateState],
  );

  const handleEnableNotifications = useCallback(async () => {
    const res = await requestNotificationPermission();
    setPermission(res);

    if (res === 'granted') {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, notificationsEnabled: true },
      }));
      triggerHaptic('complete');

      const { pushBackendUrl, vapidPublicKey, tone } = stateRef.current.settings;
      if (pushBackendUrl && vapidPublicKey) {
        try {
          const sub = await subscribeToWebPush(vapidPublicKey);
          if (sub) {
            const subRes = await fetch(`${pushBackendUrl.replace(/\/+$/, '')}/subscribe`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ subscription: sub.toJSON(), tone }),
            });
            if (subRes.ok) {
              setPushConnected(true);
            }
          }
        } catch {
          // Non-blocking fallback
        }
      }

      showToast({
        title: 'Уведомления включены',
        body: 'Фоновые напоминания с вибрацией и кнопками готовы к работе.',
      }, 3600);
    } else if (res === 'unsupported') {
      setSettingsOpen(false);
      setIosGuideOpen(true);
    } else {
      showToast({
        title: 'Уведомления не разрешены',
        body: 'Разреши их в настройках iPhone или используй кнопку «В календарь (.ics)».',
      }, 4800);
    }
  }, [showToast, updateState]);

  const handleTestNotification = useCallback(async () => {
    const sampleTask =
      stateRef.current.tasks.find((t) => !t.completed) ?? {
        id: 'preview-task',
        title: 'Разобрать 3 важных сообщения',
      };

    const { notification, nextRecentIds } = generateCatchyNotification(
      sampleTask.title,
      stateRef.current.settings.tone,
      stateRef.current.settings.recentTemplateIds,
    );

    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, recentTemplateIds: nextRecentIds },
    }));

    const result = await showTaskNotification(sampleTask, notification);

    showToast(
      {
        title: notification.title,
        body: notification.body,
        taskId: sampleTask.id === 'preview-task' ? undefined : sampleTask.id,
      },
      6500,
    );

    if (result.delivered === 'fallback' && permission === 'default') {
      setPermission(getNotificationPermission());
    }
  }, [permission, showToast, updateState]);

  const handleTestRemotePush = useCallback(async () => {
    const { pushBackendUrl, vapidPublicKey } = stateRef.current.settings;
    if (!pushBackendUrl || !vapidPublicKey) return;
    try {
      const sub = await subscribeToWebPush(vapidPublicKey);
      if (!sub) {
        showToast({
          title: 'Фоновый Push недоступен',
          body: 'На iPhone открой приложение с экрана «Домой».',
        });
        return;
      }
      const res = await sendTestRemotePush(pushBackendUrl, sub, 5);
      if (res.ok) {
        setPushConnected(true);
        triggerHaptic('complete');
        showToast({
          title: 'Запланировано через 5 сек',
          body: 'Можешь прямо сейчас свернуть приложение или заблокировать экран.',
        }, 5500);
      } else {
        showToast({
          title: 'Сервер не смог отправить Push',
          body: `Код ответа: ${res.status || 'нет сети'}. Попробуй ещё раз.`,
        });
      }
    } catch {
      showToast({
        title: 'Ошибка подключения к Push',
        body: 'Проверь интернет и разрешения уведомлений.',
      });
    }
  }, [showToast]);

  const handleSavePushConfig = useCallback(
    async (pushBackendUrl: string, vapidPublicKey: string) => {
      updateState((prev) => ({
        ...prev,
        settings: { ...prev.settings, pushBackendUrl, vapidPublicKey },
      }));

      if (!pushBackendUrl || !vapidPublicKey) {
        setPushConnected(false);
        showToast({ title: 'Настройки Push-сервера очищены' }, 2500);
        return;
      }

      try {
        const perm = await requestNotificationPermission();
        setPermission(perm);
        if (perm !== 'granted') {
          showToast({
            title: 'Нужно разрешение на уведомления',
            body: 'Сначала разреши уведомления, затем подключи Push-сервер.',
          });
          return;
        }

        const sub = await subscribeToWebPush(vapidPublicKey);
        if (!sub) {
          showToast({
            title: 'Push недоступен в этом браузере',
            body: 'На iPhone открой приложение с экрана «Домой».',
          });
          return;
        }

        const endpoint = `${pushBackendUrl.replace(/\/+$/, '')}/subscribe`;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub.toJSON(), tone: stateRef.current.settings.tone }),
        });

        if (res.ok) {
          setPushConnected(true);
          triggerHaptic('complete');
          showToast({
            title: 'Фоновые Push подключены',
            body: 'Задачи со временем теперь будут приходить даже при закрытом приложении.',
          });
        } else {
          showToast({
            title: 'Сервер ответил ошибкой',
            body: `HTTP ${res.status}. Проверь URL воркера и VAPID ключ.`,
          });
        }
      } catch {
        showToast({
          title: 'Не удалось связаться с сервером',
          body: 'Проверь адрес Push-сервера и доступ к сети.',
        });
      }
    },
    [showToast, updateState],
  );

  const handleCloseIosGuide = useCallback(() => {
    setIosGuideOpen(false);
    updateState((prev) => ({
      ...prev,
      settings: { ...prev.settings, iosGuideDismissed: true },
    }));
  }, [updateState]);

  const { activeTasks, completedTasks } = useMemo(() => {
    const active: Task[] = [];
    const done: Task[] = [];

    for (const t of state.tasks) {
      if (t.completed) done.push(t);
      else active.push(t);
    }

    // Active: timed tasks first sorted by earliest due time, then untimed newest-first
    active.sort((a, b) => {
      if (a.dueAt !== null && b.dueAt !== null) return a.dueAt - b.dueAt;
      if (a.dueAt !== null) return -1;
      if (b.dueAt !== null) return 1;
      return b.createdAt - a.createdAt;
    });

    done.sort((a, b) => (b.completedAt ?? 0) - (a.completedAt ?? 0));

    return { activeTasks: active, completedTasks: done };
  }, [state.tasks]);

  const totalCount = state.tasks.length;
  const completedCount = completedTasks.length;
  const allDone = totalCount > 0 && completedCount === totalCount;
  const nowMs = now.getTime();

  return (
    <div className="flex min-h-[100dvh] flex-col bg-[#08090C] text-[#F4F5F8]">
      <DayHeader
        total={totalCount}
        completed={completedCount}
        now={now}
        onOpenSettings={() => {
          triggerHaptic('tap');
          setSettingsOpen(true);
        }}
      />

      <main className="mx-auto flex w-full max-w-lg flex-1 flex-col pt-2 pb-[132px]">
        <RolloverBanner
          count={state.staleTasks.length}
          onCarryAll={handleCarryAllStale}
          onDismiss={handleDismissStale}
        />

        {activeTimer && (
          <FocusTimerPill
            taskTitle={activeTimer.taskTitle}
            remainingSec={activeTimer.remainingSec}
            paused={activeTimer.paused}
            onTogglePause={() =>
              setActiveTimer((prev) => (prev ? { ...prev, paused: !prev.paused } : null))
            }
            onAddFiveMin={() =>
              setActiveTimer((prev) =>
                prev ? { ...prev, remainingSec: prev.remainingSec + 300 } : null,
              )
            }
            onFinishTask={() => {
              const id = activeTimer.taskId;
              setActiveTimer(null);
              handleToggleDone(id);
            }}
            onClose={() => setActiveTimer(null)}
          />
        )}

        {totalCount === 0 ? (
          <section className="flex flex-1 flex-col items-start justify-center px-6 py-16">
            <h2 className="text-[24px] leading-[1.25] font-semibold tracking-[-0.02em] text-[#F4F5F8]">
              На сегодня пока пусто
            </h2>
            <p className="mt-2.5 max-w-[30ch] text-[15px] leading-[1.5] text-[#888E9F]">
              Добавь 2–3 главных дела внизу — и закрой их без лишнего шума.
            </p>
          </section>
        ) : (
          <section aria-label="Задачи на сегодня">
            {allDone && (
              <div className="mx-5 mb-2 flex items-center gap-2.5 rounded-[14px] bg-[#F5B000]/10 px-4 py-3 text-[#F5B000]">
                <CheckCheck className="h-5 w-5 shrink-0" />
                <p className="text-[14.5px] font-medium">
                  Все дела на сегодня закрыты. Можно спокойно выдохнуть.
                </p>
              </div>
            )}

            <ul>
              {activeTasks.map((task) => (
                <TaskRow
                  key={task.id}
                  task={task}
                  nowMs={nowMs}
                  isExpanded={expandedTaskId === task.id}
                  onExpandToggle={(id) =>
                    setExpandedTaskId((prev) => (prev === id ? null : id))
                  }
                  onToggleDone={handleToggleDone}
                  onSnooze={handleSnooze}
                  onDelete={handleDelete}
                  onExportICS={handleExportICS}
                  onStartTimer={handleStartTimer}
                />
              ))}
            </ul>

            {completedTasks.length > 0 && (
              <div className="mt-4">
                <p className="px-5 pb-1.5 text-[13px] font-medium text-[#60667A]">
                  Сделано сегодня
                </p>
                <ul>
                  {completedTasks.map((task) => (
                    <TaskRow
                      key={task.id}
                      task={task}
                      nowMs={nowMs}
                      isExpanded={expandedTaskId === task.id}
                      onExpandToggle={(id) =>
                        setExpandedTaskId((prev) => (prev === id ? null : id))
                      }
                      onToggleDone={handleToggleDone}
                      onSnooze={handleSnooze}
                      onDelete={handleDelete}
                      onExportICS={handleExportICS}
                      onStartTimer={handleStartTimer}
                    />
                  ))}
                </ul>
              </div>
            )}

            {activeTasks.length > 0 && (
              <p className="mt-6 px-5 text-[12.5px] text-[#555B6D]">
                Свайп вправо — готово. Свайп влево — перенос или удалить. Тап — таймер и календарь.
              </p>
            )}
          </section>
        )}
      </main>

      <QuickAddDock onAddTask={handleAddTask} />

      <SettingsSheet
        open={settingsOpen}
        settings={state.settings}
        permission={permission}
        archivedCount={state.archive.length}
        pushConnected={pushConnected}
        onClose={() => setSettingsOpen(false)}
        onChangeTone={handleChangeTone}
        onEnableNotifications={handleEnableNotifications}
        onTestNotification={handleTestNotification}
        onTestRemotePush={handleTestRemotePush}
        onOpenIosGuide={() => setIosGuideOpen(true)}
        onSavePushConfig={handleSavePushConfig}
      />

      <IosInstallGuide open={iosGuideOpen} onClose={handleCloseIosGuide} />

      <ToastBanner
        toast={toast}
        onDismiss={() => setToast(null)}
        onActionDone={handleToggleDone}
        onActionSnooze={handleSnooze}
      />
    </div>
  );
}

export default App;
