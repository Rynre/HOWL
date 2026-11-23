import React, { useEffect, useState } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import EmployeeSetupFlow from '@/components/auth/EmployeeSetupFlow';
import { useAuth } from '@/lib/AuthContext';
import { GraduationCap, AlertTriangle, Clock, CheckCircle2, Loader2, KeyRound } from 'lucide-react';

// Entry point for every invitation link. Invitees land here and go straight
// into account setup — never the public website.
export default function Invite() {
  const { user: authUser } = useAuth();
  const params = new URLSearchParams(window.location.search);
  const token = params.get('token') || '';
  const emailParam = (params.get('email') || '').trim().toLowerCase();

  const [state, setState] = useState('loading');
  const [invite, setInvite] = useState(null);
  const [signedIn, setSignedIn] = useState(false);
  const [accountEmail, setAccountEmail] = useState('');
  const [emailEntry, setEmailEntry] = useState(emailParam);
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!alive) return;
        setSignedIn(Boolean(authUser));
        setAccountEmail(String(authUser?.email || '').trim().toLowerCase());
        if (!token && !emailParam) {
          setState('identify');
          return;
        }
        let data;
        if (token) {
          data = await sdk.request(`/api/invitations/${encodeURIComponent(token)}`, {
            method: 'GET',
          });
        } else {
          data = { state: 'identify' };
        }
        if (!alive) return;
        setInvite(data);
        setState(data?.state || data?.status || 'invalid');
      } catch {
        if (alive) setMessage('The invitation check is temporarily unavailable. Please try again.');
      } finally {
        if (alive) setState((current) => current === 'loading' ? 'identify' : current);
      }
    })();
    return () => { alive = false; };
  }, [token, emailParam, authUser]);

  const lookupEmail = async (e) => {
    e.preventDefault();
    const email = emailEntry.trim().toLowerCase();
    if (!email) return;
    setMessage('');
    setChecking(true);
    try {
      const lookup = await sdk.request('/api/invitations/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, email }),
      });
      const data = lookup || {};
      setInvite(data);
      if (data.state === 'valid') setState('valid');
      else if (data.state === 'expired') setState('expired');
      else if (data.state === 'used') setState('used');
      else setState('unknown');
    } catch {
      setMessage('That could not be checked. Try again in a moment.');
    } finally {
      setChecking(false);
    }
  };

  const go = (path) => { window.location.href = path; };

  return (
    <div className="staff-shell min-h-screen flex items-center justify-center p-4" style={{ background: '#4A86B0' }}>
      <div className="w-full max-w-md">
        <Card className="p-8 border border-neutral-200 shadow-sm">
          <div className="flex items-center gap-2 mb-6">
            <div className="w-9 h-9 rounded-lg bg-blue-600 flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-neutral-900 leading-tight">Employee Account Setup</h1>
              <p className="text-xs text-neutral-500">HOWL staff portal</p>
            </div>
          </div>

          {state === 'loading' && (
            <div className="flex flex-col items-center py-10">
              <Loader2 className="w-6 h-6 animate-spin text-neutral-400" />
              <p className="text-sm text-neutral-500 mt-3">Checking your invitation...</p>
            </div>
          )}

          {state === 'identify' && (
            <form onSubmit={lookupEmail}>
              <p className="text-sm text-neutral-600 mb-4">
                Enter the email address your invitation was sent to. You will confirm ownership with an email verification code during setup.
              </p>
              {message && <div className="mb-3 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{message}</div>}
              <Label htmlFor="invite-email">Work email</Label>
              <Input
                id="invite-email"
                type="email"
                value={emailEntry}
                onChange={(e) => setEmailEntry(e.target.value)}
                placeholder="you@example.com"
                className="h-12 mt-1"
                autoComplete="email"
                required
              />
              <Button type="submit" disabled={checking} className="w-full h-11 mt-4 bg-blue-600 hover:bg-blue-700">
                {checking ? 'Checking...' : 'Continue'}
              </Button>
            </form>
          )}

          {(state === 'valid' || state === 'verification_required') && (
            <>
              {signedIn && accountEmail !== invite?.email?.trim().toLowerCase() ? (
                <div className="space-y-4">
                  <p className="text-sm text-foreground">You are signed in with a different email. Sign out before setting up the invited account for {invite?.email}.</p>
                  <Button className="w-full h-11" onClick={() => sdk.auth.logout().finally(() => { window.location.reload(); })}>Sign out and continue</Button>
                </div>
              ) : signedIn ? (
                <>
                  <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4 mb-5">
                    <p className="text-[11px] uppercase font-semibold text-neutral-500">Invitation for</p>
                    <p className="text-sm text-neutral-900 mt-1 break-all">{invite?.email}</p>
                  </div>
                  <Button className="w-full h-11 bg-blue-600 hover:bg-blue-700" onClick={() => go('/welcome')}>
                    Continue account setup
                  </Button>
                </>
              ) : (
                <EmployeeSetupFlow
                  token={token}
                  initialEmail={invite?.email || emailEntry}
                  role={invite?.role || 'instructor'}
                  fullName={invite?.full_name || ''}
                  nativeInvite={state === 'verification_required'}
                  accountState={invite?.account_state || 'unknown'}
                />
              )}
            </>
          )}

          {(state === 'unknown' || state === 'invalid') && (
            <Notice
              icon={AlertTriangle}
              tone="red"
              title={state === 'unknown' ? 'No invitation found' : 'This invitation link is not valid'}
              body="Ask your administrator for a new invitation, or sign in if your account is already set up."
              action={<Button className="w-full h-11 bg-blue-600 hover:bg-blue-700" onClick={() => go('/login')}>Go to Employee Login</Button>}
            />
          )}

          {state === 'expired' && (
            <Notice
              icon={Clock}
              tone="amber"
              title="This invitation has expired"
              body="Invitation links last 24 hours. Ask your administrator to send you a replacement invitation."
              action={<Button className="w-full h-11 bg-blue-600 hover:bg-blue-700" onClick={() => go('/login')}>Go to Employee Login</Button>}
            />
          )}

          {state === 'used' && (
            <Notice
              icon={CheckCircle2}
              tone="green"
              title="This invitation was already used"
              body={invite?.username
                ? `Account setup is complete for ${invite.username}. Sign in with that username.`
                : 'Account setup is already complete for this invitation. Sign in to continue.'}
              action={<Button className="w-full h-11 bg-blue-600 hover:bg-blue-700" onClick={() => go('/login')}>Go to Employee Login</Button>}
            />
          )}
        </Card>

        <p className="text-center text-xs text-neutral-800 mt-4 flex items-center justify-center gap-1.5">
          <KeyRound className="w-3.5 h-3.5" />
          Account setup is only possible through a valid invitation.
        </p>
      </div>
    </div>
  );
}

function Notice({ icon: Icon, tone, title, body, action }) {
  const tones = {
    red: 'bg-red-50 text-red-700',
    amber: 'bg-amber-50 text-amber-700',
    green: 'bg-green-50 text-green-700',
  };
  return (
    <div>
      <div className={`rounded-lg p-4 flex items-start gap-2 ${tones[tone]}`}>
        <Icon className="w-5 h-5 shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold">{title}</p>
          <p className="text-xs mt-1 leading-relaxed">{body}</p>
        </div>
      </div>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}