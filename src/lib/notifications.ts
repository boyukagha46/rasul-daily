import type { NotificationTone } from '../types';

export interface NotificationTemplate {
  id: string;
  tone: NotificationTone;
  title: string;
  body: string;
}

export interface GeneratedNotification {
  templateId: string;
  title: string;
  body: string;
  tone: NotificationTone;
}

export const NOTIFICATION_TEMPLATES: NotificationTemplate[] = [
  // ===================== CALM (20) =====================
  {
    id: 'calm-01',
    tone: 'calm',
    title: 'Короткая пауза на важное',
    body: 'Помнишь про «{task}»? Самое время спокойно закрыть и освободить голову.',
  },
  {
    id: 'calm-02',
    tone: 'calm',
    title: 'Один шаг к лёгкому вечеру',
    body: 'Если сделать «{task}» прямо сейчас, дальше день пойдёт гораздо свободнее.',
  },
  {
    id: 'calm-03',
    tone: 'calm',
    title: 'На повестке сейчас',
    body: 'У тебя есть одно аккуратное дело: {task}. Хватит и пары минут, чтобы начать.',
  },
  {
    id: 'calm-04',
    tone: 'calm',
    title: 'Минута фокуса',
    body: 'Тихое напоминание для себя из прошлого: {task}.',
  },
  {
    id: 'calm-05',
    tone: 'calm',
    title: 'Маленькая победа ждёт',
    body: 'Закрой «{task}» — и почувствуешь, как в списке станет заметно легче.',
  },
  {
    id: 'calm-06',
    tone: 'calm',
    title: 'Самый удобный момент',
    body: 'Пока не затянуло в другие дела — разберись с «{task}».',
  },
  {
    id: 'calm-07',
    tone: 'calm',
    title: 'Без суеты',
    body: 'Просто начни «{task}». Самое сложное всегда — первые 30 секунд.',
  },
  {
    id: 'calm-08',
    tone: 'calm',
    title: 'Забота о будущем себе',
    body: 'Вечерний ты скажет спасибо, если закрыть «{task}» уже сейчас.',
  },
  {
    id: 'calm-09',
    tone: 'calm',
    title: 'Одно дело — один фокус',
    body: 'Отложи лишний шум на 10 минут и доделай «{task}».',
  },
  {
    id: 'calm-10',
    tone: 'calm',
    title: 'Время мягко переключиться',
    body: 'Ты планировал на это время: {task}. Готов поставить галочку?',
  },
  {
    id: 'calm-11',
    tone: 'calm',
    title: 'Чистая голова к вечеру',
    body: '«{task}» висит в фоне и ест внимание. Давай вычеркнем и забудем.',
  },
  {
    id: 'calm-12',
    tone: 'calm',
    title: 'Ритм дня',
    body: 'Держим спокойный темп: на очереди «{task}».',
  },
  {
    id: 'calm-13',
    tone: 'calm',
    title: 'Точка опоры',
    body: 'Небольшое дело, которое делает день собранным: {task}.',
  },
  {
    id: 'calm-14',
    tone: 'calm',
    title: 'Просто сделай первый шаг',
    body: 'Не обязательно идеально — просто сдвинь «{task}» с места.',
  },
  {
    id: 'calm-15',
    tone: 'calm',
    title: 'Короткий чек-ин',
    body: 'Как там «{task}»? Может, закроем прямо сейчас или перенесём на 15 минут?',
  },
  {
    id: 'calm-16',
    tone: 'calm',
    title: 'Незакрытый пункт',
    body: 'Из всех дел на сегодня сейчас самое подходящее время для «{task}».',
  },
  {
    id: 'calm-17',
    tone: 'calm',
    title: 'Плюс один к спокойствию',
    body: 'Вычеркни «{task}» — и одной фоновой мыслью станет меньше.',
  },
  {
    id: 'calm-18',
    tone: 'calm',
    title: 'Время по плану',
    body: 'Ты сам выбрал этот час для «{task}». Доверься своему плану.',
  },
  {
    id: 'calm-19',
    tone: 'calm',
    title: 'Дело на пару минут',
    body: 'Обычно «{task}» занимает меньше времени, чем кажется. Проверим?',
  },
  {
    id: 'calm-20',
    tone: 'calm',
    title: 'Мягкий импульс',
    body: 'Пора вернуться к «{task}» — без спешки, но до результата.',
  },

  // ===================== HUMOR (20) =====================
  {
    id: 'humor-01',
    tone: 'humor',
    title: 'Незакрытый квест на 15 минут…',
    body: 'Побочная миссия «{task}» сама себя не пройдёт. Заберём награду?',
  },
  {
    id: 'humor-02',
    tone: 'humor',
    title: 'Помнишь про это?',
    body: '«{task}» всё ещё сидит в углу и грустно смотрит на тебя. Добей и забудь.',
  },
  {
    id: 'humor-03',
    tone: 'humor',
    title: 'Осторожно, спойлер дня',
    body: 'Если сделать «{task}» сейчас, вечером не придётся героически спасать ситуацию.',
  },
  {
    id: 'humor-04',
    tone: 'humor',
    title: 'Срочное совещание с собой',
    body: 'На повестке ровно один вопрос: {task}. Протокол вести не будем.',
  },
  {
    id: 'humor-05',
    tone: 'humor',
    title: 'Интрига вечера',
    body: 'Кто победит сегодня: ты или «{task}»? Ставлю на тебя.',
  },
  {
    id: 'humor-06',
    tone: 'humor',
    title: 'Прокрастинация нервничает',
    body: 'Одно движение — и «{task}» исчезает из списка. Прокрастинация в шоке.',
  },
  {
    id: 'humor-07',
    tone: 'humor',
    title: 'Телеграмма из прошлого',
    body: 'Ты пару часов назад был уверен, что сейчас сделаешь «{task}». Не подведи парня.',
  },
  {
    id: 'humor-08',
    tone: 'humor',
    title: 'Уровень сложности: изи',
    body: 'Босс «{task}» выглядит страшно только пока не начнёшь. Заходи с ноги.',
  },
  {
    id: 'humor-09',
    tone: 'humor',
    title: 'Легендарный момент',
    body: 'Тот редкий случай, когда можно реально закрыть «{task}» вовремя и удивиться самому себе.',
  },
  {
    id: 'humor-10',
    tone: 'humor',
    title: 'Секунда правды',
    body: 'Можно ещё 10 минут листать ленту, а можно за то же время закрыть «{task}».',
  },
  {
    id: 'humor-11',
    tone: 'humor',
    title: 'Секретный апгрейд дня',
    body: 'Сделай «{task}» сейчас — откроется достижение «Не отложил на завтра».',
  },
  {
    id: 'humor-12',
    tone: 'humor',
    title: 'Тук-тук, это твоё дело',
    body: '«{task}» спрашивает, вы сегодня встречаетесь или снова перенос на 15 минут?',
  },
  {
    id: 'humor-13',
    tone: 'humor',
    title: 'Загадка на сегодня',
    body: 'Что занимает 5 минут, но откладывается на 5 часов? Спойлер: {task}.',
  },
  {
    id: 'humor-14',
    tone: 'humor',
    title: 'План «Б» не нужен',
    body: 'Давай просто выполним план «А» — разберёмся с «{task}» и пойдём отдыхать.',
  },
  {
    id: 'humor-15',
    tone: 'humor',
    title: 'Эффект бабочки',
    body: 'Одно закрытое «{task}» сейчас спасает от хаоса в 23:40. Проверено наукой.',
  },
  {
    id: 'humor-16',
    tone: 'humor',
    title: 'Мини-квест активирован',
    body: 'Цель обнаружена: {task}. Время на раздумья вышло, погнали.',
  },
  {
    id: 'humor-17',
    tone: 'humor',
    title: 'Уведомление с характером',
    body: 'Я не Apple Reminders, душнить не буду. Просто напомню про «{task}» — и ты знаешь, что делать.',
  },
  {
    id: 'humor-18',
    tone: 'humor',
    title: 'Дофамин сам себя не добудет',
    body: 'Закрой «{task}» и получи легальную порцию кайфа от зачёркнутой строчки.',
  },
  {
    id: 'humor-19',
    tone: 'humor',
    title: 'Дело на миллион (почти)',
    body: 'Мир не рухнет, но твой день точно станет круче после «{task}».',
  },
  {
    id: 'humor-20',
    tone: 'humor',
    title: 'Сделка дня',
    body: 'Ты закрываешь «{task}» прямо сейчас, а я от тебя отстаю. По рукам?',
  },

  // ===================== CHALLENGE (20) =====================
  {
    id: 'challenge-01',
    tone: 'challenge',
    title: 'Проверка на дисциплину',
    body: '«{task}» всё ещё ждёт. Либо делаешь сейчас, либо признаёшь, что отложил.',
  },
  {
    id: 'challenge-02',
    tone: 'challenge',
    title: 'Таймер пошёл',
    body: 'Сможешь закрыть «{task}» быстрее, чем за 15 минут? Докажи делом.',
  },
  {
    id: 'challenge-03',
    tone: 'challenge',
    title: 'Без отмазок',
    body: 'Настроение не нужно, чтобы сделать «{task}». Нужны только действия.',
  },
  {
    id: 'challenge-04',
    tone: 'challenge',
    title: 'Слово держишь?',
    body: 'Ты сам поставил «{task}» на сегодня. Закрой, чтобы не торговаться с собой.',
  },
  {
    id: 'challenge-05',
    tone: 'challenge',
    title: 'Режим исполнения',
    body: 'Ноль лишних мыслей. Открываешь и делаешь: {task}.',
  },
  {
    id: 'challenge-06',
    tone: 'challenge',
    title: 'Не корми хвосты',
    body: 'Всё, что ты переносишь, завтра станет тяжелее. Добей «{task}» сейчас.',
  },
  {
    id: 'challenge-07',
    tone: 'challenge',
    title: 'Короткий рывок',
    body: '10 минут чистого фокуса на «{task}» — и вопрос закрыт навсегда.',
  },
  {
    id: 'challenge-08',
    tone: 'challenge',
    title: 'Характер проверяется в мелочах',
    body: 'Даже простая задача «{task}» — это очко в пользу твоей системности. Забирай.',
  },
  {
    id: 'challenge-09',
    tone: 'challenge',
    title: 'Хватит смотреть на список',
    body: 'От взгляда на «{task}» прогресс-бар не сдвинется. Действуй.',
  },
  {
    id: 'challenge-10',
    tone: 'challenge',
    title: 'Прямо сейчас',
    body: 'Не «после кофе» и не «через часик». Стартуй «{task}» в ближайшую минуту.',
  },
  {
    id: 'challenge-11',
    tone: 'challenge',
    title: 'Один раунд — нокаут',
    body: 'Зайди в «{task}» и закрой с первого подхода. Без переносов.',
  },
  {
    id: 'challenge-12',
    tone: 'challenge',
    title: 'Счёт 0:1 не в твою пользу',
    body: '«{task}» пока выигрывает. Сравни счёт прямо сейчас.',
  },
  {
    id: 'challenge-13',
    tone: 'challenge',
    title: 'Дисциплина > мотивация',
    body: 'Мотивация приходит после старта. Запусти «{task}» на две минуты и не останавливайся.',
  },
  {
    id: 'challenge-14',
    tone: 'challenge',
    title: 'Чистый финиш дня',
    body: 'Не оставляй «{task}» висеть до ночи. Закрой сейчас и забери контроль.',
  },
  {
    id: 'challenge-15',
    tone: 'challenge',
    title: 'Слабо сделать сразу?',
    body: 'Один тап «Сделал» через 10 минут после того, как реально добьёшь «{task}». Поехали.',
  },
  {
    id: 'challenge-16',
    tone: 'challenge',
    title: 'Время тикает',
    body: 'День не резиновый. «{task}» на очереди — вычеркни без лишних раздумий.',
  },
  {
    id: 'challenge-17',
    tone: 'challenge',
    title: 'Убери трение',
    body: 'Самый быстрый способ перестать думать про «{task}» — просто сделать.',
  },
  {
    id: 'challenge-18',
    tone: 'challenge',
    title: 'Точка контроля',
    body: 'Либо ты управляешь своим днём, либо хвосты. Закрывай «{task}».',
  },
  {
    id: 'challenge-19',
    tone: 'challenge',
    title: 'Сделай — и свободен',
    body: 'Между тобой и чистым вечером стоит ровно одно: {task}.',
  },
  {
    id: 'challenge-20',
    tone: 'challenge',
    title: 'Последний шанс без переноса',
    body: 'Закрой «{task}» в этот слот, чтобы кнопка «Через 15 мин» осталась нетронутой.',
  },
];

