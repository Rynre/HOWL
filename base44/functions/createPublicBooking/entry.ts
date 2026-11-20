import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { clientHash, withinPublicLimits, TOO_MANY } from '../../shared/publicGuard.ts';

// This endpoint is intentionally callable by signed-out visitors (the public
// booking portal), so it cannot require a login. Abuse is bounded instead by
// persistent, database-backed limits — see shared/publicGuard.ts.

export default async function(req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);

    const sr = base44.asServiceRole;

    const ipHash = await clientHash(req);
    if (!(await withinPublicLimits(sr, 'PublicBooking', ipHash))) {
      return Response.json({ error: TOO_MANY }, { status: 429 });
    }

    const offeringType = body.offering_type === 'service' ? 'service' : 'class';
    const offeringId = String(body.offering_id || '').trim();
    const customerName = String(body.customer_name || '').trim().slice(0, 100);
    const customerEmail = String(body.customer_email || '').trim().slice(0, 120);
    const customerPhone = String(body.customer_phone || '').trim().slice(0, 30);
    const preferredDate = String(body.preferred_date || '').trim().slice(0, 20);
    const preferredTime = String(body.preferred_time || '').trim().slice(0, 20);
    const partySize = Math.min(50, Math.max(1, parseInt(body.party_size, 10) || 1));
    const preferredInstructor = String(body.preferred_instructor || '').trim().slice(0, 100);
    const notes = String(body.notes || '').trim().slice(0, 1000);

    if (!customerName || !customerEmail || !offeringId) {
      return Response.json({ error: 'Name, email, and selection are required.' }, { status: 400 });
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(customerEmail)) {
      return Response.json({ error: 'A valid email address is required.' }, { status: 400 });
    }

    // Resolve the selected offering and its unit price.
    let offeringName = '';
    let unitPrice = 0;
    if (offeringType === 'class') {
      const cls = await sr.entities.ClassType.get(offeringId).catch(() => null);
      if (!cls) return Response.json({ error: 'Selected class is no longer available.' }, { status: 404 });
      offeringName = cls.name;
      unitPrice = Number(cls.price) || 0;
    } else {
      const svc = await sr.entities.PublicService.get(offeringId).catch(() => null);
      if (!svc) return Response.json({ error: 'Selected service is no longer available.' }, { status: 404 });
      offeringName = svc.name;
      unitPrice = Number(svc.price) || 0;
    }

    const amount = Math.round(unitPrice * partySize * 100) / 100;

    // If a (public) user is logged in, link the booking to their account.
    let userId = '';
    try {
      const u = await base44.auth.me();
      if (u && u.id) userId = u.id;
    } catch { /* anonymous booking */ }

    const booking = await sr.entities.PublicBooking.create({
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      offering_type: offeringType,
      offering_id: offeringId,
      offering_name: offeringName,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      party_size: partySize,
      notes,
      status: 'quoted',
      quote_id: '',
      user_id: userId,
      ip_hash: ipHash
    });

    const quote = await sr.entities.Quote.create({
      booking_id: booking.id,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      offering_type: offeringType,
      offering_id: offeringId,
      offering_name: offeringName,
      preferred_date: preferredDate,
      preferred_time: preferredTime,
      party_size: partySize,
      amount,
      status: 'pending',
      assigned_to: preferredInstructor,
      notes: ''
    });

    await sr.entities.PublicBooking.update(booking.id, { quote_id: quote.id });

    return Response.json({
      booking_id: booking.id,
      quote_id: quote.id,
      offering_name: offeringName,
      amount,
      party_size: partySize
    });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}