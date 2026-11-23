import React, { useState } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Mail, Lock, User, Loader2 } from 'lucide-react';

const ROLE_LABELS = {
  owner: 'Owner',
  admin: 'Admin',
  instructor: 'Instructor',
  user: 'Employee',
};

export default function EmployeeSetupFlow({
  token = '',
  initialEmail = '',
  role = 'instructor',
  fullName = '',
}) {
  const [email] = useState(initialEmail);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [complete, setComplete] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const submitSetup = async (event) => {
    event.preventDefault();
    setError('');
    const normalizedUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9._-]{3,32}$/.test(normalizedUsername)) {
      setError('Username must be 3–32 characters using letters, numbers, dots, dashes, or underscores.');
      return;
    }
    if (password.length < 8 || password.length > 128) {
      setError('Password must be between 8 and 128 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    if (submitted) return;

    setLoading(true);
    setSubmitted(true);
    try {
      const result = await sdk.request('/api/invitations/claim/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          email,
          username: normalizedUsername,
          password,
          password_confirmation: confirm,
        }),
      });
      if (result.status !== 'ok') {
        setError(result.message || 'Could not complete account setup.');
        return;
      }
      setComplete(true);
    } catch (err) {
      const message =
        err?.data?.message ||
        err?.data?.error ||
        err?.message ||
        'Could not complete account setup.';
      setError(message);
      setSubmitted(false);
    } finally {
      setLoading(false);
      setPassword('');
      setConfirm('');
    }
  };

  if (complete) {
    return (
      <div className="space-y-4 text-center">
        <h2 className="text-lg font-semibold text-neutral-900">Account setup complete</h2>
        <p className="text-sm text-neutral-600">
          Sign in with username <strong>{username.trim().toLowerCase()}</strong> and your password.
        </p>
        <Button
          type="button"
          className="w-full h-12"
          onClick={() => {
            window.location.href = '/login?setup=1';
          }}
        >
          Continue to Employee Login
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={submitSetup} className="space-y-4">
      <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4">
        <p className="text-[11px] uppercase font-semibold text-neutral-500">Account</p>
        {fullName ? <p className="text-sm font-medium text-neutral-900 mt-1">{fullName}</p> : null}
        <p className="text-sm text-neutral-600 mt-1 flex items-center gap-2">
          <Mail className="w-4 h-4" />
          {email}
        </p>
        <p className="text-xs text-neutral-500 mt-2">
          Invited role: {ROLE_LABELS[role] || role}
        </p>
      </div>

      {error ? (
        <div className="p-3 rounded-lg bg-red-50 text-red-700 text-sm">{error}</div>
      ) : null}

      <div className="space-y-2">
        <Label htmlFor="setup-username">Create your username</Label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            id="setup-username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="e.g. jsmith"
            className="pl-10 h-12"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="setup-password">Create your password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            id="setup-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="pl-10 h-12"
            autoComplete="new-password"
            required
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="setup-confirm">Confirm password</Label>
        <div className="relative">
          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            id="setup-confirm"
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            className="pl-10 h-12"
            autoComplete="new-password"
            required
          />
        </div>
      </div>

      <Button type="submit" disabled={loading} className="w-full h-12">
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Completing setup...
          </>
        ) : (
          'Complete account setup'
        )}
      </Button>
    </form>
  );
}
