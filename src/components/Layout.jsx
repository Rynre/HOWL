import React, { useState, useEffect } from 'react';
import { NavLink, Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '@/lib/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { motion } from 'framer-motion';
import { Calendar, Users, DollarSign, LayoutDashboard, GraduationCap, Clock, LogOut, Award, Boxes, CalendarClock, Briefcase, Eye, LogIn, KeyRound, UserPlus, BookOpen, ShieldAlert, FileText, Wallet, Megaphone, MessageSquare, UserCircle, ChevronLeft, ClipboardList, ShieldCheck } from 'lucide-react';
import PullToRefresh from '@/components/mobile/PullToRefresh';
import OfflineStatusBar from '@/components/offline/OfflineStatusBar';
import usePageAccess from '@/hooks/usePageAccess';
import { getRefreshHandler } from '@/lib/refreshRegistry';
import { canUseRolePreview, readRolePreview, clearRolePreview, PREVIEW_KEY } from '@/lib/rolePreview';
import Dashboard from '@/pages/Dashboard';
import Schedule from '@/pages/Schedule';
import InstructorPortal from '@/pages/InstructorPortal';
import Messages from '@/pages/Messages';
import MyProfile from '@/pages/MyProfile';

const ALL_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, page: 'dashboard' },
  { to: '/schedule', label: 'Schedule', icon: Calendar, page: 'schedule' },
  { to: '/staff', label: 'Staff Profiles', icon: Users, page: 'staff' },
  { to: '/certifications', label: 'Certifications', icon: Award, page: 'certifications' },
  { to: '/catalog', label: 'Class Catalog', icon: GraduationCap, page: 'catalog' },
  { to: '/training', label: 'Training Center', icon: BookOpen, page: 'training' },
  { to: '/portal', label: 'Instructor Portal', icon: Clock, page: 'portal' },
  { to: '/my-profile', label: 'My Profile', icon: UserCircle, page: 'my-profile' },
  { to: '/staff-hub', label: 'Staff Hub', icon: Briefcase, page: 'staff-hub' },
  { to: '/ledger', label: 'Money Ledger', icon: DollarSign, page: 'ledger' },
  { to: '/payroll', label: 'Payroll', icon: Wallet, page: 'payroll' },
  { to: '/equipment', label: 'Equipment', icon: Boxes, page: 'equipment' },
  { to: '/safety', label: 'Safety', icon: ShieldAlert, page: 'safety' },
  { to: '/forms', label: 'Digital Forms', icon: FileText, page: 'forms' },
  { to: '/announcements', label: 'Announcements', icon: Megaphone, page: 'announcements' },
  { to: '/messages', label: 'Messages', icon: MessageSquare, page: 'messages' },
  { to: '/quotes', label: 'Bookings & Quotes', icon: ClipboardList, page: 'quotes' },
  { to: '/login-activity', label: 'Login Activity', icon: LogIn, page: 'login-activity' },
  { to: '/login-aliases', label: 'Login Usernames', icon: KeyRound, page: 'login-aliases' },
  { to: '/invitations', label: 'Invitations', icon: UserPlus, page: 'invitations' },
  { to: '/permissions', label: 'Permissions', icon: ShieldCheck, page: 'permissions' },
];

const BOTTOM_NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true, page: 'dashboard' },
  { to: '/schedule', label: 'Schedule', icon: Calendar, page: 'schedule' },
  { to: '/portal', label: 'Portal', icon: Clock, page: 'portal' },
  { to: '/messages', label: 'Messages', icon: MessageSquare, page: 'messages' },
  { to: '/my-profile', label: 'Profile', icon: UserCircle, page: 'my-profile' },
];

const ROLE_LANDING = {
  owner: '/',
  admin: '/',
  instructor: '/',
  user: '/',
};

// Keep-alive tab pages (mobile only): mounted once, shown/hidden by visibility.
const TAB_PAGES = [
  { path: '/', Comp: Dashboard, page: 'dashboard' },
  { path: '/schedule', Comp: Schedule, page: 'schedule' },
  { path: '/portal', Comp: InstructorPortal, page: 'portal' },
  { path: '/messages', Comp: Messages, page: 'messages' },
  { path: '/my-profile', Comp: MyProfile, page: 'my-profile' },
];
const TAB_PATHS = new Set(TAB_PAGES.map((t) => t.path));
const TITLE_MAP = Object.fromEntries(ALL_NAV.map((n) => [n.to, n.label]));

function getRole(user) {
  const r = user?.role;
  if (r === 'owner' || r === 'admin' || r === 'instructor') return r;
  return 'instructor';
}

