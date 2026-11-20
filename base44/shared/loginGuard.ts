// Shared rules for the employee username sign-in. Both the lookup and the
// result-recording endpoint must agree on these, so they live here.

export const MAX_ATTEMPTS = 4;
export const LOCK_MINUTES = 5;

export function normalizeUsername(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().slice(0, 60);
}

export function isLockActive(guard: any): boolean {
  if (!guard?.locked_until) return false;
  return new Date(guard.locked_until).getTime() > Date.now();
}

export function lockExpired(guard: any): boolean {
  if (!guard?.locked_until) return false;
  return new Date(guard.locked_until).getTime() <= Date.now();
}

// Counts one rejected sign-in. Failures are counted per username, and each
// client key may contribute at most one per lock cycle, so nobody can lock a
// colleague out just by failing repeatedly against their username.
export async function recordFailedAttempt(
  sr: any,
  username: string,
  guard: any,
  clientKey: string,
): Promise<{ locked: boolean; locked_until?: string; attempts_remaining: number }> {
  const priorCount = guard && !lockExpired(guard) ? Number(guard.failed_count) || 0 : 0;

  if (priorCount > 0 && guard.last_ip_hash === clientKey) {
    return { locked: false, attempts_remaining: Math.max(0, MAX_ATTEMPTS - priorCount) };
  }

  const failedCount = priorCount + 1;
  const now = new Date();
  const patch: any = {
    failed_count: failedCount,
    last_failure_at: now.toISOString(),
    last_ip_hash: clientKey,
  };

  if (failedCount >= MAX_ATTEMPTS) {
    patch.locked_until = new Date(now.getTime() + LOCK_MINUTES * 60_000).toISOString();
  }

  if (guard) await sr.entities.LoginGuard.update(guard.id, patch);
  else await sr.entities.LoginGuard.create({ username, ...patch });

  return {
    locked: failedCount >= MAX_ATTEMPTS,
    locked_until: patch.locked_until,
    attempts_remaining: Math.max(0, MAX_ATTEMPTS - failedCount),
  };
}