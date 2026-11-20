import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import Staff from '@/pages/Staff';
import ClassCatalog from '@/pages/ClassCatalog';
import Schedule from '@/pages/Schedule';
import InstructorPortal from '@/pages/InstructorPortal';
import Ledger from '@/pages/Ledger';
import Certifications from '@/pages/Certifications';
import Equipment from '@/pages/Equipment';
import StaffHub from '@/pages/StaffHub';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
// Add page imports here
import LoginActivity from '@/pages/LoginActivity';
import TrainingCenter from '@/pages/TrainingCenter';
import PublicHome from '@/pages/public/PublicHome';
import PublicBooking from '@/pages/public/PublicBooking';
import PublicClasses from '@/pages/public/PublicClasses';
import PublicInstructor from '@/pages/public/PublicInstructor';
import PublicAbout from '@/pages/public/PublicAbout';
import PublicLayout from '@/components/public/PublicLayout';
import Quotes from '@/pages/Quotes';

import Safety from '@/pages/Safety';
import DigitalForms from '@/pages/DigitalForms';
import Payroll from '@/pages/Payroll';
import Announcements from '@/pages/Announcements';
import Messages from '@/pages/Messages';
import MyProfile from '@/pages/MyProfile';
import LoginAliases from '@/pages/LoginAliases';
import Permissions from '@/pages/Permissions';
import Invitations from '@/pages/Invitations';
import Invite from '@/pages/Invite';
import EmployeeSetup from '@/pages/EmployeeSetup';
import SetupGate from '@/components/SetupGate';
import ProtectedRoute from '@/components/ProtectedRoute';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, user } = useAuth();

  // Show loading spinner while checking app public settings or auth
  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (authError?.type === 'user_not_registered') {
    return <UserNotRegisteredError />;
  }

  // An invitation (or a sign-up handoff) landing on any other path goes straight
  // to account setup — never the public website.
  const incomingParams = new URLSearchParams(window.location.search);
  const inviteSignal = ['invite', 'invite_token', 'invitation', 'token', 'email'].some((key) =>
    incomingParams.has(key)
  );
  if (!user && inviteSignal) {
    return <Navigate to={`/invite${incomingParams.toString() ? `?${incomingParams.toString()}` : ''}`} replace />;
  }

  // Signed-out visitors only ever get the customer-facing website. The staff
  // shell is never mounted for them, and a direct URL to a staff page sends
  // them to Employee Login instead of rendering the page.
  if (!user) {
    return (
      <Routes>
        <Route element={<PublicLayout />}>
          <Route path="/" element={<PublicHome />} />
          <Route path="/about" element={<PublicAbout />} />
          <Route path="/booking" element={<PublicBooking />} />
          <Route path="/classes" element={<PublicClasses />} />
          <Route path="/instructor/:id" element={<PublicInstructor />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Route>
      </Routes>
    );
  }

  // Render the main app
  return (
    <Routes>
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login?returnTo=%2Fwelcome" replace />} />}>
      <Route path="/welcome" element={<EmployeeSetup />} />
        <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/schedule" element={<Schedule />} />
        <Route path="/staff" element={<Staff />} />
        <Route path="/certifications" element={<Certifications />} />
        <Route path="/catalog" element={<ClassCatalog />} />
        <Route path="/portal" element={<InstructorPortal />} />
        <Route path="/ledger" element={<Ledger />} />
        <Route path="/equipment" element={<Equipment />} />
        <Route path="/staff-hub" element={<StaffHub />} />
        <Route path="/login-activity" element={<LoginActivity />} />
        <Route path="/training" element={<TrainingCenter />} />
        <Route path="/safety" element={<Safety />} />
        <Route path="/forms" element={<DigitalForms />} />
        <Route path="/payroll" element={<Payroll />} />
        <Route path="/announcements" element={<Announcements />} />
        <Route path="/messages" element={<Messages />} />
        <Route path="/my-profile" element={<MyProfile />} />
        <Route path="/quotes" element={<Quotes />} />
        <Route path="/login-aliases" element={<LoginAliases />} />
        <Route path="/permissions" element={<Permissions />} />
        <Route path="/invitations" element={<Invitations />} />
        </Route>
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <ScrollToTop />
          <Routes>
            <Route element={<SetupGate />}>
            <Route path="/login" element={<Login />} />
            <Route path="/invite" element={<Invite />} />
            <Route path="/register" element={<Register />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/public" element={<PublicLayout />}>
              <Route index element={<PublicHome />} />
              <Route path="booking" element={<PublicBooking />} />
              <Route path="classes" element={<PublicClasses />} />
              <Route path="register" element={<Navigate to="/public/classes" replace />} />
              <Route path="about" element={<PublicAbout />} />
              <Route path="instructor/:id" element={<PublicInstructor />} />
            </Route>
            <Route path="*" element={<AuthenticatedApp />} />
            </Route>
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App