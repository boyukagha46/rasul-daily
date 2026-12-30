import http from 'node:http';
import webpush from 'web-push';

/**
 * Full RFC 8291 encrypted Web Push backend for «Сегодня» (works with iOS Safari 16.4+ APNs).
 * Run locally or on any free VPS / Fly.io / Railway / Render instance.
 *
 * Env vars required:
 *   VAPID_PUBLIC_KEY
 *   VAPID_PRIVATE_KEY
 *   VAPID_SUBJECT  (e.g. mailto:you@example.com)
 *   PORT           (optional, default 8787)
 */

const PORT = Number(process.env.PORT || 8787);
const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY;
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
const SUBJECT = process.env.VAPID_SUBJECT || 'mailto:rasul@example.com';

if (!PUBLIC_KEY || !PRIVATE_KEY) {
  console.error('Missing VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY. Run: npm run generate-vapid');
  process.exit(1);
}

webpush.setVapidDetails(SUBJECT, PUBLIC_KEY, PRIVATE_KEY);

const jobs = new Map();
let latestSubscription = null;

function readJSON(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJSON(res, status, obj) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  });
  res.end(JSON.stringify(obj));
}

async function dispatchPush(subscription, payload) {
  await webpush.sendNotification(subscription, JSON.stringify(payload), {
    TTL: 3600,
    urgency: 'high',
  });
}

// Check scheduled jobs every 15 seconds
setInterval(async () => {
  const now = Date.now();
  for (const [taskId, job] of jobs.entries()) {
    if (job.dueAt <= now) {
      jobs.delete(taskId);
      try {
        await dispatchPush(job.subscription, {
          title: job.title || 'Проверка на дисциплину',
          body: job.body || `Пора закрыть: ${job.taskTitle}`,
          taskId: job.taskId,
          taskTitle: job.taskTitle,
          tag: `segodnya-${job.taskId}`,
          url: './',
        });
        console.log(`[push] Sent reminder for task ${job.taskId}`);
      } catch (err) {
        console.error(`[push] Failed for ${job.taskId}:`, err.statusCode || err.message);
      }
    }
  }
}, 15_000);

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJSON(res, 204, {});
  }

  try {
    if (req.method === 'GET' && req.url === '/health') {
      return sendJSON(res, 200, { ok: true, queuedJobs: jobs.size });
    }

    if (req.method === 'POST' && req.url === '/subscribe') {
      const body = await readJSON(req);
      if (!body?.subscription?.endpoint) {
        return sendJSON(res, 400, { error: 'Missing subscription' });
      }
      latestSubscription = body.subscription;
      return sendJSON(res, 200, { ok: true });
    }

    if (req.method === 'POST' && req.url === '/schedule') {
      const body = await readJSON(req);
      if (!body?.subscription?.endpoint || !body?.taskId || !body?.dueAt) {
        return sendJSON(res, 400, { error: 'Missing subscription, taskId or dueAt' });
      }
      latestSubscription = body.subscription;
      jobs.set(body.taskId, body);
      console.log(`[schedule] Task ${body.taskId} scheduled for ${new Date(body.dueAt).toLocaleTimeString()}`);
      return sendJSON(res, 200, { ok: true, dueAt: body.dueAt });
    }

    if (req.method === 'POST' && req.url === '/test') {
      if (!latestSubscription) {
        return sendJSON(res, 404, { error: 'No subscription saved yet' });
      }
      await dispatchPush(latestSubscription, {
        title: 'Незакрытый квест на 15 минут…',
        body: 'Фоновый Push работает! Можешь нажать «Сделал» прямо с экрана блокировки.',
        taskId: 'test',
        taskTitle: 'Тест',
        tag: 'segodnya-test',
        url: './',
      });
      return sendJSON(res, 200, { ok: true });
    }

    return sendJSON(res, 404, { error: 'Not found' });
  } catch (err) {
    return sendJSON(res, 500, { error: err.message });
  }
});

server.listen(PORT, () => {
  console.log(`Segodnya Push Server listening on http://localhost:${PORT}`);
});
