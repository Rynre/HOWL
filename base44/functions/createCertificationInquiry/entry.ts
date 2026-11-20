import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { clientHash, withinPublicLimits, consumeFormToken, TOO_MANY } from '../../shared/publicGuard.ts';

// This endpoint is intentionally callable by signed-out visitors (the public
// certification inquiry form), so it cannot require a login. Abuse is bounded
// instead by persistent, database-backed limits — see shared/publicGuard.ts.

const words = (s: string) => (s ? s.trim().split(/\s+/).filter(Boolean).length : 0);

export default async function (req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    const ipHash = await clientHash(req);
    if (!(await withinPublicLimits(base44.asServiceRole, 'CertificationInquiry', ipHash))) {
      return Response.json({ error: TOO_MANY }, { status: 429 });
    }

    const fullName = String(body.full_name || '').trim().slice(0, 100);
    const email = String(body.email || '').trim().slice(0, 120);
    const phone = String(body.phone || '').trim().slice(0, 30);
    const inquiry = String(body.inquiry || '').trim().slice(0, 6000);
    const addOns = String(body.add_ons || '').trim().slice(0, 4500);

    if (!fullName || !email || !inquiry) {
      return Response.json({ error: 'Name, email, and a description are required.' }, { status: 400 });
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return Response.json({ error: 'A valid email address is required.' }, { status: 400 });
    }
    if (words(inquiry) > 200) {
      return Response.json({ error: 'The description must be 200 words or fewer.' }, { status: 400 });
    }
    if (words(addOns) > 150) {
      return Response.json({ error: 'The optional add-ons field must be 150 words or fewer.' }, { status: 400 });
    }

    const sr = base44.asServiceRole;

    // Every inquiry must redeem a short-lived, single-use token minted by
    // issueFormToken, so the write cannot be forged or replayed by a caller
    // that never loaded this app's form.
    if (!(await consumeFormToken(sr, 'certification_inquiry', String(body.form_token || '')))) {
      return Response.json(
        { error: 'Your form session expired. Please reload the page and submit again.' },
        { status: 400 },
      );
    }

    // If a (public) user is logged in, link the inquiry to their account.
    let userId = '';
    try {
      const u = await base44.auth.me();
      if (u && u.id) userId = u.id;
    } catch { /* anonymous inquiry */ }

    const created = await sr.entities.CertificationInquiry.create({
      full_name: fullName,
      email,
      phone,
      inquiry,
      add_ons: addOns,
      status: 'new',
      user_id: userId,
      ip_hash: ipHash,
    });

    return Response.json({ inquiry_id: created.id });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}