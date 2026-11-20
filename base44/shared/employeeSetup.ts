import { inviteState } from './employeeInvite.ts';

// Native App Users invitations do not create EmployeeInvite records. Resolve
// onboarding from the authenticated app account, never from an email or role
// supplied by the browser. Creating an alias does not change app permissions.
export async function employeeSetupState(base44, user) {
  const email = String(user.email || '').trim().toLowerCase();
  const sr = base44.asServiceRole;
  const [aliases, invites] = await Promise.all([
    sr.entities.LoginAlias.filter({ email }, { limit: 1 }),
    sr.entities.EmployeeInvite.filter({ email }, { sort: '-created_date', limit: 1 }),
  ]);
  const alias = aliases.items[0] || null;
  const latest = invites.items[0] || null;
  const invite = inviteState(latest) === 'valid' ? latest : null;
  const canClaim = Boolean(email && user.is_verified === true && !user.disabled && !user.is_service);
  // Existing builder collaborators keep their current access. Employees must
  // choose a username even when their invitation came from the dashboard.
  const needsSetup = canClaim && !alias && Boolean(invite || !user.collaborator_role);
  return { email, alias, invite, canClaim, needsSetup };
}