import React, { useState, useEffect } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import usePermissions from '@/hooks/usePermissions';
import { Plus, Copy, RefreshCw, Ban, ShieldAlert, UserPlus, Mail, Link2 } from 'lucide-react';

const ROLE_LABELS = {
  owner: 'Owner / Developer',
  admin: 'Admin / Management',
  instructor: 'Staff / Instructor',
};

const EMPTY = { full_name: '', email: '', role: 'instructor' };

function statusOf(invite) {
  if (invite.used_at) return 'used';
  if (!invite.expires_at || new Date(invite.expires_at).getTime() <= Date.now()) return 'expired';
  return 'pending';
}

export default function Invitations() {
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [invites, setInvites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await sdk.request('/api/invitations');
      setInvites(data?.invites || data || []);
    } catch {
      toast({ variant: 'destructive', title: 'Failed to load invitations' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) load();
    else setLoading(false);
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="p-8 max-w-3xl">
        <Card className="p-8 border border-red-200 bg-red-50">
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert className="w-5 h-5 text-red-600" />
            <h1 className="text-lg font-semibold text-neutral-900">Admins only</h1>
          </div>
          <p className="text-sm text-neutral-700">Employee invitations can only be sent by an Admin or Owner.</p>
        </Card>
      </div>
    );
  }

  // The account is created by the employee on the setup page, so the invitation
  // itself is the only thing to send here.
  const sendInvite = async ({ email, full_name, role }) => {
    return sdk.request('/api/invitations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: full_name, email, role }),
    });
  };

  const create = async () => {
    const email = form.email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast({ variant: 'destructive', title: 'Enter a valid email address' });
      return;
    }
    setSaving(true);
    try {
      const result = await sendInvite({ email, full_name: form.full_name.trim(), role: form.role });
      setCreated(result);
      setOpen(false);
      setForm(EMPTY);
      load();
      toast({
        title: result.email_sent ? 'Invitation sent' : 'Invitation created',
        description: result.email_sent ? `Sent to ${email}` : 'Copy the link below and send it to your employee.',
      });
    } catch (e) {
      toast({ variant: 'destructive', title: e?.response?.data?.error || 'Could not create the invitation' });
    } finally {
      setSaving(false);
    }
  };

  const resend = async (invite) => {
    try {
      const result = await sdk.request(`/api/invitations/${encodeURIComponent(invite.id)}/resend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      setCreated(result);
      load();
      toast({ title: 'Replacement invitation created', description: 'The previous link is no longer valid.' });
    } catch {
      toast({ variant: 'destructive', title: 'Could not resend the invitation' });
    }
  };

  const revoke = async (invite) => {
    if (!confirm(`Revoke the invitation for ${invite.email}?`)) return;
    try {
      await sdk.request(`/api/invitations/${encodeURIComponent(invite.id)}/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      });
      toast({ title: 'Invitation revoked' });
      load();
    } catch {
      toast({ variant: 'destructive', title: 'Could not revoke the invitation' });
    }
  };

  const copyLink = async (setupUrl) => {
    if (!setupUrl) return;
    const url = setupUrl;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: 'Invitation link copied' });
    } catch {
      window.prompt('Copy this invitation link:', url);
    }
  };

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Employee Invitations</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Each link is single-use and expires 7 days after it is sent.
          </p>
        </div>
        <Button onClick={() => { setForm(EMPTY); setOpen(true); }} className="bg-blue-600 hover:bg-blue-700">
          <UserPlus className="w-4 h-4 mr-2" /> Invite Employee
        </Button>
      </div>

      {created && (
        <Card className="mb-6 p-4 border border-blue-200 bg-blue-50">
          <div className="flex items-start gap-2">
            <Link2 className="w-4 h-4 text-blue-700 mt-0.5 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-blue-900">
                Invitation link {created.email_sent ? 'emailed and ready' : 'ready to share'}
              </p>
              <p className="text-xs text-blue-800 mt-1 break-all">{created.setup_url || 'Setup link unavailable'}</p>
              <div className="flex gap-2 mt-3">
                <Button size="sm" variant="outline" disabled={!created.setup_url} onClick={() => copyLink(created.setup_url)}>
                  <Copy className="w-3.5 h-3.5 mr-1.5" /> Copy link
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setCreated(null)}>Dismiss</Button>
              </div>
            </div>
          </div>
        </Card>
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : invites.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <UserPlus className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No invitations yet</p>
          <p className="text-xs text-neutral-400 mt-1">Invite your first employee to get started.</p>
        </Card>
      ) : (
        <Card className="border border-neutral-200 overflow-hidden">
          {invites.map((invite, i) => {
            const status = statusOf(invite);
            return (
              <div
                key={invite.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${i !== invites.length - 1 ? 'border-b border-neutral-100' : ''}`}
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-neutral-900">
                    {invite.full_name || invite.email}
                  </p>
                  <p className="text-xs text-neutral-500 mt-0.5 break-all">{invite.email}</p>
                  <p className="text-[11px] text-neutral-400 mt-1">
                    {ROLE_LABELS[invite.role] || ROLE_LABELS.instructor}
                    {invite.username ? ` · username ${invite.username}` : ''}
                    {status === 'pending' ? ` · expires ${new Date(invite.expires_at).toLocaleString()}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${
                      status === 'pending'
                        ? 'bg-green-50 text-green-700'
                        : status === 'used'
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {status === 'pending' ? 'Pending' : status === 'used' ? 'Used' : 'Expired'}
                  </span>
                  {status === 'pending' && (
                    <>
                      <Button
                        variant="ghost"
                        size="sm"
                        disabled={!invite.setup_url}
                        onClick={() => copyLink(invite.setup_url)}
                        title="Copy link"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => revoke(invite)} className="text-red-600 hover:bg-red-50" title="Revoke">
                        <Ban className="w-3.5 h-3.5" />
                      </Button>
                    </>
                  )}
                  {status !== 'used' && (
                    <Button variant="ghost" size="sm" onClick={() => resend(invite)} title="Send a replacement">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </Card>
      )}

      <p className="text-xs text-neutral-500 mt-4 flex items-start gap-1.5">
        <Mail className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        Invitations email a setup link automatically. If email delivery is unavailable, copy the link and send it to your employee directly.
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Invite Employee</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Full Name</Label>
              <Input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} placeholder="e.g. Jordan Hruska" />
            </div>
            <div>
              <Label>Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="employee@example.com"
                autoCapitalize="none"
                autoCorrect="off"
              />
            </div>
            <div>
              <Label>Assigned Role</Label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full h-9 rounded-md border border-input bg-transparent px-3 text-sm"
              >
                <option value="instructor">Staff / Instructor</option>
                <option value="admin">Admin / Management</option>
              </select>
              <p className="text-xs text-neutral-500 mt-1">
                Owner access is granted from App Users in the dashboard.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={create} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving ? 'Sending...' : (<><Plus className="w-4 h-4 mr-1.5" /> Send Invitation</>)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}