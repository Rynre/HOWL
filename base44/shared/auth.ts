// BASE44-SEAM (service role): every caller of this module holds a `base44.asServiceRole` client,
// which bypasses entity access rules. When porting, give these functions an explicit privileged
// database connection instead of relaxing the user-facing rules.
// Shared authorization guards for workflow-triggered maintenance functions.
// This app requires login, so an authenticated caller is available inside these
// functions. We gate on base44.auth.me() (and admin role where appropriate)
// rather than any shared secret.

type AuthResult = { user: any; status: 401 | 403 | null; error: string | null };

export async function authenticate(base44: any): Promise<AuthResult> {
  let user: any = null;
  try { user = await base44.auth.me(); } catch { user = null; }
  if (!user) return { user: null, status: 401, error: 'Unauthorized' };
  return { user, status: null, error: null };
}

export async function authenticateAdmin(base44: any): Promise<AuthResult> {
  const { user, status, error } = await authenticate(base44);
  if (status) return { user, status, error };
  if (user.role !== 'admin' && user.role !== 'owner') {
    return { user, status: 403, error: 'Forbidden' };
  }
  return { user, status: null, error: null };
}