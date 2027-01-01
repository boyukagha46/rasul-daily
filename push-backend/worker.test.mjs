import { describe, it, expect, vi, beforeEach } from 'vitest';
import worker from './worker.js';

function createMockKV() {
  const store = new Map();
  const counts = { get: 0, put: 0, delete: 0, list: 0 };
  return {
    store,
    counts,
    async get(key, type) {
      counts.get += 1;
      const val = store.get(key);
      if (val === undefined) return null;
      return type === 'json' ? JSON.parse(val) : val;
    },
    async put(key, val) {
      counts.put += 1;
      store.set(key, val);
    },
    async delete(key) {
      counts.delete += 1;
      store.delete(key);
    },
    async list() {
      counts.list += 1;
      throw new Error('KV.list() must not be called');
    },
  };
}

async function generateVapidPair() {
  const kp = await crypto.subtle.generateKey(
    { name: 'ECDSA', namedCurve: 'P-256' },
    true,
    ['sign', 'verify'],
  );
  const rawPub = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
  const jwkPriv = await crypto.subtle.exportKey('jwk', kp.privateKey);
  const b64u = (bytes) =>
    Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return { pub: b64u(rawPub), priv: jwkPriv.d };
}

describe('push-backend worker KV usage', () => {
  let kv;
  let env;

  beforeEach(async () => {
    kv = createMockKV();
    const vapid = await generateVapidPair();
    env = {
      PUSH_KV: kv,
      VAPID_PUBLIC_KEY: vapid.pub,
      VAPID_PRIVATE_KEY: vapid.priv,
      VAPID_SUBJECT: 'mailto:test@example.com',
    };
  });

  it('schedules and cancels jobs in jobs_index without calling KV.list()', async () => {
    const future = Date.now() + 60_000;
    const schedRes = await worker.fetch(
      new Request('https://worker.test/schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subscription: { endpoint: 'https://push.example/sub1' },
          taskId: 't1',
          taskTitle: 'Test task',
          dueAt: future,
        }),
      }),
      env,
    );
    expect(schedRes.status).toBe(200);
    expect(kv.counts.list).toBe(0);
    expect(JSON.parse(kv.store.get('jobs_index'))).toHaveProperty('t1');

    // Cancelling unknown taskId does not write to KV
    const putsBefore = kv.counts.put;
    const noopCancel = await worker.fetch(
      new Request('https://worker.test/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: 'missing' }),
      }),
      env,
    );
    expect(noopCancel.status).toBe(200);
    expect(kv.counts.put).toBe(putsBefore);

    // Cancelling existing taskId removes it
    const cancelRes = await worker.fetch(
      new Request('https://worker.test/cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ taskId: 't1' }),
      }),
      env,
    );
    expect(cancelRes.status).toBe(200);
    expect(JSON.parse(kv.store.get('jobs_index'))).not.toHaveProperty('t1');
    expect(kv.counts.list).toBe(0);
  });

  it('scheduled() does 1 get and 0 puts when idle, dispatches due jobs, keeps future ones, prunes stale', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 201 }));
    try {
      // Idle run: 0 jobs -> 1 get, 0 puts, 0 list
      await worker.scheduled({}, env);
      expect(kv.counts).toEqual({ get: 1, put: 0, delete: 0, list: 0 });

      const now = Date.now();
      kv.store.set(
        'jobs_index',
        JSON.stringify({
          due1: {
            subscription: { endpoint: 'https://push.example/sub1' },
            taskId: 'due1',
            taskTitle: 'Due now',
            dueAt: now - 1000,
          },
          future1: {
            subscription: { endpoint: 'https://push.example/sub1' },
            taskId: 'future1',
            taskTitle: 'Later',
            dueAt: now + 3600_000,
          },
          stale1: {
            subscription: { endpoint: 'https://push.example/sub1' },
            taskId: 'stale1',
            taskTitle: 'Old',
            dueAt: now - 49 * 3600_000,
          },
        }),
      );

      await worker.scheduled({}, env);

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(kv.counts.list).toBe(0);
      expect(kv.counts.put).toBe(1);
      const remaining = JSON.parse(kv.store.get('jobs_index'));
      expect(Object.keys(remaining)).toEqual(['future1']);

      // Subsequent run with only future job -> 0 puts
      await worker.scheduled({}, env);
      expect(kv.counts.put).toBe(1);
      expect(kv.counts.list).toBe(0);
    } finally {
      fetchSpy.mockRestore();
    }
  });
});
