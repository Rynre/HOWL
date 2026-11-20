// Built-in roles map to the permission-bearing `role` field; custom roles add a
// display name on top of whichever permission template they were created with.
export const PLATFORM_ROLES = [
  { value: 'user', label: 'Staff' },
  { value: 'instructor', label: 'Instructor' },
  { value: 'admin', label: 'Admin' },
  { value: 'owner', label: 'Owner' },
];

export const PERMISSION_TEMPLATES = [
  { value: 'employee', label: 'Employee-level', hint: 'Employee tools only' },
  { value: 'admin', label: 'Admin-level', hint: 'Full management access' },
];

export function isAdminRole(role) {
  return role === 'admin' || role === 'owner';
}

export function roleLabel(user) {
  const custom = String(user?.display_role || '').trim();
  if (custom) return custom;
  const match = PLATFORM_ROLES.find((r) => r.value === user?.role);
  return match?.label || 'Staff';
}

export function permissionLevelLabel(user) {
  return isAdminRole(user?.role) ? 'Admin-level' : 'Employee-level';
}

export function accountStatusLabel(user) {
  return user?.disabled ? 'Disabled' : 'Active';
}