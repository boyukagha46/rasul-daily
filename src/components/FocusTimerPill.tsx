import { Check, Pause, Play, X } from 'lucide-react';

interface FocusTimerPillProps {
  taskTitle: string;
  remainingSec: number;
  paused: boolean;
  onTogglePause: () => void;
  onAddFiveMin: () => void;
  onFinishTask: () => void;
  onClose: () => void;
}

export function FocusTimerPill({
  taskTitle,
  remainingSec,
  paused,
  onTogglePause,
  onAddFiveMin,
  onFinishTask,
  onClose,
}: FocusTimerPillProps) {
  const mins = Math.floor(remainingSec / 60);
  const secs = remainingSec % 60;
  const clock = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  return (
    <div
      className="mx-5 mb-3 flex items-center justify-between gap-3 rounded-[16px] border px-3.5 py-2.5"
      style={{
        borderColor: 'var(--accent-border)',
        backgroundColor: 'var(--accent-soft)',
      }}
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="tabular-nums text-[18px] font-bold text-[var(--accent)]">{clock}</span>
          <span className="truncate text-[13.5px] font-medium text-[var(--ink-primary)]">
            {taskTitle}
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={onAddFiveMin}
          className="h-8 rounded-full bg-[var(--bg-surface)] px-2.5 text-[12px] font-semibold text-[var(--accent)] active:opacity-80"
        >
          +5м
        </button>
        <button
          type="button"
          onClick={onTogglePause}
          aria-label={paused ? 'Продолжить таймер' : 'Пауза'}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--bg-surface)] text-[var(--ink-primary)]"
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
        <button
          type="button"
          onClick={onFinishTask}
          aria-label="Завершить задачу"
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-ink)]"
        >
          <Check className="h-4 w-4" strokeWidth={2.5} />
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрыть таймер"
          className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--ink-secondary)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
