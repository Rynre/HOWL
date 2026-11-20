import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { normalizeUsername, validUsername } from '../../shared/employeeInvite.ts';
import { employeeSetupState } from '../../shared/employeeSetup.ts';

// Bind a username only to the verified account making this request. Native
// invitations are managed by the platform, not the EmployeeInvite entity.
// Never create users, change passwords, or assign roles here.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const expectedEmail = String(body.email || user.email || '').trim().toLowerCase();
    if (expectedEmail !== String(user.email || '').trim().toLowerCase()) {
      return Response.json({ error: 'Sign in and verify the same email address used for account setup.' }, { status: 403 });
    }
    const username = normalizeUsername(body.username);
    if (!validUsername(username)) {
      return Response.json({ status: 'invalid_username' });
    }

    const sr = base44.asServiceRole;
    const { email, alias, invite, canClaim } = await employeeSetupState(base44, user);
    if (!canClaim) {
      return Response.json({ error: 'Verify your account email before completing setup.' }, { status: 403 });
    }
    if (alias) {
      return Response.json({ status: 'already_setup', username: alias.username });
    }

    const taken = await sr.entities.LoginAlias.filter({ username }, { limit: 1 });
    if (taken.items.length) return Response.json({ status: 'username_taken' });

    await sr.entities.LoginAlias.create({
      username,
      email,
      display_name: user.full_name || invite?.full_name || '',
      active: true,
    });

    if (invite) {
      await sr.entities.EmployeeInvite.update(invite.id, {
        used_at: new Date().toISOString(),
        username,
      });
    }

    return Response.json({ status: 'ok', username });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}