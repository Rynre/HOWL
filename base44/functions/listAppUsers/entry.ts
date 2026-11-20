import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Admin/Owner-only directory used by Permission & Role Management. Returns only
// the fields that screen needs — never credentials, tokens or private notes.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const actor = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!actor) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'owner'].includes(actor.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const users = await base44.asServiceRole.entities.User.list('-created_date', 500);
    const people = (users || [])
      .filter((u) => !u.is_service)
      .map((u) => ({
        id: u.id,
        email: u.email || '',
        full_name: u.full_name || '',
        preferred_name: u.preferred_name || '',
        role: u.role,
        display_role: u.display_role || '',
        custom_role_id: u.custom_role_id || '',
        disabled: Boolean(u.disabled),
        created_date: u.created_date || '',
      }));

    return Response.json({ users: people });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}