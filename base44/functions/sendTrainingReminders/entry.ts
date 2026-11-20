import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { sendPushToUser } from '../../shared/push.ts';
import { authenticateAdmin } from '../../shared/auth.ts';

export default async function(req: Request): Promise<Response> {
  try {
    const base44 = createClientFromRequest(req);
    const { status, error } = await authenticateAdmin(base44);
    if (status) return Response.json({ error }, { status });
    const sr = base44.asServiceRole;

    const [progress, staff] = await Promise.all([
      sr.entities.CourseProgress.list('-created_date', 5000),
      sr.entities.StaffProfile.list('-created_date', 5000),
    ]);

    const staffById: Record<string, any> = {};
    for (const s of staff || []) staffById[s.id] = s;

    // Group incomplete training courses per staff member
    const byStaff: Record<string, { name: string; courses: string[] }> = {};
    for (const p of progress || []) {
      if (p.status === 'completed') continue;
      if (!byStaff[p.staff_id]) byStaff[p.staff_id] = { name: p.staff_name || '', courses: [] };
      byStaff[p.staff_id].courses.push(p.class_type_name || 'a course');
    }

    let pushed = 0;
    let emailed = 0;
    for (const staffId of Object.keys(byStaff)) {
      const s = staffById[staffId];
      if (!s) continue;
      const courses = byStaff[staffId].courses;
      const count = courses.length;
      const names = courses.slice(0, 5).join(', ');
      const title = 'Training reminder';
      const content = `You have ${count} incomplete training course(s): ${names}. Open the Training Center to continue.`;

      if (s.user_id) {
        const ok = await sendPushToUser(sr, s.user_id, title, content, 'Open Training', '/training');
        if (ok) pushed++;
      }
      if (s.email) {
        await sr.integrations.Core.SendEmail({
          to: s.email,
          subject: title,
          body: `Hello ${s.full_name || ''},\n\n${content}\n\n- RedCross Class Manager`,
        });
        emailed++;
      }
    }

    return Response.json({ staffReminded: Object.keys(byStaff).length, pushed, emailed });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}