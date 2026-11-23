// Every staff-facing page. The employee entry is the default access set; an
// admin can override it per role in Permission & Role Management. Digital Forms
// remain read-only for staff roles. Admins and owners always have full access.
export const APP_PAGES = [
  { key: 'dashboard', label: 'Dashboard', path: '/', group: 'Overview', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'schedule', label: 'Schedule', path: '/schedule', group: 'Training', employee: { view: true, create: true, edit: false, delete: false } },
  { key: 'catalog', label: 'Class Catalog', path: '/catalog', group: 'Training', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'training', label: 'Training Center', path: '/training', group: 'Training', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'certifications', label: 'Certifications', path: '/certifications', group: 'Training', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'staff', label: 'Staff Profiles', path: '/staff', group: 'People', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'portal', label: 'Instructor Portal', path: '/portal', group: 'People', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'my-profile', label: 'My Profile', path: '/my-profile', group: 'People', employee: { view: true, create: false, edit: true, delete: false } },
  { key: 'staff-hub', label: 'Staff Hub', path: '/staff-hub', group: 'People', employee: { view: true, create: true, edit: true, delete: true } },
  { key: 'ledger', label: 'Money Ledger', path: '/ledger', group: 'Operations', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'equipment', label: 'Equipment', path: '/equipment', group: 'Operations', employee: { view: true, create: false, edit: true, delete: false } },
  { key: 'safety', label: 'Safety', path: '/safety', group: 'Operations', employee: { view: true, create: true, edit: false, delete: false } },
  { key: 'forms', label: 'Digital Forms', path: '/forms', group: 'Operations', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'announcements', label: 'Announcements', path: '/announcements', group: 'Communication', employee: { view: true, create: false, edit: false, delete: false } },
  { key: 'messages', label: 'Messages', path: '/messages', group: 'Communication', employee: { view: true, create: true, edit: false, delete: false } },
  { key: 'payroll', label: 'Payroll', path: '/payroll', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
  { key: 'quotes', label: 'Bookings & Quotes', path: '/quotes', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
  { key: 'login-activity', label: 'Login Activity', path: '/login-activity', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
  { key: 'login-aliases', label: 'Login Usernames', path: '/login-aliases', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
  { key: 'invitations', label: 'Invitations', path: '/invitations', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
  { key: 'permissions', label: 'Permissions', path: '/permissions', group: 'Administration', employee: { view: false, create: false, edit: false, delete: false } },
];

export const PAGE_KEYS = APP_PAGES.map((p) => p.key);

export function pageByKey(key) {
  return APP_PAGES.find((p) => p.key === key);
}

export function pageByPath(path) {
  return APP_PAGES.find((p) => p.path === path);
}

export function defaultAccessFor(isAdmin) {
  const map = {};
  APP_PAGES.forEach((p) => {
    map[p.key] = isAdmin
      ? { view: true, create: true, edit: true, delete: true }
      : { ...p.employee };
  });
  return map;
}

export const STAFF_FORMS_ACCESS = Object.freeze({
  view: true,
  create: false,
  edit: false,
  delete: false,
});

export function applyRoleRestrictions(access, isAdmin) {
  return isAdmin ? access : { ...access, forms: { ...STAFF_FORMS_ACCESS } };
}
