import "server-only";

/**
 * Small in-memory limiter for login attempts (5 failures per 15 minutes
 * per IP). Enough for local development; Supabase Auth has its own.
 */
const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;
const failures = new Map<string, number[]>();

const recent = (k: string) => (failures.get(k) ?? []).filter((t) => Date.now() - t < WINDOW_MS);

export function isRateLimited(k: string) {
  return recent(k).length >= MAX_FAILURES;
}

/** Minutes left before a blocked key can try again (at least 1). */
export function minutesUntilRetry(k: string) {
  const oldest = recent(k)[0];
  return oldest ? Math.max(1, Math.ceil((oldest + WINDOW_MS - Date.now()) / 60000)) : 0;
}

export function recordFailure(k: string) {
  failures.set(k, [...recent(k), Date.now()]);
}

export function clearFailures(k: string) {
  failures.delete(k);
}
