import React from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { useAuth } from '@/lib/AuthContext';
import useOfflineSync from '@/hooks/useOfflineSync';
import { Button } from '@/components/ui/button';

// Check every signed-in landing, including public URLs used by native invites.
export default function SetupGate() {
  const { user, isLoadingAuth, isLoadingPublicSettings } = useAuth();
  
  const { online } = useOfflineSync();
  
  const { pathname } = useLocation();
  const exempt = ['/welcome', '/forgot-password', '/reset-password'].includes(pathname);
  // With no connection there is nothing to check; the device opens straight to
  // the app on the account it already has.
  const shouldCheck = Boolean(user) && !exempt && online;
  const { data, isPending, error, refetch } = useQuery({
    queryKey: ['employee-setup', user?.id],
    queryFn: async () => (await base44.functions.invoke('getPendingSetup', {})).data,
    enabled: shouldCheck,
    retry: false,
  });

  if (isLoadingAuth || isLoadingPublicSettings || (shouldCheck && isPending)) {
    return (
      <div className="fixed inset-0 flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!user || exempt || !online) return <Outlet />;
  if (error) {
    if ((error.status || error.response?.status) === 401) return <Navigate to="/login?returnTo=%2Fwelcome" replace />;
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-6 text-foreground">
        <p role="alert">Account setup could not be checked. Please try again.</p>
        <Button onClick={() => refetch()}>Try again</Button>
      </div>
    );
  }
  if (data?.needs_setup) return <Navigate to="/welcome" replace />;
  return <Outlet />;
}