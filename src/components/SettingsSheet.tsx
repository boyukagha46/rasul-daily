import { useState } from 'react';
import { Bell, BellRing, Send, Smartphone, X } from 'lucide-react';
import {
  TONE_LABELS,
  type AppSettings,
  type NotificationTone,
} from '../types';
import { APP_THEMES, type ThemeId } from '../lib/themes';
import type { NotificationPermissionState } from '../lib/swClient';
import { triggerHaptic } from '../lib/haptics';

interface SettingsSheetProps {
  open: boolean;
  settings: AppSettings;
  permission: NotificationPermissionState;
  archivedCount: number;
  pushConnected: boolean;
  onClose: () => void;
  onChangeTheme: (theme: ThemeId) => void;
  onChangeTone: (tone: NotificationTone) => void;
  onEnableNotifications: () => Promise<void>;
  onTestNotification: () => Promise<void>;
  onTestRemotePush: () => Promise<void>;
  onOpenIosGuide: () => void;
}

const TONES: NotificationTone[] = ['calm', 'humor', 'challenge'];

export function SettingsSheet({
  open,
  settings,
  permission,
  archivedCount,
  pushConnected,
  onClose,
  onChangeTheme,
  onChangeTone,
  onEnableNotifications,
  onTestNotification,
  onTestRemotePush,
  onOpenIosGuide,
}: SettingsSheetProps) {
  const [testingRemote, setTestingRemote] = useState(false);

  if (!open) return null;

  const permLabel =
    permission === 'granted'
      ? pushConnected
        ? 'Фоновые уведомления активны'
        : 'Разрешены'
      : permission === 'denied'
        ? 'Заблокированы в настройках телефона'
        : permission === 'unsupported'
          ? 'Открой с экрана «Домой» на iPhone'
          : 'Ещё не включены';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center backdrop-blur-xs"
      style={{ backgroundColor: 'var(--scrim)' }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройки"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up no-scrollbar max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] border-t border-[var(--border-strong)] bg-[var(--bg-sheet)] px-5 pt-3 pb-safe"
      >
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--border-strong)]" />

        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-[var(--ink-primary)]">Настройки</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[var(--bg-raised)] text-[var(--ink-secondary)]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Theme & Color Picker */}
        <section className="mb-6">
          <p className="mb-2.5 text-[14px] font-medium text-[var(--ink-secondary)]">
            Тема и цвет
          </p>
          <div className="grid grid-cols-4 gap-2">
            {APP_THEMES.map((theme) => {
              const selected = settings.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onChangeTheme(theme.id);
                  }}
                  aria-pressed={selected}
                  className="flex flex-col items-center gap-2 rounded-[14px] border px-2 py-2.5 transition-colors"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  }}
                >
                  <svg
                    viewBox="0 0 36 36"
                    className="h-8 w-8 shrink-0"
                    aria-hidden="true"
                  >
                    <defs>
                      <clipPath id={`swatch-${theme.id}`}>
                        <circle cx="18" cy="18" r="16" />
                      </clipPath>
                    </defs>
                    <g clipPath={`url(#swatch-${theme.id})`}>
                      <rect x="0" y="0" width="36" height="36" fill={theme.swatchBg} />
                      <polygon points="36,0 36,36 0,36" fill={theme.swatchAccent} />
                    </g>
                    <circle
                      cx="18"
                      cy="18"
                      r="16"
                      fill="none"
                      stroke={selected ? theme.swatchAccent : 'rgba(128,128,128,0.28)'}
                      strokeWidth={selected ? '2' : '1'}
                    />
                  </svg>
                  <span
                    className="text-[12px] font-medium leading-none"
                    style={{
                      color: selected ? 'var(--ink-primary)' : 'var(--ink-secondary)',
                    }}
                  >
                    {theme.name}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Tone selector */}
        <section className="mb-6">
          <p className="mb-2.5 text-[14px] font-medium text-[var(--ink-secondary)]">
            Тон уведомлений
          </p>
          <div className="space-y-2">
            {TONES.map((tone) => {
              const selected = settings.tone === tone;
              const meta = TONE_LABELS[tone];
              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => {
                    triggerHaptic('tap');
                    onChangeTone(tone);
                  }}
                  className="flex w-full items-center justify-between rounded-[14px] border px-4 py-3 text-left transition-colors"
                  style={{
                    borderColor: selected ? 'var(--accent)' : 'var(--border-hairline)',
                    backgroundColor: selected ? 'var(--accent-soft)' : 'var(--bg-surface)',
                  }}
                >
                  <div>
                    <div className="text-[15.5px] font-semibold text-[var(--ink-primary)]">
                      {meta.name}
                    </div>
                    <div className="mt-0.5 text-[13px] text-[var(--ink-secondary)]">
                      {meta.hint}
                    </div>
                  </div>
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border"
                    style={{
                      borderColor: selected ? 'var(--accent)' : 'var(--border-strong)',
                      backgroundColor: selected ? 'var(--accent)' : 'transparent',
                    }}
                  >
                    {selected && (
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: 'var(--accent-ink)' }}
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onTestNotification}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--bg-raised)] text-[14.5px] font-semibold text-[var(--accent)] active:bg-[var(--bg-raised-hover)]"
          >
            <BellRing className="h-4 w-4" />
            Проверить уведомление сейчас
          </button>

          {permission === 'granted' && Boolean(settings.pushBackendUrl && settings.vapidPublicKey) && (
            <button
              type="button"
              disabled={testingRemote}
              onClick={async () => {
                setTestingRemote(true);
                try {
                  await onTestRemotePush();
                } finally {
                  setTestingRemote(false);
                }
              }}
              className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[13.5px] font-medium text-[var(--ink-primary)] active:bg-[var(--bg-raised)] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 text-[var(--accent)]" />
              {testingRemote ? 'Отправляем…' : 'Тест фонового Push (через 5 сек)'}
            </button>
          )}
        </section>

        {/* System notifications & iPhone install guide */}
        <section className="mb-5 space-y-2.5">
          <div className="flex items-center justify-between rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3">
            <div>
              <div className="text-[15px] font-medium text-[var(--ink-primary)]">
                Уведомления
              </div>
              <div className="mt-0.5 text-[12.5px] text-[var(--ink-secondary)]">{permLabel}</div>
            </div>

            {permission !== 'granted' ? (
              <button
                type="button"
                onClick={onEnableNotifications}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 text-[13px] font-semibold text-[var(--accent-ink)] active:scale-95"
              >
                <Bell className="h-3.5 w-3.5" />
                Включить
              </button>
            ) : (
              <span
                className="rounded-full px-3 py-1 text-[12.5px] font-semibold text-[var(--accent)]"
                style={{ backgroundColor: 'var(--accent-soft)' }}
              >
                Активно
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenIosGuide();
            }}
            className="flex w-full items-center justify-between rounded-[14px] border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-left active:bg-[var(--bg-raised)]"
          >
            <div className="flex items-center gap-3">
              <Smartphone className="h-4.5 w-4.5 text-[var(--accent)]" />
              <div>
                <div className="text-[15px] font-medium text-[var(--ink-primary)]">
                  Установка на iPhone и тихая вибрация
                </div>
                <div className="text-[12.5px] text-[var(--ink-secondary)]">
                  Инструкция на 30 секунд
                </div>
              </div>
            </div>
          </button>
        </section>

        <p className="pb-2 text-center text-[12.5px] text-[var(--ink-muted)] tabular-nums">
          Выполнено в архиве прошлых дней: {archivedCount}
        </p>
      </div>
    </div>
  );
}
