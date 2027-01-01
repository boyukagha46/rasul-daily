/**
 * Cloudflare Worker + Cron Trigger for scheduled Web Push notifications
 * for «Сегодня» PWA.
 *
 * Pure Web Crypto API (zero external dependencies):
 *  - RFC 8292 VAPID ES256 JWT authentication
 *  - RFC 8291 + RFC 8188 `aes128gcm` payload encryption (works on iOS Safari 16.4+ APNs)
 *
 * Endpoints:
 *   GET  /health     — status check
 *   POST /subscribe  — saves PushSubscription for test/default sends
 *   POST /schedule   — schedules a task reminder { subscription, taskId, taskTitle, dueAt, title, body }
 *   POST /cancel     — cancels a scheduled task reminder { taskId }
 *   POST /test       — triggers an immediate encrypted push to the saved subscription
 *
 * Cron Trigger (wrangler.toml): runs every minute and dispatches all due jobs.
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};

const TEXT_ENCODER = new TextEncoder();
const JOBS_INDEX_KEY = 'jobs_index';
const JOB_MAX_AGE_MS = 48 * 60 * 60 * 1000;

// shortcut: single KV JSON key trades concurrent multi-device write safety for 0 KV.list() ops; upgrade to Durable Objects if concurrent writes collide.
async function loadJobs(kv) {
  const data = await kv.get(JOBS_INDEX_KEY, 'json');
  return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

function pruneStaleJobs(jobs, now) {
  let pruned = false;
  for (const [id, job] of Object.entries(jobs)) {
    if (!job || typeof job.dueAt !== 'number' || now - job.dueAt > JOB_MAX_AGE_MS) {
      delete jobs[id];
      pruned = true;
    }
  }
  return pruned;
}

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

function concatBytes(...arrays) {
  let total = 0;
  for (const a of arrays) total += a.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) {
    out.set(a, offset);
    offset += a.length;
  }
  return out;
}

async function hmacSha256(keyBytes, dataBytes) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, dataBytes);
  return new Uint8Array(sig);
}

/**
 * Encrypts a UTF-8 Web Push payload per RFC 8291 / RFC 8188 (aes128gcm).
 * Required by Apple APNs (iOS Safari 16.4+) to deliver notification title & body.
 */
async function encryptWebPushPayload(plaintextBytes, p256dhB64, authB64) {
  const uaPublicBytes = base64UrlDecode(p256dhB64);
  const authSecret = base64UrlDecode(authB64);

  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 4) {
    throw new Error('Invalid subscription.keys.p256dh (expected 65-byte uncompressed P-256 key)');
  }
  if (authSecret.length < 16) {
    throw new Error('Invalid subscription.keys.auth (expected at least 16 bytes)');
  }

  const uaPublicKey = await crypto.subtle.importKey(
    'raw',
    uaPublicBytes,
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    [],
  );

  const asKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits'],
  );

  const asPublicBytes = new Uint8Array(
    await crypto.subtle.exportKey('raw', asKeyPair.publicKey),
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: 'ECDH', public: uaPublicKey },
      asKeyPair.privateKey,
      256,
    ),
  );

  // RFC 8291 Section 3.4: derive IKM
  const prkKey = await hmacSha256(authSecret, ecdhSecret);
  const keyInfo = concatBytes(
    TEXT_ENCODER.encode('WebPush: info\0'),
    uaPublicBytes,
    asPublicBytes,
    new Uint8Array([1]),
  );
  const ikm = await hmacSha256(prkKey, keyInfo);

  // RFC 8188: derive CEK and nonce
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const prk = await hmacSha256(salt, ikm);

  const cekInfo = concatBytes(TEXT_ENCODER.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1]));
  const nonceInfo = concatBytes(TEXT_ENCODER.encode('Content-Encoding: nonce\0'), new Uint8Array([1]));

  const cek = (await hmacSha256(prk, cekInfo)).slice(0, 16);
  const nonce = (await hmacSha256(prk, nonceInfo)).slice(0, 12);

  // Single final record: append delimiter 0x02
  const paddedPlaintext = concatBytes(plaintextBytes, new Uint8Array([2]));

  const aesKey = await crypto.subtle.importKey('raw', cek, { name: 'AES-GCM' }, false, ['encrypt']);
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce, tagLength: 128 }, aesKey, paddedPlaintext),
  );

  // RFC 8188 header: salt(16) || rs(4) || idlen(1) || keyid(65)
  const header = new Uint8Array(16 + 4 + 1 + asPublicBytes.length);
  header.set(salt, 0);
  const view = new DataView(header.buffer);
  view.setUint32(16, 4096, false);
  header[20] = asPublicBytes.length;
  header.set(asPublicBytes, 21);

  return concatBytes(header, ciphertext);
}

/**
 * Signs an ES256 VAPID JWT (RFC 8292) using Web Crypto API.
 */
