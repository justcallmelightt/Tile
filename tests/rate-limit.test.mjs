import assert from "node:assert/strict";
import test from "node:test";
import { clientAddress, createRateLimiter } from "../api/_lib/rate-limit.ts";

// Minimal in-memory stand-in for the Upstash REST endpoint running SCRIPT.
function fakeUpstash() {
  const store = new Map();
  const calls = [];
  const fetch = async (url, init) => {
    const command = JSON.parse(init.body);
    calls.push({ url, auth: init.headers.Authorization, command });
    assert.equal(command[0], "EVAL");
    const n = Number(command[2]);
    const keys = command.slice(3, 3 + n);
    const limits = command.slice(3 + n, 3 + 2 * n).map(Number);
    for (let i = 0; i < n; i += 1) {
      const count = (store.get(keys[i]) ?? 0) + 1;
      store.set(keys[i], count);
      if (count > limits[i]) return Response.json({ result: [i + 1, 30_000] });
    }
    return Response.json({ result: [0, 0] });
  };
  return { fetch, store, calls };
}

const env = { UPSTASH_REDIS_REST_URL: "https://example.upstash.io/", UPSTASH_REDIS_REST_TOKEN: "token" };

test("limits each client separately and never stores raw addresses", async () => {
  const upstash = fakeUpstash();
  const limiter = createRateLimiter({
    namespace: "demo",
    env,
    fetch: upstash.fetch,
    now: () => 1_000_000,
    rules: [{ id: "minute", scope: "client", limit: 2, windowSeconds: 60 }],
  });

  assert.equal((await limiter.check("203.0.113.9")).allowed, true);
  assert.equal((await limiter.check("203.0.113.9")).allowed, true);
  const blocked = await limiter.check("203.0.113.9");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.rule, "minute");
  assert.equal(blocked.retryAfter, 30);
  assert.equal((await limiter.check("198.51.100.7")).allowed, true);

  for (const key of upstash.store.keys()) {
    assert.match(key, /^rl:demo:minute:[0-9a-f]{32}:\d+$/);
    assert.doesNotMatch(key, /203\.0\.113\.9/);
  }
  assert.equal(upstash.calls[0].url, "https://example.upstash.io");
  assert.equal(upstash.calls[0].auth, "Bearer token");
});

test("answers known-blocked callers from memory without another Redis call", async () => {
  const upstash = fakeUpstash();
  const limiter = createRateLimiter({
    namespace: "demo",
    env,
    fetch: upstash.fetch,
    now: () => 1_000_000,
    rules: [{ id: "minute", scope: "client", limit: 1, windowSeconds: 60 }],
  });
  await limiter.check("a");
  await limiter.check("a");
  const callsBefore = upstash.calls.length;
  assert.equal((await limiter.check("a")).allowed, false);
  assert.equal(upstash.calls.length, callsBefore);
});

test("evaluates client rules before the shared global budget", async () => {
  const upstash = fakeUpstash();
  const limiter = createRateLimiter({
    namespace: "demo",
    env,
    fetch: upstash.fetch,
    now: () => 1_000_000,
    rules: [
      { id: "day", scope: "global", limit: 3, windowSeconds: 86_400 },
      { id: "minute", scope: "client", limit: 1, windowSeconds: 60 },
    ],
  });
  const keys = upstash.calls;
  await limiter.check("a");
  assert.match(keys[0].command[3], /:minute:/);
  assert.match(keys[0].command[4], /:day:_:/);

  await limiter.check("b");
  await limiter.check("c");
  const global = await limiter.check("d");
  assert.equal(global.allowed, false);
  assert.equal(global.scope, "global");
});

test("falls back to per-instance limits when Redis fails", async () => {
  let attempts = 0;
  const limiter = createRateLimiter({
    namespace: "demo",
    env,
    fetch: async () => {
      attempts += 1;
      return Response.json({ error: "ERR max requests limit exceeded" }, { status: 400 });
    },
    now: () => 1_000_000,
    rules: [{ id: "minute", scope: "client", limit: 5, windowSeconds: 60, fallbackLimit: 2 }],
  });
  assert.deepEqual(
    [(await limiter.check("a")).allowed, (await limiter.check("a")).allowed, (await limiter.check("a")).allowed],
    [true, true, false],
  );
  assert.equal((await limiter.check("a")).source, "memory");
  assert.equal(attempts, 1, "Redis is paused after a failure");
});

test("uses per-instance limits when Upstash is not configured", async () => {
  const limiter = createRateLimiter({
    namespace: "demo",
    env: {},
    now: () => 1_000_000,
    rules: [{ id: "minute", scope: "client", limit: 1, windowSeconds: 60 }],
  });
  assert.equal((await limiter.check("a")).allowed, true);
  const blocked = await limiter.check("a");
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.source, "memory");
});

test("reads the platform client address first", () => {
  const headers = new Headers({ "x-forwarded-for": "10.0.0.1, 10.0.0.2", "x-real-ip": "198.51.100.1" });
  assert.equal(clientAddress((name) => headers.get(name)), "198.51.100.1");
  assert.equal(clientAddress(() => null), "unknown");
  assert.equal(clientAddress((name) => (name === "x-forwarded-for" ? "10.0.0.1, 10.0.0.2" : null)), "10.0.0.1");
});
