import React, { useState } from 'react';
import { selfHostedClient as sdk } from '@/api/selfHostedClient';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { KeyRound, LogOut, Trash2 } from 'lucide-react';

export default function AccountSettingsCard({ user, onLogout }) {
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [error, setError] = useState('');

  const changePassword = async (e) => {
    e.preventDefault();
    setError('');
    if (form.next.length < 8) { setError('Choose a password of at least 8 characters.'); return; }
    if (form.next !== form.confirm) { setError('The new passwords do not match.'); return; }
    setSaving(true);
    try {
      await sdk.auth.changePassword({ currentPassword: form.current, newPassword: form.next });
      toast({ title: 'Password updated' });
      setOpen(false);
      setForm({ current: '', next: '', confirm: '' });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Could not update your password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <h3 className="font-semibold text-neutral-900 mb-1">Account</h3>
      <p className="text-sm text-neutral-500 mb-4">Manage your password and session.</p>
      <div className="flex flex-col sm:flex-row gap-3">
        <Button variant="outline" onClick={() => { setError(''); setOpen(true); }}>
          <KeyRound className="w-4 h-4 mr-2" /> Change Password
        </Button>
        <Button variant="outline" className="md:hidden tap-target" onClick={onLogout}>
          <LogOut className="w-4 h-4 mr-2" /> Log Out
        </Button>
        <Button variant="destructive" className="tap-target" onClick={() => { setConfirmText(''); setDeleteOpen(true); }}>
          <Trash2 className="w-4 h-4 mr-2" /> Delete Account
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Change Password</DialogTitle></DialogHeader>
          <form onSubmit={changePassword}>
            <div className="space-y-3 py-2">
              {error && <div className="p-3 rounded-lg bg-destructive/10 text-destructive text-sm">{error}</div>}
              <div>
                <Label>Current password</Label>
                <Input type="password" autoComplete="current-password" value={form.current} onChange={(e) => setForm({ ...form, current: e.target.value })} required />
              </div>
              <div>
                <Label>New password</Label>
                <Input type="password" autoComplete="new-password" value={form.next} onChange={(e) => setForm({ ...form, next: e.target.value })} required />
              </div>
              <div>
                <Label>Confirm new password</Label>
                <Input type="password" autoComplete="new-password" value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} required />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving} className="bg-blue-600 hover:bg-blue-700">{saving ? 'Saving...' : 'Update Password'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={(o) => { setDeleteOpen(o); if (!o) setConfirmText(''); }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Delete Account</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-neutral-500">This signs you out immediately. Full account removal is completed by an administrator after verification.</p>
            <div>
              <Label>Type <span className="font-semibold text-red-600">DELETE</span> to confirm</Label>
              <Input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" disabled={confirmText !== 'DELETE'} onClick={() => onLogout(true)}>Delete Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}