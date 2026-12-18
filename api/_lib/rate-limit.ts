/**
 * Distributed fixed-window rate limiter backed by Upstash Redis (REST API).
 *
 * Dependency-free (fetch + Web Crypto only), so this file can be copied as-is
 * into any Vercel / Node / edge project.
 *
 * Environment:
 *   UPSTASH_REDIS_REST_URL, UPSTASH_REDIS_REST_TOKEN  (or KV_REST_API_URL / KV_REST_API_TOKEN)
 *   RATE_LIMIT_SECRET (optional) HMAC key for client identifiers; defaults to the token.
 *
 * Keys look like `rl:<namespace>:<rule>:<subject>:<window>`. The subject is an
 * HMAC hash, so raw IP addresses are never written to Redis. Give each project
 * its own namespace; with Upstash ACL a project token can be limited to
 * `~rl:<namespace>:*`.
 *
 * Cost: one EVAL per check = 1 + one INCR per evaluated rule (+1 PEXPIRE when a
 * window starts, +1 PTTL when blocked). Callers already known to be blocked are
 * answered from memory without touching Redis.
 *
 * If Redis is not configured, slow, failing or out of quota, checks fall back to
 * per-instance memory limits, so protection degrades instead of disappearing.
 */

export type RateLimitRule = {
  /** Short id used in the Redis key, e.g. "ip-minute". [a-z0-9-] */
  id: string;
  /** "client" counts per caller, "global" counts the whole service. */
  scope: "client" | "global";
  limit: number;
  windowSeconds: number;
  /** Per-instance limit used while Redis is unavailable. Defaults to `limit`. */
  fallbackLimit?: number;
};

export type RateLimitDecision = {
  allowed: boolean;
  /** Seconds until the blocking window resets (0 when allowed). */
  retryAfter: number;
  /** Rule that blocked the request. */
  rule?: string;
  scope?: RateLimitRule["scope"];
  source: "redis" | "memory";
};

export type RateLimiterOptions = {
  namespace: string;
  rules: RateLimitRule[];
  env: Record<string, string | undefined>;
  /** For tests. */
  fetch?: typeof fetch;
  now?: () => number;
};

// Client rules run first, so a caller that is already over its own limit never
// consumes the shared (global) budget.
const SCRIPT = `
local n = #KEYS
for i = 1, n do
  local count = redis.call('INCR', KEYS[i])
  if count == 1 then redis.call('PEXPIRE', KEYS[i], ARGV[n + i]) end
  if count > tonumber(ARGV[i]) then
    return {i, redis.call('PTTL', KEYS[i])}
  end
end
return {0, 0}
`;

const ID_PATTERN = /^[a-z0-9-]{1,40}$/;
const REDIS_TIMEOUT_MS = 1_500;
const REDIS_COOLDOWN_MS = 30_000;
const MAX_MEMORY_KEYS = 10_000;

type Window = { rule: RateLimitRule; key: string; resetAt: number };

function remember<T>(map: Map<string, T>, key: string, value: T, isExpired: (value: T) => boolean) {
  if (!map.has(key) && map.size >= MAX_MEMORY_KEYS) {
    for (const [existing, entry] of map) if (isExpired(entry)) map.delete(existing);
    // Still full: evict the oldest entries instead of blocking new callers.
    for (const existing of map.keys()) {
      if (map.size < MAX_MEMORY_KEYS) break;
      map.delete(existing);
    }
  }
  map.set(key, value);
}

