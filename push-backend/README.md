# Фоновые Web Push уведомления для «Сегодня» (`/push-backend`)

По умолчанию PWA умеет:
- показывать живые уведомления с вибрацией и кнопками **«Сделал» / «Через 15 мин»**, пока приложение открыто;
- экспортировать любую задачу в **`.ics` (системный Календарь iPhone)** в 1 тап для 100% надёжного будильника без сервера.

Если хочется, чтобы цепляющие уведомления приходили **даже когда приложение полностью закрыто на iPhone (iOS 16.4+)**, подключи этот мини-бэкенд за 2 шага.

---

## Шаг 1. Сгенерируй VAPID-ключи

```bash
cd push-backend
npm install
npm run generate-vapid
```

Скопируй полученные `Public Key` и `Private Key`.

---

## Шаг 2. Запусти сервер (выбери удобный вариант)

### Вариант A: Node.js сервер (полное шифрование RFC 8291 с текстом задачи на iOS APNs)
Рекомендуется для полноценного текста задач на экране блокировки iPhone (бесплатно деплоится на Railway / Render / Fly.io или домашний сервер с HTTPS):

```bash
export VAPID_PUBLIC_KEY="ТВОЙ_PUBLIC_KEY"
export VAPID_PRIVATE_KEY="ТВОЙ_PRIVATE_KEY"
export VAPID_SUBJECT="mailto:you@example.com"
npm run node-server
```

### Вариант B: Cloudflare Worker + Cron Trigger (бесплатный тариф Cloudflare)

```bash
npx wrangler login
npx wrangler kv namespace create PUSH_KV
# Вставь полученный id в wrangler.toml вместо REPLACE_WITH_YOUR_KV_NAMESPACE_ID

npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npm run cf:deploy
```

---

## Подключение в приложении на iPhone

1. Открой установленное приложение **«Сегодня»** с экрана «Домой».
2. Нажми иконку настроек в правом верхнем углу → **«Фоновый Push-сервер»**.
3. Вставь URL сервера (например, `https://segodnya-push-worker.<имя>.workers.dev`) и `VAPID Public Key`.
4. Нажми **«Сохранить и подписаться»** — готово!