export default function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const [previewRole, setPreviewRole] = useState(() => readRolePreview(user));
  const [seenTabs, setSeenTabs] = useState(new Set());
  const realRole = getRole(user);
  // Developer role preview is an admin/owner tool only; staff always get their
  // own role even if a preview value was left on this device.
  const canPreview = canUseRolePreview(user);
  const role = (canPreview && previewRole) || realRole;
  // Page access comes from the role's permission set (Permission & Role
  // Management → Page Access). Admins and owners always see everything.
  const { can, loading: accessLoading } = usePageAccess();
  const navItems = ALL_NAV.filter((n) => can(n.page));
  const allowedPaths = navItems.map((n) => n.to);
  const bottomNav = BOTTOM_NAV.filter((n) => can(n.page));
  const tabPages = TAB_PAGES.filter((t) => can(t.page));

  const changePreview = (r) => {
    if (!canPreview) return;
    if (!r) { clearRolePreview(); setPreviewRole(''); navigate(ROLE_LANDING[realRole]); }
    else { localStorage.setItem(PREVIEW_KEY, r); setPreviewRole(r); navigate(ROLE_LANDING[r]); }
  };

  // Drop a preview saved by an account that no longer has preview access.
  useEffect(() => {
    if (!canPreview && previewRole) {
      clearRolePreview();
      setPreviewRole('');
    }
  }, [canPreview, previewRole]);

  // Lazily mount keep-alive tabs: a tab is mounted the first time it becomes
  // active, then stays mounted (hidden) so its state/scroll is preserved.
  useEffect(() => {
    if (isMobile && TAB_PATHS.has(location.pathname)) {
      setSeenTabs((prev) => (prev.has(location.pathname) ? prev : new Set(prev).add(location.pathname)));
    }
  }, [location.pathname, isMobile]);

  if (accessLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!allowedPaths.includes(location.pathname)) {
    return <Navigate to={navItems[0]?.to || '/my-profile'} replace />;
  }

  const isTabRoute = TAB_PATHS.has(location.pathname);
  const title = TITLE_MAP[location.pathname] || 'HOWL';
  const isSubPage = !isTabRoute;

  return (
    <div className="staff-shell min-h-screen flex">
      <aside className="w-60 bg-white border-r border-neutral-200 flex-col fixed h-full hidden md:flex">
        <div className="px-5 py-5 border-b border-neutral-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="font-semibold text-sm text-neutral-900 leading-tight">HOWL</h1>
              <p className="text-[11px] text-neutral-500 leading-tight">Class Manager</p>
            </div>
          </div>
        </div>
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'
                  }`
                }
              >
                <Icon className="w-4.5 h-4.5" strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </nav>
        <div className="px-3 py-3 border-t border-neutral-200">
          {canPreview && (
            <div className="mb-2 px-1">
              <label className="flex items-center gap-1.5 text-[10px] font-semibold uppercase text-amber-600 mb-1">
                <Eye className="w-3 h-3" /> Dev Role Preview
              </label>
              <select
                value={previewRole || ''}
                onChange={(e) => changePreview(e.target.value)}
                className="w-full h-7 text-xs border border-neutral-200 rounded-md px-2 bg-neutral-50 capitalize"
              >
                <option value="">Real ({realRole})</option>
                <option value="owner">Owner / Developer</option>
                <option value="admin">Admin / Management</option>
                <option value="instructor">Staff / Instructor</option>
              </select>
            </div>
          )}
          <div className="flex items-center gap-2 px-1">
            <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-xs font-semibold text-neutral-600 shrink-0">
              {user?.email?.charAt(0).toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-neutral-700 truncate">{user?.email || 'User'}</p>
              <p className="text-[11px] text-neutral-400 capitalize">{role}</p>
            </div>
            <button onClick={() => logout()} className="text-neutral-400 hover:text-red-600 transition-colors p-1.5" title="Log out">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      <main className="flex-1 md:ml-60 overflow-hidden md:overflow-auto safe-pt pb-20 md:pb-0 flex flex-col">
        <OfflineStatusBar />

        {/* Sticky mobile header */}
        <header className="md:hidden flex-none z-40 bg-white/90 backdrop-blur border-b border-neutral-200">
          <div className="flex items-center gap-2 h-12 px-2">
            {isSubPage ? (
              <button onClick={() => navigate(-1)} className="tap-target p-2 -ml-1 text-neutral-700" aria-label="Back">
                <ChevronLeft className="w-5 h-5" />
              </button>
            ) : (
              <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center shrink-0">
                <GraduationCap className="w-5 h-5 text-white" />
              </div>
            )}
            <h1 className="text-base font-semibold text-neutral-900 truncate">{title}</h1>
          </div>
        </header>

        {/* Content area */}
        <div className="flex-1 min-h-0">
          {/* Mobile keep-alive tabs */}
          {isMobile && tabPages.map(({ path, Comp }) => {
            const isActive = location.pathname === path;
            const isSeen = seenTabs.has(path);
            if (!isSeen && !isActive) return null;
            const handler = getRefreshHandler(path);
            return (
              <motion.div
                key={path}
                animate={isActive ? { x: 0, opacity: 1 } : { x: 16, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className={isActive ? 'h-full' : 'hidden'}
              >
                <PullToRefresh
                  onRefresh={handler ? () => handler() : null}
                  className="h-full overflow-y-auto overscroll-y-contain"
                >
                  <Comp />
                </PullToRefresh>
              </motion.div>
            );
          })}

          {/* Outlet: desktop always; mobile non-tab routes */}
          {(!isMobile || !isTabRoute) && (
            <motion.div
              key={location.pathname}
              initial={isMobile ? { x: 24, opacity: 0 } : false}
              animate={{ x: 0, opacity: 1 }}
              transition={{ duration: 0.22 }}
              className={isMobile ? 'h-full overflow-y-auto' : ''}
            >
              <Outlet />
            </motion.div>
          )}
        </div>
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-white border-t border-neutral-200 safe-bottom">
        <div className="flex items-stretch justify-around max-w-md mx-auto">
          {bottomNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `tap-target flex flex-col items-center justify-center gap-1 flex-1 py-2 text-[10px] font-medium transition-colors ${
                    isActive ? 'text-blue-600' : 'text-neutral-500'
                  }`
                }
              >
                <Icon className="w-5 h-5" strokeWidth={2} />
                {item.label}
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}