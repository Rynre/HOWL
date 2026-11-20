// Shared anti-abuse guard for the endpoints that MUST stay callable by
// signed-out visitors: the public certification-inquiry and booking forms on
// the marketing site. They cannot require a login without breaking lead
// capture, so abuse is bounded rather than authenticated.
//
// The previous guard kept counters in a module-level Map, which only survived
// on a warm instance — a fresh instance started with an empty map, so flooding
// was effectively unlimited. These limits are counted from the stored records
// instead, so they persist across cold starts and apply to every instance.

const IP_LIMIT = 5; // submissions from one client per window
const IP_WINDOW_MIN = 10;
const GLOBAL_LIMIT = 60; // submissions app-wide per window
const GLOBAL_WINDOW_MIN = 60;

// Static salt so stored keys cannot be trivially reversed into IP addresses.
const KEY_SALT = 'redcross-flow-public-forms-v1';

export const TOO_MANY = 'Too many requests. Please try again later.';

// Single-valued headers written by the hosting edge. A caller cannot append to
// them the way it can to x-forwarded-for, so they are the trusted source.
const TRUSTED_ADDRESS_HEADERS = ['cf-connecting-ip', 'true-client-ip', 'x-real-ip', 'fly-client-ip'];

// The caller's address as seen by the platform, never a caller-asserted value.
// x-forwarded-for is a chain the client can prepend to, so only its LAST hop
// (the one appended by the platform's own proxy) is used — never the first.
export function clientAddress(req: Request): string {
  for (const header of TRUSTED_ADDRESS_HEADERS) {
    const value = (req.headers.get(header) || '').trim();
    if (value) return value;
  }
  const chain = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  return chain.length ? chain[chain.length - 1] : 'unknown-client';
}

// Pseudonymous, non-reversible key for the calling client.
export async function clientHash(req: Request): Promise<string> {
  const ip = clientAddress(req);
  const bytes = new TextEncoder().encode(`${KEY_SALT}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 16)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

const since = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();

// True when the submission may proceed.
export async function withinPublicLimits(
  sr: any,
  entityName: string,
  ipHash: string,
): Promise<boolean> {
  const entity = sr?.entities?.[entityName];
  if (!entity?.count) return false;
  try {
    if (ipHash) {
      const fromClient = await entity.count({
        ip_hash: ipHash,
        created_date: { $gte: since(IP_WINDOW_MIN) },
      });
      if (fromClient >= IP_LIMIT) return false;
    }
    const appWide = await entity.count({
      created_date: { $gte: since(GLOBAL_WINDOW_MIN) },
    });
    if (appWide >= GLOBAL_LIMIT) return false;
    return true;
  } catch {
    // Fail closed: when the counters cannot be read, the limit cannot be
    // enforced, so the submission is refused instead of let through unbounded.
    return false;
  }
}

// Redeems a single-use token minted by issueFormToken. A submission without a
// valid, unexpired, unused token is rejected, so the write can never be forged.
export async function consumeFormToken(
  sr: any,
  form: string,
  token: string,
  expectedIpHash?: string,
): Promise<boolean> {
  const value = String(token || '').trim();
  if (value.length < 32) return false;
  try {
    const page = await sr.entities.PublicFormToken.filter({ token: value, form }, { limit: 1 });
    const record = page?.items?.[0];
    if (!record || record.used_at) return false;
    // A token is bound to the client that requested it, so a leaked or replayed
    // value cannot be redeemed from somewhere else.
    if (expectedIpHash && record.ip_hash !== expectedIpHash) return false;
    if (new Date(record.expires_at).getTime() < Date.now()) return false;
    await sr.entities.PublicFormToken.update(record.id, { used_at: new Date().toISOString() });
    return true;
  } catch {
    return false;
  }
}