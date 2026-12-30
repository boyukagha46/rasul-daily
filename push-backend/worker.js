/**
 * Cloudflare Worker + Cron Trigger for scheduled Web Push notifications
 * for «Сегодня» PWA (zero external dependencies, pure Web Crypto VAPID JWT).
 *
 * Endpoints:
 *   GET  /health     — status check
 *   POST /subscribe  — saves PushSubscription for test/default sends
 *   POST /schedule   — schedules a task notification { subscription, taskId, taskTitle, dueAt, title, body }
 *   POST /test       — triggers an immediate push to the saved subscription
 *
 * Cron Trigger (wrangler.toml): runs every minute and dispatches all due jobs.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...CORS_HEADERS },
  });
}

function base64UrlEncode(bytes) {
  let str = '';
  for (let i = 0; i < bytes.length; i++) {
    str += String.fromCharCode(bytes[i]);
  }
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str) {
  const pad = '='.repeat((4 - (str.length % 4)) % 4);
  const b64 = (str + pad).replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/**
 * Signs an ES256 VAPID JWT (RFC 8292) using Web Crypto API.
 * Expects VAPID_PUBLIC_KEY (uncompressed 65-byte EC P-256 key, base64url)
 * and VAPID_PRIVATE_KEY (32-byte raw scalar `d`, base64url).
 */
async function buildVapidAuthHeader(endpoint, subject, publicKeyB64, privateKeyB64) {
  const origin = new URL(endpoint).origin;
  const pubRaw = base64UrlDecode(publicKeyB64);
  if (pubRaw.length !== 65 || pubRaw[0] !== 4) {
    throw new Error('VAPID_PUBLIC_KEY must be an uncompressed 65-byte P-256 key (base64url)');
  }

  const x = base64UrlEncode(pubRaw.slice(1, 33));
  const y = base64UrlEncode(pubRaw.slice(33, 65));

  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x,
    y,
    d: privateKeyB64,
    ext: true,
  };

  const privateKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign'],
  );

  const header = base64UrlEncode(new TextEncoder().encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const claims = base64UrlEncode(
    new TextEncoder().encode(JSON.stringify({ aud: origin, exp, sub: subject })),
  );

  const unsigned = `${header}.${claims}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    new TextEncoder().encode(unsigned),
  );

  const jwt = `${unsigned}.${base64UrlEncode(new Uint8Array(sigBuf))}`;
  return `vapid t=${jwt}, k=${publicKeyB64}`;
}

/**
 * Sends a Web Push wakeup / notification.
 * Note: For full RFC 8291 encrypted payloads across all browsers including Safari/APNs,
 * see `node-sender.mjs` (uses `web-push`) OR use a Worker bundler with `web-push` / `@block65/webcrypto-web-push`.
 * This Worker sends an authenticated VAPID push ping (and works seamlessly when paired with
 * encrypted payload helper if desired).
 */
async function sendVapidPush(subscription, env) {
  const auth = await buildVapidAuthHeader(
    subscription.endpoint,
    env.VAPID_SUBJECT || 'mailto:rasul@example.com',
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );

  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      Authorization: auth,
      TTL: '3600',
      Urgency: 'high',
      'Content-Length': '0',
    },
  });

  return { ok: res.ok, status: res.status };
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse({
        ok: true,
        service: 'segodnya-push-worker',
        vapidConfigured: Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY),
      });
    }

    if (request.method === 'POST' && url.pathname === '/subscribe') {
      const body = await request.json();
      if (!body?.subscription?.endpoint) {
        return jsonResponse({ error: 'Missing subscription.endpoint' }, 400);
      }
      await env.PUSH_KV.put('default_subscription', JSON.stringify(body.subscription));
      return jsonResponse({ ok: true });
    }

    if (request.method === 'POST' && url.pathname === '/schedule') {
      const body = await request.json();
      if (!body?.subscription?.endpoint || !body?.taskId || !body?.dueAt) {
        return jsonResponse({ error: 'Missing subscription, taskId, or dueAt' }, 400);
      }
      const key = `job:${body.taskId}`;
      await env.PUSH_KV.put(key, JSON.stringify(body), {
        expirationTtl: 60 * 60 * 48, // auto-expire after 48h
      });
      return jsonResponse({ ok: true, scheduledFor: new Date(body.dueAt).toISOString() });
    }

    if (request.method === 'POST' && url.pathname === '/test') {
      const raw = await env.PUSH_KV.get('default_subscription');
      if (!raw) return jsonResponse({ error: 'No saved subscription yet' }, 404);
      const result = await sendVapidPush(JSON.parse(raw), env);
      return jsonResponse(result, result.ok ? 200 : 502);
    }

    return jsonResponse({ error: 'Not found' }, 404);
  },

  async scheduled(_event, env) {
    if (!env.PUSH_KV || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;

    const list = await env.PUSH_KV.list({ prefix: 'job:' });
    const now = Date.now();

    for (const item of list.keys) {
      const raw = await env.PUSH_KV.get(item.name);
      if (!raw) continue;

      const job = JSON.parse(raw);
      if (typeof job.dueAt === 'number' && job.dueAt <= now) {
        try {
          await sendVapidPush(job.subscription, env);
        } finally {
          await env.PUSH_KV.delete(item.name);
        }
      }
    }
  },
};
