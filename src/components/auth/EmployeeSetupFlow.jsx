import React, { useState } from 'react';
import { base44 } from '@/api/base44Client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import EmailVerificationStep from '@/components/auth/EmailVerificationStep';
import { toast } from '@/components/ui/use-toast';
import { Mail, Lock, User, Loader2 } from 'lucide-react';

const ROLE_LABELS = {
  owner: 'Owner / Developer',
  admin: 'Admin / Management',
  instructor: 'Staff / Instructor',
};

// Creates the employee's own credentials on the setup page: the platform sends
// a verification code, then the invitation is spent and the username is bound
// to the account.
const errorText = (err) =>
  err?.response?.data?.error || err?.response?.data?.message || err?.message || '';

export default function EmployeeSetupFlow({ initialEmail = '', role = 'instructor', fullName = '', nativeInvite = false, accountState = 'unknown' }) {
  const [email, setEmail] = useState(initialEmail);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [step, setStep] = useState('form');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [existingAccount, setExistingAccount] = useState(accountState === 'verified');
  const [resending, setResending] = useState(false);

  const completeSetup = async () => {
    const { data } = await base44.functions.invoke('claimEmployeeSetup', { username: username.trim().toLowerCase(), email: email.trim().toLowerCase() });
    if (data.status === 'ok' || data.status === 'already_setup') {
      await base44.auth.logout('/login?setup=1');
    } else if (data.status === 'username_taken') {
      setStep('username');
      setError('That username is already taken. Try another one.');
    } else if (data.status === 'invalid_username') {
      setStep('username');
      setError('Use 3–32 characters: letters, numbers, dots, dashes or underscores.');
    } else {
      setStep('username');
      setError('Setup could not be completed. Please try again.');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    const name = username.trim().toLowerCase();
    const mail = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) {
      setError('Enter the email address your invitation was sent to.');
      return;
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(name)) {
      setError('Username: 3–32 characters using letters, numbers, dots, dashes or underscores.');
      return;
    }
    if (!existingAccount && password.length < 8) {
      setError('Choose a password of at least 8 characters.');
      return;
    }
    if (!existingAccount && password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      if (existingAccount) {
        try {
          await base44.auth.loginViaEmailPassword(mail, password);
        } catch (err) {
          // An account that was never verified cannot sign in: send the code
          // instead of dead-ending on the sign-in error.
          if (/verif/i.test(errorText(err))) {
            await base44.auth.resendOtp(mail);
            setEmail(mail);
            setStep('otp');
            return;
          }
          throw err;
        }
        await completeSetup();
        return;
      }
      // The email already has an unverified login. Registering again does not
      // send anything, so request a verification code directly.
      if (accountState === 'unverified') {
        await base44.auth.resendOtp(mail);
        setEmail(mail);
        setStep('otp');
        return;
      }
      await base44.auth.register({ email: mail, password });
      setEmail(mail);
      setStep('otp');
    } catch (err) {
      const msg = errorText(err);
      if (!existingAccount && /exist|already registered|already in use/i.test(msg)) {
        setExistingAccount(true);
        setPassword('');
        setConfirm('');
        setError('This email already has an account. Enter its existing password below to finish choosing your username.');
      } else {
        setError(msg || 'Account setup failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const verify = async () => {
    if (loading || resending || !/^\d{6}$/.test(otpCode)) return;
    setError('');
    setLoading(true);
    let verified = false;
    try {
      const result = await base44.auth.verifyOtp({ email: email.trim().toLowerCase(), otpCode });
      if (!result?.access_token) throw new Error('Email verification did not finish. Please try again.');
      base44.auth.setToken(result.access_token);
      verified = true;
      await completeSetup();
    } catch (err) {
      if (verified) setStep('username');
      setError(err?.response?.data?.error || err?.response?.data?.message || err?.message || 'Email verification could not be completed. Try again.');
    } finally {
      setLoading(false);
    }
  };

  const saveUsername = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await completeSetup();
    } catch (err) {
      setError(err?.response?.data?.error || err?.message || 'Could not save that username. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const sendPasswordReset = async () => {
    if (loading || resending) return;
    setError('');
    setResending(true);
    try {
      await base44.auth.resetPasswordRequest(email.trim().toLowerCase());
      toast({ title: 'Password email sent', description: 'Check your inbox to set a password, then return to this invitation link.' });
    } catch {
      setError('Could not send the password email. Ask your administrator for help.');
    } finally {
      setResending(false);
    }
  };

  const resend = async () => {
    if (loading || resending) return;
    setError('');
    setResending(true);
    try {
      const mail = email.trim().toLowerCase();
      await base44.auth.resendOtp(mail);
      setEmail(mail);
      setOtpCode('');
      setStep('otp');
      toast({ title: 'Code sent', description: 'Check your email for the new code.' });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not resend the code.');
    } finally {
      setResending(false);
    }
  };

  if (step === 'otp') {
    return <EmailVerificationStep email={email} code={otpCode} onChange={setOtpCode} error={error} loading={loading} resending={resending} onVerify={verify} onResend={resend} />;
  }

  if (step === 'username') {
    return (
      <form onSubmit={saveUsername}>
        <h2 className="text-lg font-semibold text-neutral-900 mb-2">Finish account setup</h2>
        <p className="text-sm text-neutral-600 mb-4">Your email is verified. Confirm your username to finish.</p>
        {error && <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}
        <Label htmlFor="retry-username">Username</Label>
        <Input
          id="retry-username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="h-12 mt-1"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <Button type="submit" disabled={loading} className="w-full h-11 mt-4 bg-blue-600 hover:bg-blue-700">
          {loading ? 'Saving...' : 'Save username'}
        </Button>
      </form>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {nativeInvite ? (
        <p className="rounded-lg bg-muted p-4 text-sm text-foreground">Use the email address your invitation was sent to. Entering it does not verify it: the email code must be confirmed before setup can finish. Your assigned access stays unchanged.</p>
      ) : (
        <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4">
          <p className="text-[11px] uppercase font-semibold text-neutral-500">Assigned role</p>
          <p className="text-sm font-semibold text-neutral-900 mt-0.5">{ROLE_LABELS[role] || ROLE_LABELS.instructor}</p>
          {fullName ? <p className="text-xs text-neutral-500 mt-1">Invited for {fullName}</p> : null}
        </div>
      )}

      {existingAccount && accountState === 'verified' && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4">
          <p className="text-sm text-amber-900">
            This email already has a login. Enter its existing password below to finish choosing your username. No new verification code is needed.
          </p>
        </div>
      )}

      {error && <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>}

      <div className="space-y-2">
        <Label htmlFor="setup-email">Work email</Label>
        <div className="relative">
          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="setup-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="pl-10 h-12"
            autoComplete="email"
            readOnly={Boolean(initialEmail)}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="setup-username">Create your username</Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="setup-username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. BHruskaWolf002"
            className="pl-10 h-12"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        </div>
        <p className="text-xs text-neutral-500">This becomes your sign-in name.</p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="setup-password">{existingAccount ? 'Your existing password' : 'Create your password'}</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
          <Input
            id="setup-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={existingAccount ? 'Your current password' : 'At least 8 characters'}
            className="pl-10 h-12"
            autoComplete={existingAccount ? 'current-password' : 'new-password'}
            required
          />
        </div>
      </div>

      {!existingAccount && (
        <div className="space-y-2">
          <Label htmlFor="setup-confirm">Confirm your password</Label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <Input id="setup-confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="pl-10 h-12" autoComplete="new-password" required />
          </div>
        </div>
      )}

      <Button type="submit" disabled={loading} className="w-full h-12 bg-blue-600 hover:bg-blue-700 font-medium">
        {loading ? (<><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Completing setup...</>) : existingAccount ? 'Sign in and finish setup' : 'Complete account setup'}
      </Button>

      {existingAccount && (
        <Button
          type="button"
          variant="outline"
          disabled={loading || resending}
          className="w-full h-11"
          onClick={accountState === 'verified' ? sendPasswordReset : resend}
        >
          {resending ? 'Sending...' : accountState === 'verified' ? 'Email me a password reset link' : 'I still need to verify my email'}
        </Button>
      )}

      <p className="text-xs text-neutral-500 text-center">
        {existingAccount ? 'Your existing password and assigned access will not change.' : 'We will email a 6-digit code to confirm your address before completing setup.'}
      </p>
    </form>
  );
}