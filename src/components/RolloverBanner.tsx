import { RotateCcw, X } from 'lucide-react';
import { pluralizeTasksRu } from '../lib/date';

interface RolloverBannerProps {
  count: number;
  onCarryAll: () => void;
  onDismiss: () => void;
}

export function RolloverBanner({ count, onCarryAll, onDismiss }: RolloverBannerProps) {
  if (count <= 0) return null;

  return (
    <div className="mx-5 mb-3 flex items-center justify-between gap-3 rounded-[14px] border border-[var(--border-strong)] border-l-[3px] border-l-[var(--accent)] bg-[var(--bg-surface)] px-3.5 py-3">
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-[var(--ink-primary)]">
          С прошлых дней осталось {pluralizeTasksRu(count)}
        </p>
        <p className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">
          Выполненные уже убраны в архив
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onCarryAll}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-95"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={2.3} />
          На сегодня
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Скрыть прошлые задачи"
          className="flex h-9 w-9 items-center justify-center rounded-full text-[var(--ink-secondary)] active:bg-[var(--bg-raised)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
