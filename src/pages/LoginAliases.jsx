import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import usePermissions from '@/hooks/usePermissions';
import { Plus, Trash2, Pencil, KeyRound, ShieldAlert } from 'lucide-react';

const EMPTY = { username: '', email: '', display_name: '', active: true };

export default function LoginAliases() {
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [aliases, setAliases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.LoginAlias.list('-created_date', 200);
      setAliases(data || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load usernames' });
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
          <p className="text-sm text-neutral-700">Login usernames can only be managed by an Admin or Owner.</p>
        </Card>
      </div>
    );
  }

  const openCreate = () => { setEditing(null); setForm(EMPTY); setOpen(true); };
  const openEdit = (a) => {
    setEditing(a);
    setForm({ username: a.username, email: a.email, display_name: a.display_name || '', active: a.active !== false });
    setOpen(true);
  };

  const save = async () => {
    const username = form.username.trim().toLowerCase().replace(/\s+/g, '');
    const email = form.email.trim();
    if (!username || !email) {
      toast({ variant: 'destructive', title: 'Username and email are required' });
      return;
    }
    const duplicate = aliases.find((a) => a.username === username && a.id !== editing?.id);
    if (duplicate) {
      toast({ variant: 'destructive', title: 'That username is already in use' });
      return;
    }
    const payload = { username, email, display_name: form.display_name.trim(), active: form.active };
    try {
      if (editing) await base44.entities.LoginAlias.update(editing.id, payload);
      else await base44.entities.LoginAlias.create(payload);
      toast({ title: editing ? 'Username updated' : 'Username added' });
      setOpen(false);
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed' });
    }
  };

  const remove = async (a) => {
    if (!confirm(`Remove username ${a.username}?`)) return;
    try {
      await base44.entities.LoginAlias.delete(a.id);
      toast({ title: 'Username removed' });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  return (
    <div className="p-8 max-w-4xl">
      <div className="flex items-start justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Login Usernames</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Each employee signs in with a username that maps to their invited account email.
          </p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
          <Plus className="w-4 h-4 mr-2" /> Add Username
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : aliases.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <KeyRound className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No usernames yet</p>
          <p className="text-xs text-neutral-400 mt-1">
            Invite the person from App Users first, then add their username here.
          </p>
        </Card>
      ) : (
        <Card className="border border-neutral-200 overflow-hidden">
          {aliases.map((a, i) => (
            <div
              key={a.id}
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${i !== aliases.length - 1 ? 'border-b border-neutral-100' : ''}`}
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900">{a.username}</p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {a.display_name ? `${a.display_name} · ` : ''}{a.email}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${a.active === false ? 'bg-neutral-100 text-neutral-500' : 'bg-green-50 text-green-700'}`}>
                  {a.active === false ? 'Disabled' : 'Active'}
                </span>
                <Button variant="ghost" size="sm" onClick={() => openEdit(a)}><Pencil className="w-3.5 h-3.5" /></Button>
                <Button variant="ghost" size="sm" onClick={() => remove(a)} className="text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>
              </div>
            </div>
          ))}
        </Card>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Username' : 'Add Username'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Username</Label>
              <Input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="e.g. BHruskaWolf002"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
              />
            </div>
            <div>
              <Label>Account Email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="The email this person was invited with"
              />
            </div>
            <div>
              <Label>Display Name</Label>
              <Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} placeholder="Optional" />
            </div>
            <label className="flex items-center gap-2 text-sm text-neutral-700">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
                className="rounded border-neutral-300"
              />
              Active (can sign in)
            </label>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}