async function buildVapidAuthHeader(endpoint, subject, publicKeyB64, privateKeyB64) {
  const origin = new URL(endpoint).origin;
  const pubRaw = base64UrlDecode(publicKeyB64);
  if (pubRaw.length !== 65 || pubRaw[0] !== 4) {
    throw new Error('VAPID_PUBLIC_KEY must be an uncompressed 65-byte P-256 key (base64url)');
  }

  const jwk = {
    kty: 'EC',
    crv: 'P-256',
    x: base64UrlEncode(pubRaw.slice(1, 33)),
    y: base64UrlEncode(pubRaw.slice(33, 65)),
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

  const header = base64UrlEncode(TEXT_ENCODER.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;
  const claims = base64UrlEncode(
    TEXT_ENCODER.encode(JSON.stringify({ aud: origin, exp, sub: subject })),
  );

  const unsigned = `${header}.${claims}`;
  const sigBuf = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    privateKey,
    TEXT_ENCODER.encode(unsigned),
  );

  const jwt = `${unsigned}.${base64UrlEncode(new Uint8Array(sigBuf))}`;
  return `vapid t=${jwt}, k=${publicKeyB64}`;
}

async function sendWebPush(subscription, payloadObj, env) {
  const authHeader = await buildVapidAuthHeader(
    subscription.endpoint,
    env.VAPID_SUBJECT || 'mailto:rasul-daily@example.com',
    env.VAPID_PUBLIC_KEY,
    env.VAPID_PRIVATE_KEY,
  );

  const hasKeys = Boolean(subscription?.keys?.p256dh && subscription?.keys?.auth);
  let body;
  const headers = {
    Authorization: authHeader,
    TTL: '3600',
    Urgency: 'high',
  };

  if (hasKeys && payloadObj) {
    const plaintext = TEXT_ENCODER.encode(JSON.stringify(payloadObj));
    body = await encryptWebPushPayload(
      plaintext,
      subscription.keys.p256dh,
      subscription.keys.auth,
    );
    headers['Content-Encoding'] = 'aes128gcm';
    headers['Content-Type'] = 'application/octet-stream';
  } else {
    headers['Content-Length'] = '0';
  }

  const res = await fetch(subscription.endpoint, {
    method: 'POST',
    headers,
    body,
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    console.log(JSON.stringify({ event: 'push_failed', status: res.status, detail: text.slice(0, 200) }));
  }

  return { ok: res.ok, status: res.status };
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);

    try {
      if (request.method === 'GET' && url.pathname === '/health') {
        return jsonResponse({
          ok: true,
          service: 'segodnya-push-worker',
          vapidConfigured: Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY),
          encryption: 'aes128gcm-rfc8291',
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
        if (!body?.subscription?.endpoint || !body?.taskId || typeof body?.dueAt !== 'number') {
          return jsonResponse({ error: 'Missing subscription, taskId, or dueAt' }, 400);
        }
        const jobs = await loadJobs(env.PUSH_KV);
        pruneStaleJobs(jobs, Date.now());
        jobs[body.taskId] = body;
        await env.PUSH_KV.put(JOBS_INDEX_KEY, JSON.stringify(jobs));
        return jsonResponse({ ok: true, scheduledFor: new Date(body.dueAt).toISOString() });
      }

      if (request.method === 'POST' && url.pathname === '/cancel') {
        const body = await request.json();
        if (!body?.taskId) {
          return jsonResponse({ error: 'Missing taskId' }, 400);
        }
        const jobs = await loadJobs(env.PUSH_KV);
        if (Object.prototype.hasOwnProperty.call(jobs, body.taskId)) {
          delete jobs[body.taskId];
          await env.PUSH_KV.put(JOBS_INDEX_KEY, JSON.stringify(jobs));
        }
        return jsonResponse({ ok: true });
      }

      if (request.method === 'POST' && url.pathname === '/test') {
        const body = await request.json().catch(() => ({}));
        let subscription = body?.subscription;
        if (!subscription?.endpoint) {
          const raw = await env.PUSH_KV.get('default_subscription');
          if (!raw) return jsonResponse({ error: 'No saved subscription yet' }, 404);
          subscription = JSON.parse(raw);
        } else {
          await env.PUSH_KV.put('default_subscription', JSON.stringify(subscription));
        }

        const payload = {
          title: 'Незакрытый квест на 15 минут…',
          body: 'Фоновый Push работает! Уведомление дошло даже при закрытом приложении.',
          taskId: 'test',
          taskTitle: 'Тест',
          tag: 'segodnya-test',
          url: './',
        };

        const delaySec = Math.min(15, Math.max(0, Number(body?.delaySec || 0)));
        if (delaySec > 0 && ctx?.waitUntil) {
          ctx.waitUntil(
            new Promise((resolve) => setTimeout(resolve, delaySec * 1000)).then(() =>
              sendWebPush(subscription, payload, env),
            ),
          );
          return jsonResponse({ ok: true, scheduledInSec: delaySec });
        }

        const result = await sendWebPush(subscription, payload, env);
        return jsonResponse(result, result.ok ? 200 : 502);
      }

      return jsonResponse({ error: 'Not found' }, 404);
    } catch (err) {
      console.log(JSON.stringify({ event: 'worker_error', path: url.pathname, message: err?.message }));
      return jsonResponse({ error: err?.message || 'Internal error' }, 500);
    }
  },

  async scheduled(_event, env) {
    if (!env.PUSH_KV || !env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return;

    const jobs = await loadJobs(env.PUSH_KV);
    const now = Date.now();
    let changed = pruneStaleJobs(jobs, now);
    let dispatched = 0;

    for (const [id, job] of Object.entries(jobs)) {
      if (job.dueAt <= now) {
        try {
          await sendWebPush(
            job.subscription,
            {
              title: job.title || 'Проверка на дисциплину',
              body: job.body || `Пора закрыть: ${job.taskTitle || 'задача на сегодня'}`,
              taskId: job.taskId,
              taskTitle: job.taskTitle || '',
              tag: `segodnya-${job.taskId}`,
              url: './',
            },
            env,
          );
          dispatched += 1;
        } catch (err) {
          console.log(JSON.stringify({ event: 'cron_push_error', taskId: id, message: err?.message }));
        } finally {
          delete jobs[id];
          changed = true;
        }
      }
    }

    if (changed) {
      await env.PUSH_KV.put(JOBS_INDEX_KEY, JSON.stringify(jobs));
    }

    if (dispatched > 0) {
      console.log(JSON.stringify({ event: 'cron_dispatched', count: dispatched }));
    }
  },
};
