import { createClientFromRequest } from 'npm:@base44/sdk@0.8.57';
import { clientHash, TOO_MANY } from '../../shared/publicGuard.ts';

// Mints a short-lived, single-use token for the public forms. This endpoint has
// to stay callable by signed-out visitors (it only issues a credential and
// writes no business data), but issuance is throttled per client so a spammer
// needs one round trip per submission and cannot pre-generate a batch.

const ALLOWED_FORMS = ['certification_inquiry'];
const TTL_MINUTES = 30;
const ISSUE_LIMIT = 10;
const ISSUE_WINDOW_MIN = 10;

function randomToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default async function (req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const form = String(body.form || '').trim();
    if (!ALLOWED_FORMS.includes(form)) {
      return Response.json({ error: 'Unknown form.' }, { status: 400 });
    }

    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;
    const ipHash = await clientHash(req);

    const recent = await sr.entities.PublicFormToken.count({
      form,
      ip_hash: ipHash,
      created_date: { $gte: new Date(Date.now() - ISSUE_WINDOW_MIN * 60_000).toISOString() },
    });
    if (recent >= ISSUE_LIMIT) {
      return Response.json({ error: TOO_MANY }, { status: 429 });
    }

    // Housekeeping: drop tokens that expired more than a day ago.
    const staleBefore = new Date(Date.now() - 24 * 60 * 60_000).toISOString();
    await sr.entities.PublicFormToken.deleteMany({ expires_at: { $lt: staleBefore } }).catch(() => null);

    const token = randomToken();
    const expiresAt = new Date(Date.now() + TTL_MINUTES * 60_000).toISOString();
    await sr.entities.PublicFormToken.create({ token, form, ip_hash: ipHash, expires_at: expiresAt });

    return Response.json({ token, expires_at: expiresAt });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}