const RECENT_MEMORY_SIZE = 12;

export function getTemplatesByTone(tone: NotificationTone): NotificationTemplate[] {
  return NOTIFICATION_TEMPLATES.filter((t) => t.tone === tone);
}

/**
 * Picks a fresh catchy notification for a task without repeating recent templates.
 * Uses a callback replacer so `$` or `$&` inside task titles are preserved verbatim.
 */
export function generateCatchyNotification(
  taskTitle: string,
  tone: NotificationTone,
  recentIds: string[] = [],
  rng: () => number = Math.random,
): { notification: GeneratedNotification; nextRecentIds: string[] } {
  const pool = getTemplatesByTone(tone);
  const cleanTask = taskTitle.trim() || 'важная задача';

  const recentSet = new Set(recentIds);
  let candidates = pool.filter((t) => !recentSet.has(t.id));

  if (candidates.length === 0) {
    // Fallback: exclude at least the very last shown template
    const lastId = recentIds[recentIds.length - 1];
    candidates = pool.filter((t) => t.id !== lastId);
  }
  if (candidates.length === 0) {
    candidates = pool;
  }

  const rawIndex = Math.floor(rng() * candidates.length);
  const index = Math.max(0, Math.min(candidates.length - 1, rawIndex));
  const chosen = candidates[index];

  const body = chosen.body.replace(/\{task\}|\{задача\}/g, () => cleanTask);
  const title = chosen.title.replace(/\{task\}|\{задача\}/g, () => cleanTask);

  const nextRecentIds = [...recentIds.filter((id) => id !== chosen.id), chosen.id].slice(
    -RECENT_MEMORY_SIZE,
  );

  return {
    notification: {
      templateId: chosen.id,
      title,
      body,
      tone,
    },
    nextRecentIds,
  };
}
