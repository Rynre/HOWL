import React, { useState } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/lib/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { GraduationCap, CheckCircle2, Loader2, Mail } from 'lucide-react';

const ROLE_LABELS = {
  owner: 'Owner / Developer',
  admin: 'Admin / Management',
  instructor: 'Staff / Instructor',
};

export default function EmployeeSetup() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [username, setUsername] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [role, setRole] = useState(user?.role || 'instructor');
  const [checking, setChecking] = useState(true);

  React.useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await sdk.functions.invoke('getPendingSetup', {});
        const data = res?.data || {};
        if (alive && data.role) setRole(data.role);
      } catch {
        /* fall back to the account's own role */
      } finally {
        if (alive) setChecking(false);
      }
    })();
    return () => { alive = false; };
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const name = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(name)) {
      setError('Use 3–32 characters: letters, numbers, dots, dashes or underscores.');
      return;
    }
    setSaving(true);
    try {
      const res = await sdk.functions.invoke('claimEmployeeSetup', { username: name });
      const data = res?.data || {};
      if (data.status === 'ok') setDone(data.username || name);
      else if (data.status === 'username_taken') setError('That username is already taken. Try another.');
      else if (data.status === 'already_setup') setDone(data.username || name);
      else if (data.status === 'invalid_username') setError('That username is not valid.');
      else setError('This invitation is no longer valid. Ask your administrator for a new one.');
    } catch {
      setError('Setup could not be completed. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const sendPasswordLink = async () => {
    try {
      await sdk.auth.requestPasswordReset(user?.email);
      toast({ title: 'Password setup requested', description: 'Check your inbox if reset email delivery is configured.' });
    } catch {
      toast({ variant: 'destructive', title: 'Could not request the password setup email' });
    }
  };

  if (done) {
    return (
      <Shell>
        <Card className="p-8 border border-neutral-200 shadow-sm text-center">
          <CheckCircle2 className="w-14 h-14 text-green-600 mx-auto mb-4" />
          <h1 className="text-2xl font-semibold text-neutral-900">Account setup complete</h1>
          <p className="text-sm text-neutral-600 mt-2">
            Your username is <span className="font-semibold text-neutral-900">{done}</span>. Sign in with that username and the password you chose.
          </p>
          <Button className="w-full h-12 mt-6 bg-blue-600 hover:bg-blue-700" onClick={() => sdk.auth.logout().finally(() => { window.location.href = '/login?setup=1'; })}>
            Continue to Employee Login
          </Button>
        </Card>
      </Shell>
    );
  }

  return (
    <Shell>
      <Card className="p-8 border border-neutral-200 shadow-sm">
        <div className="flex items-center gap-2 mb-6">
          <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-neutral-900 leading-tight">Employee Account Setup</h1>
            <p className="text-xs text-neutral-500">One step left before your first shift</p>
          </div>
        </div>

        <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4 mb-6">
          <p className="text-[11px] uppercase font-semibold text-neutral-500">Account</p>
          <p className="text-sm text-neutral-900 mt-1 break-all">{user?.email || '—'}</p>
          <div className="flex items-center justify-between mt-3">
            <p className="text-[11px] uppercase font-semibold text-neutral-500">Assigned role</p>
            <p className="text-sm font-medium text-neutral-900">{ROLE_LABELS[role] || ROLE_LABELS.instructor}</p>
          </div>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>
        )}

        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">Choose your username</Label>
            <Input
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. BHruskaWolf002"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-12"
              required
            />
            <p className="text-xs text-neutral-500">You will use this username instead of your email to sign in.</p>
          </div>

          <div className="rounded-lg border border-neutral-200 p-4">
            <div className="flex items-start gap-2">
              <Mail className="w-4 h-4 text-neutral-500 mt-0.5" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900">Your password</p>
                <p className="text-xs text-neutral-500 mt-1">
                  Your password was created when you accepted the invitation. If you do not have one, set it by email.
                </p>
                <Button type="button" variant="outline" size="sm" className="mt-3" onClick={sendPasswordLink}>
                  Email me a password setup link
                </Button>
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full h-12 bg-blue-600 hover:bg-blue-700" disabled={saving || checking}>
            {saving ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving...</>) : 'Complete setup'}
          </Button>
        </form>


      </Card>
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="staff-shell min-h-screen flex items-center justify-center p-4" style={{ background: '#4A86B0' }}>
      <div className="w-full max-w-md">{children}</div>
    </div>
  );
}