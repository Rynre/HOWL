import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { inviteState } from '../../shared/employeeInvite.ts';

// Tells the setup page whether a platform login already exists for the invited
// address, so it never asks for a code that cannot be sent. Only resolved when
// an unused invitation exists for that exact address.
async function accountStateFor(sr, email) {
  const users = await sr.entities.User.filter({ email });
  const user = users[0];
  if (!user) return 'none';
  return user.is_verified === true ? 'verified' : 'unverified';
}

// Custom invitations are checked by their random token. Native App Users
// invitations are owned by the platform and have no EmployeeInvite record.
// An email address alone is not proof of an invitation or email ownership:
// send it through platform registration and OTP, never a public record lookup.
export default async function (req) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    if (!token) {
      if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        return Response.json({ status: 'invalid' });
      }
      const base44 = createClientFromRequest(req);
      const sr = base44.asServiceRole;
      const { items } = await sr.entities.EmployeeInvite.filter({ email }, { sort: '-created_date', limit: 1 });
      const pending = inviteState(items[0]) === 'valid';
      const account_state = pending ? await accountStateFor(sr, email) : 'unknown';
      return Response.json({ status: 'verification_required', email, account_state });
    }

    const base44 = createClientFromRequest(req);
    const sr = base44.asServiceRole;

    if (token.length < 32 || token.length > 256) return Response.json({ status: 'invalid' });
    const { items } = await sr.entities.EmployeeInvite.filter({ token }, { limit: 1 });
    const invite = items[0];
    if (!invite) return Response.json({ status: 'invalid' });
    const status = inviteState(invite);
    return Response.json({
      status,
      email: invite.email,
      full_name: invite.full_name || '',
      role: invite.role || 'instructor',
      expires_at: invite.expires_at,
      username: invite.username || '',
      account_state: status === 'valid' ? await accountStateFor(sr, invite.email) : 'unknown',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}