import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { employeeSetupState } from '../../shared/employeeSetup.ts';

// Both native App Users invitations and custom invitations use this gate.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const { alias, invite, needsSetup } = await employeeSetupState(base44, user);
    return Response.json({
      needs_setup: needsSetup,
      username: alias?.username || '',
      role: invite?.role || user.role || 'instructor',
      full_name: invite?.full_name || user.full_name || '',
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}