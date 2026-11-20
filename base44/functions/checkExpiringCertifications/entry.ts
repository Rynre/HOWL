import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authenticateAdmin } from '../../shared/auth.ts';

const DAY = 24 * 60 * 60 * 1000;

function daysBetween(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / DAY);
}
function toDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const { status, error } = await authenticateAdmin(base44);
    if (status) return Response.json({ error }, { status });
    const sr = base44.asServiceRole;

    const [certs, staff, users] = await Promise.all([
      sr.entities.StaffCertification.list('-created_date', 5000),
      sr.entities.StaffProfile.list('-created_date', 5000),
      sr.entities.User.list(),
    ]);

    const emailByStaff: Record<string, string> = {};
    for (const s of staff || []) if (s.email) emailByStaff[s.id] = s.email;

    const adminEmails = [...new Set((users || []).filter((u) => u.role === 'admin' && u.email).map((u) => u.email))];

    const now = new Date();
    // Milestone reminders: one email when the cert enters each tier (90, 30, 7 days out, and on expiry).
    const THRESHOLDS = [90, 30, 7, 0];
    const toRemind: any[] = [];
    for (const c of certs || []) {
      if (!c.expiration_date) continue;
      const exp = new Date(c.expiration_date);
      const days = daysBetween(exp, now);
      if (days > THRESHOLDS[0]) continue; // not yet within 90 days
      let threshold = THRESHOLDS[THRESHOLDS.length - 1];
      for (const t of THRESHOLDS) { if (days <= t) { threshold = t; break; } }
      const tierStart = new Date(exp.getTime() - threshold * DAY); // when this milestone was reached
      const last = c.last_reminded_date ? new Date(c.last_reminded_date + 'T00:00:00Z') : null;
      const shouldRemind = !last || last.getTime() < tierStart.getTime();
      if (shouldRemind) toRemind.push(c);
    }

    let sent = 0;
    for (const c of toRemind) {
      const email = emailByStaff[c.staff_id] || (adminEmails[0] || '');
      if (!email) continue;
      const exp = new Date(c.expiration_date);
      const days = daysBetween(exp, now);
      const status = days < 0 ? 'has EXPIRED' : `expires in ${days} day(s)`;
      await sr.integrations.Core.SendEmail({
        to: email,
        subject: `Certification Reminder: ${c.certification_name} ${status}`,
        body: `Hello ${c.staff_name || ''},\n\nThis is an automated reminder that your certification "${c.certification_name}" (number: ${c.certification_number || 'n/a'}) ${status} on ${c.expiration_date}.\n\nPlease renew it as needed.\n\n- RedCross Class Manager`,
      });
      sent++;
      await sr.entities.StaffCertification.update(c.id, { last_reminded_date: toDateOnly(now) });
    }

    if (adminEmails.length && toRemind.length) {
      const lines = toRemind
        .map((c) => `- ${c.staff_name || 'Unknown'}: ${c.certification_name} (expires ${c.expiration_date})`)
        .join('\n');
      await sr.integrations.Core.SendEmail({
        to: adminEmails[0],
        subject: `Daily Certification Expiration Digest — ${toRemind.length} item(s)`,
        body: `The following certifications are within 90 days of expiration (or already expired):\n\n${lines}\n\n- RedCross Class Manager`,
      });
    }

    return Response.json({ reminded: sent, expiringOrExpired: toRemind.length, admins: adminEmails.length });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}