import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Every signed-in employee gets a linked staff record the first time they land
// in the app. Runs for the caller only, so it never touches another account.
const EMPLOYEE_ROLES = ['instructor', 'user'];
const DEFAULT_JOB_LEVEL = 'Emergency Medical Response Instructor';

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const sr = base44.asServiceRole;
    const email = String(user.email || '').trim().toLowerCase();
    let current = user;

    if (!String(current.full_name || '').trim() && email) {
      current = await sr.entities.User.update(user.id, { full_name: email.split('@')[0] });
    }

    let profile = null;
    if (EMPLOYEE_ROLES.includes(current.role)) {
      const mine = await sr.entities.StaffProfile.filter({ user_id: user.id }, { limit: 1 });
      profile = mine.items[0] || null;

      // Reuse a profile an admin already created for this email instead of
      // creating a duplicate.
      if (!profile && email) {
        const byEmail = await sr.entities.StaffProfile.filter({ email }, { limit: 5 });
        const unlinked = byEmail.items.find((p) => !p.user_id);
        if (unlinked) profile = await sr.entities.StaffProfile.update(unlinked.id, { user_id: user.id });
      }

      if (!profile) {
        profile = await sr.entities.StaffProfile.create({
          full_name: String(current.full_name || email.split('@')[0]),
          preferred_name: current.preferred_name || '',
          pronouns: current.pronouns || '',
          avatar_url: current.avatar_url || '',
          email,
          user_id: user.id,
          job_level: DEFAULT_JOB_LEVEL,
          employment_status: 'Full-Time',
          hire_date: new Date().toISOString().slice(0, 10),
          active: true,
        });
      }
    }

    return Response.json({ user: current, profile });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}