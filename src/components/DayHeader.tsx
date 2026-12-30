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
    <header className="sticky top-0 z-20 bg-[#08090C]/92 backdrop-blur-md pt-safe">
      <div className="mx-auto max-w-lg px-5 pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-[1.15] font-bold tracking-[-0.025em] text-[#F4F5F8]">
              {dateLabel}
            </h1>
            <p className="mt-1 text-[14px] font-normal text-[#888E9F] capitalize">
              {weekdayLabel}
            </p>
          </div>

          <div className="flex items-center gap-2 pt-0.5">
            {total > 0 && (
              <span
                className={`tabular-nums text-[14px] font-semibold transition-colors duration-300 ${
                  allDone ? 'text-[#F5B000]' : 'text-[#888E9F]'
                }`}
              >
                {allDone ? 'День закрыт' : `${completed} из ${total}`}
              </span>
            )}

            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Настройки уведомлений"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#888E9F] transition-colors active:bg-[#1B1E27] active:text-[#F4F5F8] hover:text-[#F4F5F8]"
            >
              <SlidersHorizontal className="h-5 w-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        {/* Signature precision progress ribbon */}
        <div
          className="mt-4 h-[4px] w-full overflow-hidden rounded-full bg-[#191C25]"
          role="progressbar"
          aria-valuenow={percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Прогресс дня"
        >
          <div
            className={`h-full rounded-full transition-[width,box-shadow] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              allDone
                ? 'bg-[#FFC52E] shadow-[0_0_14px_rgba(245,176,0,0.65)]'
                : 'bg-[#F5B000]'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>
      </div>
    </header>
  );
}
