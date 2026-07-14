/**
 * Simple in-memory sliding-window rate limiter.
 * Works per-process (each serverless instance has its own counter).
 * Sufficient for launch; replace with Upstash Redis for multi-region.
 */

interface Window {
  count:     number;
  resetAt:   number; // unix ms
}

const store = new Map<string, Window>();

// Prune old entries every 5 minutes so the Map doesn't grow unbounded
setInterval(() => {
  const now = Date.now();
  for (const [key, win] of store.entries()) {
    if (win.resetAt < now) store.delete(key);
  }
}, 5 * 60 * 1000).unref();

interface Options {
  /** Max requests allowed per window */
  limit:    number;
  /** Window duration in seconds */
  windowSec: number;
}

interface Result {
  success:    boolean;
  remaining:  number;
  resetAt:    number; // unix ms
}

export function rateLimit(key: string, opts: Options): Result {
  const now      = Date.now();
  const windowMs = opts.windowSec * 1000;

  let win = store.get(key);
  if (!win || win.resetAt < now) {
    win = { count: 0, resetAt: now + windowMs };
    store.set(key, win);
  }

  win.count++;
  const remaining = Math.max(0, opts.limit - win.count);
  return {
    success:   win.count <= opts.limit,
    remaining,
    resetAt:   win.resetAt,
  };
}

/** Returns rate-limit HTTP headers for the response */
export function rlHeaders(result: Result): Record<string, string> {
  return {
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset':     String(Math.ceil(result.resetAt / 1000)),
  };
}
