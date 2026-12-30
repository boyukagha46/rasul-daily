import { useRef, useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { addMinutesFromNow, formatTimeHM, parseTodayTimeHM } from '../lib/date';
import { triggerHaptic } from '../lib/haptics';

interface QuickAddDockProps {
  onAddTask: (title: string, dueAt: number | null) => void;
}

type TimePreset = 'none' | '15m' | '30m' | '60m' | 'evening' | 'custom';

function getDefaultCustomHM(): string {
  const d = new Date(Date.now() + 45 * 60_000);
  const roundedMin = Math.ceil(d.getMinutes() / 5) * 5;
  d.setMinutes(roundedMin, 0, 0);
  return formatTimeHM(d.getTime());
}

export function QuickAddDock({ onAddTask }: QuickAddDockProps) {
  const [title, setTitle] = useState('');
  const [preset, setPreset] = useState<TimePreset>('none');
  const [customHM, setCustomHM] = useState(() => getDefaultCustomHM());
  const [showTimeBar, setShowTimeBar] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);

  const eveningTarget = (() => {
    const now = new Date();
    const target20 = parseTodayTimeHM('20:00', now);
    if (target20 && target20 > now.getTime() + 20 * 60_000) {
      return { dueAt: target20, label: '20:00' };
    }
    const fallback = addMinutesFromNow(90, now.getTime());
    return { dueAt: fallback, label: formatTimeHM(fallback) };
  })();

  function resolveDueAt(): number | null {
    const now = new Date();
    switch (preset) {
      case '15m':
        return addMinutesFromNow(15, now.getTime());
      case '30m':
        return addMinutesFromNow(30, now.getTime());
      case '60m':
        return addMinutesFromNow(60, now.getTime());
      case 'evening':
        return eveningTarget.dueAt;
      case 'custom':
        return parseTodayTimeHM(customHM, now);
      default:
        return null;
    }
  }

  function activePresetLabel(): string | null {
    switch (preset) {
      case '15m':
        return '+15м';
      case '30m':
        return '+30м';
      case '60m':
        return '+1ч';
      case 'evening':
        return eveningTarget.label;
      case 'custom':
        return customHM;
      default:
        return null;
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      setShowTimeBar(true);
      return;
    }

    onAddTask(trimmed, resolveDueAt());
    triggerHaptic('tap');
    setTitle('');
    setPreset('none');
    setShowTimeBar(false);
    inputRef.current?.blur();
  }

  const chosenLabel = activePresetLabel();

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--border-hairline)] backdrop-blur-xl pb-safe"
      style={{ backgroundColor: 'var(--bg-dock)' }}
    >
      <div className="mx-auto max-w-lg px-4 pt-3">
        {/* 1-tap quick time presets */}
        {showTimeBar && (
          <div className="no-scrollbar mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {(
              [
                { id: 'none', label: 'Без времени' },
                { id: '15m', label: '+15 мин' },
                { id: '30m', label: '+30 мин' },
                { id: '60m', label: '+1 час' },
                { id: 'evening', label: eveningTarget.label },
              ] as Array<{ id: TimePreset; label: string }>
            ).map((chip) => {
              const active = preset === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    triggerHaptic('tap');
                    setPreset(chip.id);
                  }}
                  className={`h-8 shrink-0 rounded-full px-3 text-[13px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--bg-raised)] text-[var(--ink-secondary)] active:bg-[var(--bg-raised-hover)]'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}

            <label
              className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[13px] font-medium transition-colors ${
                preset === 'custom'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[var(--bg-raised)] text-[var(--ink-secondary)]'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              <input
                ref={timeInputRef}
                type="time"
                value={customHM}
                onFocus={() => setPreset('custom')}
                onChange={(e) => {
                  if (e.target.value) {
                    setCustomHM(e.target.value);
                    setPreset('custom');
                  }
                }}
                aria-label="Выбрать точное время"
                className="w-[54px] bg-transparent text-[13px] font-semibold outline-none tabular-nums"
              />
            </label>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
          <div className="flex min-h-[48px] flex-1 items-center gap-2 rounded-[16px] border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 focus-within:border-[var(--accent)]">
            <input
              ref={inputRef}
              type="text"
              value={title}
              onFocus={() => setShowTimeBar(true)}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Добавить дело на сегодня"
              enterKeyHint="done"
              maxLength={140}
              className="w-full bg-transparent py-2.5 text-[16px] text-[var(--ink-primary)] placeholder-[var(--ink-muted)] outline-none"
            />

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                triggerHaptic('tap');
                setShowTimeBar((v) => !v);
              }}
              aria-label="Выбрать время напоминания"
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full px-2.5 text-[12.5px] font-semibold transition-colors"
              style={
                chosenLabel
                  ? { backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }
                  : { color: 'var(--ink-secondary)' }
              }
            >
              <Clock className="h-3.5 w-3.5" />
              {chosenLabel && <span className="tabular-nums">{chosenLabel}</span>}
            </button>
          </div>

          <button
            type="submit"
            aria-label="Добавить задачу"
            className="flex h-[48px] w-[48px] shrink-0 items-center justify-center rounded-[16px] bg-[var(--accent)] text-[var(--accent-ink)] transition-transform active:scale-95"
          >
            <Plus className="h-6 w-6" strokeWidth={2.5} />
          </button>
        </form>

        {showTimeBar && preset !== 'none' && (
          <p className="mt-1.5 px-1 text-[12px] text-[var(--ink-secondary)] tabular-nums">
            Напомню в {formatTimeHM(resolveDueAt() ?? Date.now())}
          </p>
        )}
      </div>
    </div>
  );
}
