import { useRef, useState } from 'react';
import { CalendarPlus, Clock, Timer, Trash2 } from 'lucide-react';
import type { Task } from '../types';
import { formatRelativeDue } from '../lib/date';
import { triggerHaptic } from '../lib/haptics';

interface TaskRowProps {
  task: Task;
  nowMs: number;
  isExpanded: boolean;
  onExpandToggle: (id: string) => void;
  onToggleDone: (id: string) => void;
  onSnooze: (id: string, minutes: number) => void;
  onDelete: (id: string) => void;
  onExportICS: (task: Task) => void;
  onStartTimer: (task: Task, minutes: number) => void;
}

const SWIPE_COMPLETE_THRESHOLD = 72;
const SWIPE_REVEAL_WIDTH = 168;
const SWIPE_DELETE_THRESHOLD = 195;

export function TaskRow({
  task,
  nowMs,
  isExpanded,
  onExpandToggle,
  onToggleDone,
  onSnooze,
  onDelete,
  onExportICS,
  onStartTimer,
}: TaskRowProps) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [actionsOpen, setActionsOpen] = useState(false);

  const startRef = useRef<{ x: number; y: number; baseOffset: number; locked: 'x' | 'y' | null } | null>(
    null,
  );
  const didSwipeRef = useRef(false);

  const dueInfo = task.dueAt && !task.completed ? formatRelativeDue(task.dueAt, nowMs) : null;

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    startRef.current = {
      x: e.clientX,
      y: e.clientY,
      baseOffset: actionsOpen ? -SWIPE_REVEAL_WIDTH : 0,
      locked: null,
    };
    didSwipeRef.current = false;
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const start = startRef.current;
    if (!start) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (!start.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      start.locked = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (start.locked === 'x') {
        setIsDragging(true);
        didSwipeRef.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }
    }

    if (start.locked !== 'x') return;

    let next = start.baseOffset + dx;
    // Soft resistance beyond limits
    if (next > 110) next = 110 + (next - 110) * 0.25;
    if (next < -230) next = -230 + (next + 230) * 0.25;
    setOffsetX(next);
  }

  function handlePointerEnd() {
    const start = startRef.current;
    startRef.current = null;
    if (!start || start.locked !== 'x') return;

    setIsDragging(false);

    if (offsetX >= SWIPE_COMPLETE_THRESHOLD) {
      setOffsetX(0);
      setActionsOpen(false);
      onToggleDone(task.id);
      return;
    }

    if (offsetX <= -SWIPE_DELETE_THRESHOLD) {
      setOffsetX(0);
      setActionsOpen(false);
      onDelete(task.id);
      return;
    }

    if (offsetX <= -64) {
      setOffsetX(-SWIPE_REVEAL_WIDTH);
      setActionsOpen(true);
      triggerHaptic('tap');
      return;
    }

    setOffsetX(0);
    setActionsOpen(false);
  }

  function closeSwipe() {
    setOffsetX(0);
    setActionsOpen(false);
  }

  function handleRowTap() {
    if (didSwipeRef.current) {
      didSwipeRef.current = false;
      return;
    }
    if (actionsOpen) {
      closeSwipe();
      return;
    }
    triggerHaptic('tap');
    onExpandToggle(task.id);
  }

  const rightSwipeProgress = Math.min(1, Math.max(0, offsetX / SWIPE_COMPLETE_THRESHOLD));
  const willDeleteOnRelease = offsetX <= -SWIPE_DELETE_THRESHOLD;

  return (
    <li className="relative overflow-hidden border-b border-[#181B24]">
      {/* Swipe Right Reveal: Complete */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-5 transition-colors"
        style={{
          width: Math.max(0, offsetX + 24),
          backgroundColor:
            rightSwipeProgress >= 1 ? 'rgba(245, 176, 0, 0.22)' : 'rgba(245, 176, 0, 0.10)',
          opacity: offsetX > 6 ? 1 : 0,
        }}
      >
        <span className="text-[14px] font-semibold text-[#F5B000] whitespace-nowrap">
          {task.completed ? 'Вернуть' : 'Готово'}
        </span>
      </div>

      {/* Swipe Left Reveal: Snooze +15 / +30 / Delete */}
      <div
        aria-hidden={!actionsOpen && offsetX >= -10}
        className="absolute inset-y-0 right-0 flex items-stretch"
        style={{ opacity: offsetX < -8 ? 1 : 0 }}
      >
        {!willDeleteOnRelease && (
          <>
            <button
              type="button"
              onClick={() => {
                closeSwipe();
                onSnooze(task.id, 15);
              }}
              className="flex w-[56px] flex-col items-center justify-center bg-[#232018] text-[13px] font-semibold text-[#F5B000] active:bg-[#312B1C]"
            >
              +15м
            </button>
            <button
              type="button"
              onClick={() => {
                closeSwipe();
                onSnooze(task.id, 30);
              }}
              className="flex w-[56px] flex-col items-center justify-center bg-[#1B1E28] text-[13px] font-semibold text-[#C9CEDB] active:bg-[#262B38]"
            >
              +30м
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => {
            closeSwipe();
            onDelete(task.id);
          }}
          aria-label="Удалить задачу"
          className={`flex items-center justify-center bg-[#E5484D] text-white active:bg-[#C9363B] ${
            willDeleteOnRelease ? 'w-[220px] gap-2 px-5 font-semibold text-[14px]' : 'w-[56px]'
          }`}
        >
          <Trash2 className="h-4 w-4" strokeWidth={2} />
          {willDeleteOnRelease && <span>Удалить</span>}
        </button>
      </div>

      {/* Foreground interactive task content */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        style={{
          transform: `translate3d(${offsetX}px, 0, 0)`,
          transition: isDragging ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
          touchAction: 'pan-y',
        }}
        className="relative z-10 bg-[#08090C] select-none"
      >
        <div className="flex min-h-[64px] items-center gap-3 px-5 py-3.5">
          {/* Tactile check target (44px accessible hit box) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              closeSwipe();
              onToggleDone(task.id);
            }}
            aria-label={task.completed ? 'Отметить невыполненной' : 'Отметить выполненной'}
            className="-ml-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          >
            <span
              className={`flex h-[24px] w-[24px] items-center justify-center rounded-[8px] border transition-colors duration-200 ${
                task.completed
                  ? 'animate-pop border-[#F5B000] bg-[#F5B000]'
                  : 'border-[#393F50] bg-transparent hover:border-[#F5B000]/70'
              }`}
            >
              {task.completed && (
                <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                  <path
                    d="M3.2 8.4L6.5 11.6L12.8 4.6"
                    stroke="#08090C"
                    strokeWidth="2.3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="animate-check-draw"
                  />
                </svg>
              )}
            </span>
          </button>

          {/* Task title & time */}
          <button
            type="button"
            onClick={handleRowTap}
            className="flex min-w-0 flex-1 items-center justify-between gap-3 text-left"
          >
            <span
              data-done={task.completed ? 'true' : 'false'}
              className={`task-strike break-words text-[17px] leading-[1.35] font-medium ${
                task.completed ? 'text-[#5C6275]' : 'text-[#F4F5F8]'
              }`}
            >
              {task.title}
            </span>

            {dueInfo && (
              <span
                className={`tabular-nums shrink-0 rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${
                  dueInfo.isOverdue
                    ? 'bg-[#F5B000]/16 text-[#FFC52E]'
                    : dueInfo.isSoon
                      ? 'bg-[#F5B000]/12 text-[#F5B000]'
                      : 'bg-[#151821] text-[#989FB2]'
                }`}
              >
                {dueInfo.label}
              </span>
            )}
          </button>
        </div>

        {/* Compact inline quick-action tray on tap (zero modals) */}
        {isExpanded && (
          <div className="flex flex-wrap items-center gap-2 px-5 pb-3.5 pl-[58px]">
            {!task.completed && (
              <>
                <button
                  type="button"
                  onClick={() => onSnooze(task.id, 15)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#151821] px-3 text-[13px] font-medium text-[#E3E6EE] active:bg-[#222634]"
                >
                  <Clock className="h-3.5 w-3.5 text-[#F5B000]" />
                  +15 мин
                </button>
                <button
                  type="button"
                  onClick={() => onSnooze(task.id, 30)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#151821] px-3 text-[13px] font-medium text-[#E3E6EE] active:bg-[#222634]"
                >
                  +30 мин
                </button>
                <button
                  type="button"
                  onClick={() => onStartTimer(task, 15)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#151821] px-3 text-[13px] font-medium text-[#E3E6EE] active:bg-[#222634]"
                >
                  <Timer className="h-3.5 w-3.5 text-[#F5B000]" />
                  Таймер 15м
                </button>
                <button
                  type="button"
                  onClick={() => onExportICS(task)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#151821] px-3 text-[13px] font-medium text-[#E3E6EE] active:bg-[#222634]"
                >
                  <CalendarPlus className="h-3.5 w-3.5 text-[#F5B000]" />
                  В календарь (.ics)
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onDelete(task.id)}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#241417] px-3 text-[13px] font-medium text-[#F07075] active:bg-[#341A1F]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Удалить
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
