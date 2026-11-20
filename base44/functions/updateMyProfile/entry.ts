import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Personal profile fields live on the account so every user has a profile, with
// the linked staff record kept in step for directories, shifts and timekeeping.
const USER_FIELDS = ['preferred_name', 'pronouns', 'bio', 'avatar_url'];
const PROFILE_FIELDS = ['birthday', 'hobbies', 'interests', 'emergency_contact', 'phone'];

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const sr = base44.asServiceRole;

    const userUpdate: any = {};
    for (const key of USER_FIELDS) {
      if (body[key] !== undefined) userUpdate[key] = String(body[key] ?? '').slice(0, 2000);
    }
    if (Object.keys(userUpdate).length) {
      await sr.entities.User.update(user.id, userUpdate);
    }

    const { items } = await sr.entities.StaffProfile.filter({ user_id: user.id }, { limit: 1 });
    const profile = items[0] || null;

    const update: any = {};
    for (const key of PROFILE_FIELDS) {
      if (body[key] !== undefined) update[key] = body[key];
    }
    if (body.bio !== undefined) update.about = userUpdate.bio;
    if (body.preferred_name !== undefined) update.preferred_name = userUpdate.preferred_name;
    if (body.pronouns !== undefined) update.pronouns = userUpdate.pronouns;
    if (body.avatar_url !== undefined) update.avatar_url = userUpdate.avatar_url;

    // A name change is only REQUESTED — it is never applied to full_name here.
    if (body.clear_name_request) {
      update.name_change_request = '';
      update.name_change_requested_at = '';
    } else if (typeof body.name_change_request === 'string' && body.name_change_request.trim()) {
      update.name_change_request = body.name_change_request.trim();
      update.name_change_requested_at = new Date().toISOString();
    }

    if (profile && Object.keys(update).length) {
      await sr.entities.StaffProfile.update(profile.id, update);
    }

    // Keep upcoming shifts and availability showing the new display name.
    if (profile && body.preferred_name !== undefined) {
      const name = String(userUpdate.preferred_name || '').trim() || profile.full_name;
      await sr.entities.Shift.updateMany({ staff_id: profile.id }, { $set: { staff_name: name } });
      await sr.entities.Availability.updateMany({ staff_id: profile.id }, { $set: { staff_name: name } });
    }

    const fresh = await base44.auth.me().catch(() => user);
    return Response.json({ ok: true, user: fresh });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}