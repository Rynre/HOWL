import { useAuth } from '@/lib/AuthContext';
import { readRolePreview } from '@/lib/rolePreview';

// Effective role for the current account, honoring the dev role preview switcher
// so the UI gates exactly like the real role would. Only Admin/Owner accounts
// can preview, so a non-admin's saved value is ignored and cleared.
export default function usePermissions() {
  const { user } = useAuth();
  const preview = readRolePreview(user);
  const role = preview || user?.role || 'instructor';
  const isAdmin = role === 'admin' || role === 'owner';
  return { user, role, isAdmin, isStaff: !isAdmin };
}