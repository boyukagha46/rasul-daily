import { SlidersHorizontal } from 'lucide-react';
import { formatHeaderDate } from '../lib/date';

interface DayHeaderProps {
  total: number;
  completed: number;
  now: Date;
  onOpenSettings: () => void;
}

export function DayHeader({ total, completed, now, onOpenSettings }: DayHeaderProps) {
  const { dateLabel, weekdayLabel } = formatHeaderDate(now);
  const ratio = total > 0 ? completed / total : 0;
  const percent = Math.round(ratio * 100);
  const allDone = total > 0 && completed === total;

  return (
    <header
      className="sticky top-0 z-20 backdrop-blur-md pt-safe"
      style={{ backgroundColor: 'var(--bg-header)' }}
    >
      <div className="mx-auto max-w-lg px-5 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[var(--ink-primary)]">
              {dateLabel}
            </h1>
            <p className="mt-1 text-[14px] font-normal text-[var(--ink-secondary)] capitalize">
              {weekdayLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            {total > 0 && (
              <span
                className="tabular-nums text-[14px] font-semibold transition-colors duration-300"
                style={{ color: allDone ? 'var(--accent)' : 'var(--ink-secondary)' }}
              >
                {allDone ? 'День закрыт' : `${completed} из ${total}`}
              </span>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Настройки"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)] active:bg-[var(--bg-raised)]"
            >
              <SlidersHorizontal className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        {/* Signature precision progress ribbon */}
        <div
          className="mt-4 h-[4px] w-full overflow-hidden rounded-full bg-[var(--bg-raised)]"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Прогресс дня"
        >
          <div
            className="h-full rounded-full transition-[width,box-shadow,background-color] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{
              width: `${percent}%`,
              backgroundColor: allDone ? 'var(--accent-bright)' : 'var(--accent)',
              boxShadow: allDone ? '0 0 14px var(--accent-glow)' : 'none',
            }}
          />
        </div>
      </div>
    </header>
  );
}
