import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Role changes are made only by an Admin or Owner. A custom role inherits its
// permission template: the account gets the matching built-in role, while the
// custom name is kept for display. The account's own access is never widened by
// this function beyond the platform role it assigns.
const PLATFORM_ROLES = ['user', 'instructor', 'admin', 'owner'];
const EMPLOYEE_ROLES = ['instructor', 'user'];
const DEFAULT_JOB_LEVEL = 'Emergency Medical Response Instructor';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const actor = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'owner'].includes(actor.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const userId = String(body.user_id || '').trim();
    if (!userId) return Response.json({ error: 'user_id is required' }, { status: 400 });

    const sr = base44.asServiceRole;
    const target = await sr.entities.User.get(userId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!target) return Response.json({ error: 'User not found' }, { status: 404 });

    const update: any = {};
    const customRoleId = String(body.custom_role_id || '').trim();
    let newRole = '';

    if (customRoleId) {
      const custom = await sr.entities.CustomRole.get(customRoleId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!custom) return Response.json({ error: 'Role not found' }, { status: 404 });
      if (custom.active === false) return Response.json({ error: 'That role is no longer active' }, { status: 400 });
      newRole = custom.template === 'admin' ? 'admin' : 'instructor';
      update.role = newRole;
      update.display_role = custom.name;
      update.custom_role_id = custom.id;
    } else {
      newRole = String(body.role || '').trim();
      if (!PLATFORM_ROLES.includes(newRole)) return Response.json({ error: 'Unknown role' }, { status: 400 });
      update.role = newRole;
      update.display_role = '';
      update.custom_role_id = '';
    }

    if (newRole === 'owner' && actor.role !== 'owner') {
      return Response.json({ error: 'Only an owner can assign the owner role' }, { status: 403 });
    }
    if (target.role === 'owner' && actor.role !== 'owner') {
      return Response.json({ error: 'Only an owner can change an owner account' }, { status: 403 });
    }
    if (userId === actor.id && !['admin', 'owner'].includes(newRole)) {
      return Response.json({ error: 'You cannot remove your own admin access' }, { status: 400 });
    }

    const updated = await sr.entities.User.update(userId, update);

    if (EMPLOYEE_ROLES.includes(newRole)) {
      const { items } = await sr.entities.StaffProfile.filter({ user_id: userId }, { limit: 1 });
      if (!items.length) {
        await sr.entities.StaffProfile.create({
          full_name: String(target.full_name || String(target.email || '').split('@')[0]),
          preferred_name: target.preferred_name || '',
          pronouns: target.pronouns || '',
          avatar_url: target.avatar_url || '',
          email: target.email || '',
          user_id: userId,
          job_level: DEFAULT_JOB_LEVEL,
          employment_status: 'Full-Time',
          hire_date: new Date().toISOString().slice(0, 10),
          active: true,
        });
      }
    }

    return Response.json({ ok: true, user: updated });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}