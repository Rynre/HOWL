// The developer role preview is an admin-only tool. A preview saved on the
// device must never outrank the real role of a non-admin account.
export const PREVIEW_KEY = 'dev_role_preview';

export function canUseRolePreview(user) {
  return user?.role === 'admin' || user?.role === 'owner';
}

export function readRolePreview(user) {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem(PREVIEW_KEY) || '';
  if (!stored) return '';
  if (!canUseRolePreview(user)) {
    localStorage.removeItem(PREVIEW_KEY);
    return '';
  }
  return stored;
}

export function clearRolePreview() {
  if (typeof window !== 'undefined') localStorage.removeItem(PREVIEW_KEY);
}