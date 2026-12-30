import { BellOff, PlusSquare, Share, X } from 'lucide-react';

interface IosInstallGuideProps {
  open: boolean;
  onClose: () => void;
}

export function IosInstallGuide({ open, onClose }: IosInstallGuideProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Как добавить на экран Домой iPhone"
        onClick={(e) => e.stopPropagation()}
        className="animate-sheet-up max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-[26px] border-t border-[#232735] bg-[#101218] px-5 pt-3 pb-safe"
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#2B3040]" />

        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-[20px] font-bold text-[#F4F5F8]">
              Поставь «Сегодня» на iPhone
            </h2>
            <p className="mt-1 text-[13.5px] text-[#888E9F]">
              На iOS уведомления работают только для приложений с экрана «Домой». Займёт 30 секунд.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть инструкцию"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#191D27] text-[#9EA4B5]"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <ol className="space-y-3">
          <li className="flex gap-3.5 rounded-[16px] border border-[#1E222E] bg-[#151821] p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#F5B000]/14 text-[#F5B000]">
              <Share className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[#F4F5F8]">
                1. Нажми «Поделиться» внизу Safari
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[#949BAE]">
                Иконка квадрата со стрелкой вверх в нижней панели браузера.
              </p>
            </div>
          </li>

          <li className="flex gap-3.5 rounded-[16px] border border-[#1E222E] bg-[#151821] p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#F5B000]/14 text-[#F5B000]">
              <PlusSquare className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[#F4F5F8]">
                2. Выбери «На экран «Домой»»
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[#949BAE]">
                Нажми «Добавить», затем открой иконку «Сегодня» с рабочего стола и разреши уведомления.
              </p>
            </div>
          </li>

          <li className="flex gap-3.5 rounded-[16px] border border-[#1E222E] bg-[#151821] p-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-[#F5B000]/14 text-[#F5B000]">
              <BellOff className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[#F4F5F8]">
                3. Вибрация без лишнего звука
              </p>
              <p className="mt-0.5 text-[13px] leading-[1.45] text-[#949BAE]">
                Настройки iPhone, раздел Уведомления, выбери «Сегодня» — выключи «Звуки» и оставь «Баннеры». В беззвучном режиме iPhone будет мягко вибрировать.
              </p>
            </div>
          </li>
        </ol>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 mb-1 h-12 w-full rounded-[15px] bg-[#F5B000] text-[15.5px] font-semibold text-[#08090C] active:scale-[0.99]"
        >
          Понятно, сделаю
        </button>
      </div>
    </div>
  );
}
