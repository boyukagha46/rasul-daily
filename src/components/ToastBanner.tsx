import { X } from 'lucide-react';

export interface ToastNotification {
  id: string;
  title: string;
  body?: string;
  taskId?: string;
}

interface ToastBannerProps {
  toast: ToastNotification | null;
  onDismiss: () => void;
  onActionDone?: (taskId: string) => void;
  onActionSnooze?: (taskId: string, minutes: number) => void;
}

export function ToastBanner({
  toast,
  onDismiss,
  onActionDone,
  onActionSnooze,
}: ToastBannerProps) {
  if (!toast) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 top-safe z-50 px-4">
      <div className="pointer-events-auto mx-auto max-w-lg rounded-[18px] border border-[var(--border-strong)] bg-[var(--bg-surface)]/96 p-3.5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] backdrop-blur-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-[var(--accent)]">{toast.title}</p>
            {toast.body && (
              <p className="mt-1 text-[13.5px] leading-[1.4] text-[var(--ink-primary)]">
                {toast.body}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Скрыть уведомление"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[var(--ink-secondary)] active:bg-[var(--bg-raised)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {toast.taskId && onActionDone && onActionSnooze && (
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onActionDone(toast.taskId!);
                onDismiss();
              }}
              className="h-9 flex-1 rounded-[11px] bg-[var(--accent)] text-[13.5px] font-semibold text-[var(--accent-ink)] active:scale-[0.98]"
            >
              Сделал
            </button>
            <button
              type="button"
              onClick={() => {
                onActionSnooze(toast.taskId!, 15);
                onDismiss();
              }}
              className="h-9 flex-1 rounded-[11px] bg-[var(--bg-raised)] text-[13.5px] font-medium text-[var(--ink-primary)] active:bg-[var(--bg-raised-hover)]"
            >
              Через 15 мин
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
