import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Records attendance + notes for a past class. Admins may complete any class;
// an instructor may only complete a class assigned to their own staff profile.
// Nothing else on the schedule can be changed through this function.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const classId = typeof body.scheduled_class_id === 'string' ? body.scheduled_class_id : '';
    const notes = typeof body.notes === 'string' ? body.notes.slice(0, 4000) : '';
    const attendance = Number(body.attendance_count);

    if (!classId) return Response.json({ error: 'scheduled_class_id is required' }, { status: 400 });
    if (!Number.isFinite(attendance) || attendance < 0 || attendance > 500) {
      return Response.json({ error: 'attendance_count must be between 0 and 500' }, { status: 400 });
    }

    const scheduled = await base44.asServiceRole.entities.ScheduledClass
      .get(classId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!scheduled) return Response.json({ error: 'Class not found' }, { status: 404 });

    const isAdmin = user.role === 'admin' || user.role === 'owner';
    if (!isAdmin) {
      const profiles = await base44.asServiceRole.entities.StaffProfile.filter({ user_id: user.id });
      const mine = Array.isArray(profiles) ? profiles[0] : null;
      if (!mine || mine.id !== scheduled.instructor_id) {
        return Response.json({ error: 'Not your assigned class' }, { status: 403 });
      }
    }

    const updated = await base44.asServiceRole.entities.ScheduledClass.update(classId, {
      notes,
      attendance_count: attendance,
      status: 'completed',
    });

    return Response.json({ id: updated.id, status: updated.status });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}