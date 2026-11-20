import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { sendPushToUser } from '../../shared/push.ts';
import { authenticateAdmin } from '../../shared/auth.ts';

function fmt(iso: string): string {
  if (!iso) return 'TBD';
  const d = new Date(iso);
  return d.toLocaleString('en-US', { weekday: 'short', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export default async function(req: Request): Promise<Response> {
  try {
    const body: any = await req.json().catch(() => ({}));
    const base44 = createClientFromRequest(req);
    const { status, error } = await authenticateAdmin(base44);
    if (status) return Response.json({ error }, { status });
    const classId: string = body.class_id;
    const eventType: string = body.event_type || 'update';
    if (!classId) return Response.json({ error: 'class_id required' }, { status: 400 });

    const sr = base44.asServiceRole;

    const cls = await sr.entities.ScheduledClass.get(classId).catch(() => null);
    if (!cls) return Response.json({ skipped: true, reason: 'class not found (may be deleted)' });
    if (cls.status === 'cancelled') return Response.json({ skipped: true, reason: 'cancelled class' });
    if (!cls.instructor_id) return Response.json({ skipped: true, reason: 'no instructor' });

    const instructor = await sr.entities.StaffProfile.get(cls.instructor_id).catch(() => null);
    if (!instructor) return Response.json({ skipped: true, reason: 'instructor not found' });

    const verb = eventType === 'create' ? 'scheduled' : 'updated';
    const title = `Class ${verb}`;
    const content = `${cls.class_type_name || 'Class'} on ${fmt(cls.start_time)} at ${cls.location || 'TBD'} has been ${verb}.`;

    let pushed = false;
    if (instructor.user_id) {
      pushed = await sendPushToUser(sr, instructor.user_id, title, content, 'View Schedule', '/schedule');
    }
    if (instructor.email) {
      await sr.integrations.Core.SendEmail({
        to: instructor.email,
        subject: title,
        body: `Hello ${instructor.full_name || ''},\n\n${content}\n\n- RedCross Class Manager`,
      });
    }

    return Response.json({ notified: true, pushed, instructor: instructor.full_name });
  } catch (error) {
    return Response.json({ error: (error as Error).message }, { status: 500 });
  }
}