import { useEffect, useState } from 'react';
import { Bell, BellRing, ChevronDown, Send, Smartphone, X } from 'lucide-react';
import {
  TONE_LABELS,
  type AppSettings,
  type NotificationTone,
} from '../types';
import type { NotificationPermissionState } from '../lib/swClient';
import { triggerHaptic } from '../lib/haptics';

interface SettingsSheetProps {
  open: boolean;
  settings: AppSettings;
  permission: NotificationPermissionState;
  archivedCount: number;
  pushConnected: boolean;
  onClose: () => void;
  onChangeTone: (tone: NotificationTone) => void;
  onEnableNotifications: () => Promise<void>;
  onTestNotification: () => Promise<void>;
  onTestRemotePush: () => Promise<void>;
  onOpenIosGuide: () => void;
  onSavePushConfig: (backendUrl: string, vapidPublicKey: string) => Promise<void>;
}

const TONES: NotificationTone[] = ['calm', 'humor', 'challenge'];

export function SettingsSheet({
  open,
  settings,
  permission,
  archivedCount,
  pushConnected,
  onClose,
  onChangeTone,
  onEnableNotifications,
  onTestNotification,
  onTestRemotePush,
  onOpenIosGuide,
  onSavePushConfig,
}: SettingsSheetProps) {
  const [showPushAdvanced, setShowPushAdvanced] = useState(false);
  const [backendUrl, setBackendUrl] = useState(settings.pushBackendUrl);
  const [vapidKey, setVapidKey] = useState(settings.vapidPublicKey);
  const [savingPush, setSavingPush] = useState(false);
  const [testingRemote, setTestingRemote] = useState(false);

  useEffect(() => {
    if (open) {
      setBackendUrl(settings.pushBackendUrl);
      setVapidKey(settings.vapidPublicKey);
    }
  }, [open, settings.pushBackendUrl, settings.vapidPublicKey]);

  if (!open) return null;

  const permLabel =
    permission === 'granted'
      ? 'Разрешены'
      : permission === 'denied'
        ? 'Заблокированы в системе'
        : permission === 'unsupported'
          ? 'Нужен экран «Домой» на iPhone'
          : 'Ещё не включены';

  async function handleSavePush(e: React.FormEvent) {
    e.preventDefault();
    setSavingPush(true);
    try {
      await onSavePushConfig(backendUrl.trim(), vapidKey.trim());
    } finally {
      setSavingPush(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Настройки"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] border-t border-[#232735] bg-[#101218] px-5 pt-3 pb-safe"
      >
        {/* Drag handle */}
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#2B3040]" />

        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[20px] font-bold text-[#F4F5F8]">Настройки</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#191D27] text-[#9EA4B5]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Tone selector */}
        <section className="mb-6">
          <p className="mb-2.5 text-[14px] font-medium text-[#A4AAB9]">Тон уведомлений</p>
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
                  className={`flex w-full items-center justify-between rounded-[14px] border px-4 py-3 text-left transition-colors ${
                    selected
                      ? 'border-[#F5B000] bg-[#F5B000]/10'
                      : 'border-[#1E222E] bg-[#151821] active:bg-[#1D212D]'
                  }`}
                >
                  <div>
                    <div className="text-[15.5px] font-semibold text-[#F4F5F8]">{meta.name}</div>
                    <div className="mt-0.5 text-[13px] text-[#888E9F]">{meta.hint}</div>
                  </div>
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                      selected ? 'border-[#F5B000] bg-[#F5B000]' : 'border-[#3C4254]'
                    }`}
                  >
                    {selected && <span className="h-2 w-2 rounded-full bg-[#08090C]" />}
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onTestNotification}
            className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-[14px] bg-[#1A1E29] text-[14.5px] font-semibold text-[#F5B000] active:bg-[#242938]"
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
              className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-[14px] border border-[#242938] bg-[#131620] text-[13.5px] font-medium text-[#D8DCE8] active:bg-[#1E2331] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5 text-[#F5B000]" />
              {testingRemote ? 'Отправляем…' : 'Тест фонового Push (через 5 сек)'}
            </button>
          )}
        </section>

        {/* System notifications & iPhone install guide */}
        <section className="mb-5 space-y-2.5">
          <div className="flex items-center justify-between rounded-[14px] border border-[#1E222E] bg-[#151821] px-4 py-3">
            <div>
              <div className="text-[15px] font-medium text-[#F4F5F8]">Системные уведомления</div>
              <div className="mt-0.5 text-[12.5px] text-[#888E9F]">{permLabel}</div>
            </div>

            {permission !== 'granted' ? (
              <button
                type="button"
                onClick={onEnableNotifications}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#F5B000] px-3.5 text-[13px] font-semibold text-[#08090C] active:scale-95"
              >
                <Bell className="h-3.5 w-3.5" />
                Включить
              </button>
            ) : (
              <span className="rounded-full bg-[#F5B000]/14 px-3 py-1 text-[12.5px] font-semibold text-[#F5B000]">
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
            className="flex w-full items-center justify-between rounded-[14px] border border-[#1E222E] bg-[#151821] px-4 py-3 text-left active:bg-[#1D212D]"
          >
            <div className="flex items-center gap-3">
              <Smartphone className="h-4.5 w-4.5 text-[#F5B000]" />
              <div>
                <div className="text-[15px] font-medium text-[#F4F5F8]">
                  Установка на iPhone и тихая вибрация
                </div>
                <div className="text-[12.5px] text-[#888E9F]">
                  Инструкция на 30 секунд
                </div>
              </div>
            </div>
          </button>
        </section>

        {/* Optional Push Backend configuration (collapsed by default) */}
        <section className="mb-5 rounded-[14px] border border-[#1E222E] bg-[#141720]">
          <button
            type="button"
            onClick={() => setShowPushAdvanced((v) => !v)}
            className="flex w-full items-center justify-between px-4 py-3 text-left"
          >
            <div>
              <div className="text-[14.5px] font-medium text-[#E4E7F0]">
                Фоновый Push-сервер {pushConnected ? '(подключён)' : '(опционально)'}
              </div>
              <div className="text-[12px] text-[#7D8396]">
                Для доставки уведомлений при закрытом приложении
              </div>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-[#888E9F] transition-transform ${
                showPushAdvanced ? 'rotate-180' : ''
              }`}
            />
          </button>

          {showPushAdvanced && (
            <form onSubmit={handleSavePush} className="space-y-2.5 border-t border-[#1E222E] p-4">
              <input
                type="url"
                value={backendUrl}
                onChange={(e) => setBackendUrl(e.target.value)}
                placeholder="https://your-worker.workers.dev"
                className="h-10 w-full rounded-[10px] border border-[#252A38] bg-[#0D0F15] px-3 text-[13.5px] text-[#F4F5F8] placeholder-[#61677A] outline-none focus:border-[#F5B000]"
              />
              <input
                type="text"
                value={vapidKey}
                onChange={(e) => setVapidKey(e.target.value)}
                placeholder="VAPID Public Key (Base64URL)"
                className="h-10 w-full rounded-[10px] border border-[#252A38] bg-[#0D0F15] px-3 text-[13.5px] text-[#F4F5F8] placeholder-[#61677A] outline-none focus:border-[#F5B000]"
              />
              <button
                type="submit"
                disabled={savingPush}
                className="h-10 w-full rounded-[10px] bg-[#F5B000] text-[13.5px] font-semibold text-[#08090C] disabled:opacity-50"
              >
                {savingPush ? 'Подключаем…' : 'Сохранить и подписаться'}
              </button>
            </form>
          )}
        </section>

        <p className="pb-2 text-center text-[12.5px] text-[#666C7E] tabular-nums">
          Выполнено в архиве прошлых дней: {archivedCount}
        </p>
      </div>
    </div>
  );
}