function toHex(buffer: ArrayBuffer, bytes: number) {
  return Array.from(new Uint8Array(buffer).slice(0, bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function createRateLimiter(options: RateLimiterOptions) {
  const { namespace, rules, env } = options;
  if (!ID_PATTERN.test(namespace)) throw new Error(`Invalid rate limit namespace: ${namespace}`);
  for (const rule of rules) {
    if (!ID_PATTERN.test(rule.id) || !(rule.limit > 0) || !(rule.windowSeconds > 0)) {
      throw new Error(`Invalid rate limit rule: ${rule.id}`);
    }
  }
  const ordered = [...rules].sort((a, b) =>
    a.scope === b.scope ? 0 : a.scope === "client" ? -1 : 1,
  );

  const url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL || "").replace(/\/+$/, "");
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN || "";
  const secret = env.RATE_LIMIT_SECRET || token || `rate-limit:${namespace}`;
  const doFetch = options.fetch ?? fetch;
  const now = options.now ?? Date.now;

  let keyPromise: Promise<CryptoKey> | undefined;
  let redisPausedUntil = 0;
  let warnedUnconfigured = false;
  const memory = new Map<string, { count: number; resetAt: number }>();
  const blocked = new Map<string, number>();

  async function subjectFor(clientId: string) {
    keyPromise ??= crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signature = await crypto.subtle.sign(
      "HMAC",
      await keyPromise,
      new TextEncoder().encode(`${namespace}:${clientId}`),
    );
    return toHex(signature, 16);
  }

  function deny(window: Window, waitMs: number, source: RateLimitDecision["source"]): RateLimitDecision {
    return {
      allowed: false,
      retryAfter: Math.max(1, Math.ceil(waitMs / 1000)),
      rule: window.rule.id,
      scope: window.rule.scope,
      source,
    };
  }

  async function runScript(windows: Window[], at: number): Promise<[number, number]> {
    const response = await doFetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        "EVAL",
        SCRIPT,
        String(windows.length),
        ...windows.map((window) => window.key),
        ...windows.map((window) => String(window.rule.limit)),
        ...windows.map((window) => String(window.resetAt - at + 1_000)),
      ]),
      signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
    });
    const payload = (await response.json().catch(() => null)) as
      | { result?: unknown; error?: string }
      | null;
    if (!response.ok || !payload || payload.error || !Array.isArray(payload.result)) {
      throw new Error(payload?.error || `Upstash HTTP ${response.status}`);
    }
    return [Number(payload.result[0]), Number(payload.result[1])];
  }

  function checkMemory(windows: Window[], at: number): RateLimitDecision {
    const entries = windows.map((window) => {
      const entry = memory.get(window.key);
      return entry && entry.resetAt > at ? entry : { count: 0, resetAt: window.resetAt };
    });
    for (let i = 0; i < windows.length; i += 1) {
      const window = windows[i];
      if (entries[i].count >= (window.rule.fallbackLimit ?? window.rule.limit)) {
        return deny(window, entries[i].resetAt - at, "memory");
      }
    }
    windows.forEach((window, i) => {
      entries[i].count += 1;
      remember(memory, window.key, entries[i], (entry) => entry.resetAt <= at);
    });
    return { allowed: true, retryAfter: 0, source: "memory" };
  }

  async function check(clientId: string): Promise<RateLimitDecision> {
    const at = now();
    const subject = await subjectFor(clientId || "unknown");
    const windows: Window[] = ordered.map((rule) => {
      const windowMs = rule.windowSeconds * 1000;
      const index = Math.floor(at / windowMs);
      const who = rule.scope === "global" ? "_" : subject;
      return { rule, key: `rl:${namespace}:${rule.id}:${who}:${index}`, resetAt: (index + 1) * windowMs };
    });

    for (const window of windows) {
      const until = blocked.get(window.key);
      if (until && until > at) return deny(window, until - at, "redis");
    }

    if (!url || !token) {
      if (!warnedUnconfigured) {
        warnedUnconfigured = true;
        console.warn(`[rate-limit:${namespace}] Upstash Redis is not configured; using per-instance limits.`);
      }
      return checkMemory(windows, at);
    }

    if (at >= redisPausedUntil) {
      try {
        const [index, ttlMs] = await runScript(windows, at);
        if (index === 0) return { allowed: true, retryAfter: 0, source: "redis" };
        const window = windows[index - 1];
        if (!window) throw new Error("Unexpected rate limit script result");
        const waitMs = ttlMs > 0 ? ttlMs : window.resetAt - at;
        remember(blocked, window.key, at + waitMs, (until) => until <= at);
        return deny(window, waitMs, "redis");
      } catch (error) {
        redisPausedUntil = at + REDIS_COOLDOWN_MS;
        console.warn(
          `[rate-limit:${namespace}] Redis check failed; using per-instance limits for 30s.`,
          error instanceof Error ? error.message : error,
        );
      }
    }
    return checkMemory(windows, at);
  }

  return { check };
}

/**
 * Best-effort client address. On Vercel these headers are set by the platform
 * (client-sent values are overwritten); cf-connecting-ip covers Cloudflare.
 */
export function clientAddress(read: (name: string) => string | null | undefined) {
  for (const name of ["x-vercel-forwarded-for", "x-real-ip", "x-forwarded-for", "cf-connecting-ip"]) {
    const value = read(name)?.split(",")[0]?.trim();
    if (value) return value.slice(0, 64);
  }
  return "unknown";
}
