import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { authenticateAdmin } from '../../shared/auth.ts';

const DAY = 24 * 60 * 60 * 1000;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function fmt(iso) {
  const d = new Date(iso);
  const h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  const mm = d.getMinutes() < 10 ? '0' + d.getMinutes() : d.getMinutes();
  return `${DAYS[d.getDay()]} ${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm} ${ampm}`;
}

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const { status, error } = await authenticateAdmin(base44);
    if (status) return Response.json({ error }, { status });
    const sr = base44.asServiceRole;

    const [staff, shifts, classes, users] = await Promise.all([
      sr.entities.StaffProfile.filter({ active: true }),
      sr.entities.Shift.list('-start_time', 5000),
      sr.entities.ScheduledClass.list('-start_time', 5000),
      sr.entities.User.list(),
    ]);

    const adminEmails = [...new Set((users || []).filter((u) => u.role === 'admin' && u.email).map((u) => u.email))];
    const now = Date.now();
    const horizon = now + 2 * DAY;

    let sent = 0;
    for (const s of staff || []) {
      if (!s.email) continue;
      const inRange = (iso) => { const t = new Date(iso).getTime(); return t >= now && t <= horizon; };
      const myShifts = (shifts || []).filter((sh) => sh.staff_id === s.id && sh.status !== 'cancelled' && inRange(sh.start_time));
      const myClasses = (classes || []).filter((c) => c.instructor_id === s.id && c.status !== 'cancelled' && inRange(c.start_time));
      if (!myShifts.length && !myClasses.length) continue;
      const lines = [
        ...myShifts.map((sh) => `[Shift] ${fmt(sh.start_time)} - ${fmt(sh.end_time)} @ ${sh.location || 'TBD'}: ${sh.title || 'Shift'}`),
        ...myClasses.map((c) => `[Class] ${fmt(c.start_time)} - ${fmt(c.end_time)} @ ${c.location || 'TBD'}: ${c.class_type_name || 'Class'}`),
      ];
      await sr.integrations.Core.SendEmail({
        to: s.email,
        subject: 'Your Upcoming Schedule (next 2 days)',
        body: `Hello ${s.full_name || ''},\n\nHere is your upcoming schedule:\n\n${lines.join('\n')}\n\n- RedCross Class Manager`,
      });
      sent++;
    }

    // Admin digest: all upcoming shifts in the next 7 days
    if (adminEmails.length) {
      const upcoming = (shifts || [])
        .filter((sh) => sh.status !== 'cancelled' && new Date(sh.start_time).getTime() >= now && new Date(sh.start_time).getTime() <= now + 7 * DAY)
        .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
      if (upcoming.length) {
        const body = upcoming.map((sh) => `- ${fmt(sh.start_time)} ${sh.staff_name || ''}: ${sh.title || 'Shift'} @ ${sh.location || 'TBD'}`).join('\n');
        await sr.integrations.Core.SendEmail({
          to: adminEmails[0],
          subject: `Upcoming Shifts Digest — ${upcoming.length} shift(s)`,
          body: `Upcoming shifts (next 7 days):\n\n${body}\n\n- RedCross Class Manager`,
        });
      }
    }

    return Response.json({ staffNotified: sent, admins: adminEmails.length });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}