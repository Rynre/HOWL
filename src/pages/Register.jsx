import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { UserPlus, ShieldAlert, Loader2 } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import EmployeeSetupFlow from '@/components/auth/EmployeeSetupFlow';

// Employee accounts are only created from a valid invitation, so this route
// hands an invited person straight into the same setup flow as the invite link.
export default function Register() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';
  const email = (params.get('email') || '').trim().toLowerCase();
  const nativeInvite = params.get('source') === 'app-users';
  const [state, setState] = useState('checking');
  const [invite, setInvite] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      // No email lookup can verify a native invitation. The platform owns
      // registration, OTP verification and the account's assigned role.
      if (nativeInvite && !token) {
        if (alive) setState('verification_required');
        return;
      }
      if (!token && !email) {
        if (alive) setState('none');
        return;
      }
      try {
        const res = await base44.functions.invoke('getEmployeeInvite', token ? { token } : { email });
        const data = res?.data || {};
        if (!alive) return;
        setInvite(data);
        setState(['valid', 'verification_required'].includes(data.status) ? data.status : 'none');
      } catch {
        if (alive) setState('none');
      }
    })();
    return () => { alive = false; };
  }, [token, email, nativeInvite]);

  if (state === 'checking') {
    return (
      <AuthLayout icon={UserPlus} title="Employee Account Setup" subtitle="Checking your invitation">
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      </AuthLayout>
    );
  }

  if (state === 'valid' || state === 'verification_required') {
    return (
      <AuthLayout
        icon={UserPlus}
        title="Employee Account Setup"
        subtitle="Create your username and password"
      >
        <EmployeeSetupFlow
          initialEmail={invite?.email || email}
          role={invite?.role || 'instructor'}
          fullName={invite?.full_name || ''}
          nativeInvite={state === 'verification_required'}
        />
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      icon={ShieldAlert}
      title="Invitation required"
      subtitle="Employee accounts are created from an invitation"
    >
      <div className="rounded-lg bg-muted/50 border border-border p-4 text-sm text-foreground">
        Ask your administrator for an invitation link. It opens your account setup page, where you choose
        your username and password.
      </div>
      <Button asChild className="w-full h-12 mt-5 font-medium">
        <Link to="/invite">I have an invitation link</Link>
      </Button>
      <p className="text-center text-sm text-muted-foreground mt-4">
        Already set up?{' '}
        <Link to="/login" className="text-primary font-medium hover:underline">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}