import React, { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { PERMISSION_TEMPLATES } from '@/lib/roles';
import { Loader2, Plus, Trash2, Layers } from 'lucide-react';

// Custom roles are reusable permission templates: an employee-level role gets
// employee tools, an admin-level role gets management access, and the role name
// is what the account displays.
export default function CustomRolesPanel() {
  const { toast } = useToast();
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', template: 'employee', description: '' });

  const load = async () => {
    try {
      const data = await base44.entities.CustomRole.list('-created_date', 200);
      setRoles(data || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load custom roles' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const create = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (name.length < 2) { toast({ variant: 'destructive', title: 'Enter a role name' }); return; }
    setSaving(true);
    try {
      await base44.entities.CustomRole.create({ name, template: form.template, description: form.description.trim(), active: true });
      toast({ title: 'Role created', description: name });
      setForm({ name: '', template: 'employee', description: '' });
      await load();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Could not create role', description: err.message });
    } finally {
      setSaving(false);
    }
  };

  const update = async (role, patch) => {
    try {
      await base44.entities.CustomRole.update(role.id, patch);
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Update failed', description: e.message });
    }
  };

  const remove = async (role) => {
    if (!confirm(`Delete the "${role.name}" role? Accounts using it keep their current access until reassigned.`)) return;
    try {
      await base44.entities.CustomRole.delete(role.id);
      toast({ title: 'Role deleted' });
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed', description: e.message });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <Card className="p-5 border border-neutral-200 h-fit">
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2 mb-1"><Plus className="w-4 h-4 text-blue-600" /> Create a Role</h2>
        <p className="text-sm text-neutral-500 mb-4">Choose the permission level this role inherits.</p>
        <form onSubmit={create} className="space-y-3">
          <div>
            <Label htmlFor="role-name">Role name</Label>
            <Input id="role-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Accountant" />
          </div>
          <div>
            <Label>Permission template</Label>
            <Select value={form.template} onValueChange={(v) => setForm({ ...form, template: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {PERMISSION_TEMPLATES.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label} — {t.hint}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label htmlFor="role-description">Description <span className="text-xs font-normal text-neutral-400">(optional)</span></Label>
            <Input id="role-description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What this role does" />
          </div>
          <Button type="submit" disabled={saving} className="w-full bg-blue-600 hover:bg-blue-700">
            {saving ? 'Creating...' : 'Create Role'}
          </Button>
        </form>
      </Card>

      <div>
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2 mb-1"><Layers className="w-4 h-4 text-blue-600" /> Custom Roles</h2>
        <p className="text-sm text-neutral-500 mb-4">Assign these from Role Assignments.</p>
        {loading ? (
          <div className="flex justify-center py-10"><Loader2 className="w-5 h-5 animate-spin text-neutral-400" /></div>
        ) : roles.length === 0 ? (
          <Card className="p-8 border border-neutral-200 text-center text-sm text-neutral-500">No custom roles yet.</Card>
        ) : (
          <div className="space-y-3">
            {roles.map((role) => (
              <Card key={role.id} className="p-4 border border-neutral-200">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-900">{role.name}</p>
                    {role.description && <p className="text-xs text-neutral-500 mt-0.5">{role.description}</p>}
                  </div>
                  <Button variant="ghost" size="sm" className="text-red-600 hover:bg-red-50 shrink-0" onClick={() => remove(role)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
                <div className="flex flex-wrap items-center gap-3 mt-3">
                  <div className="w-44">
                    <Select value={role.template} onValueChange={(v) => update(role, { template: v })}>
                      <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {PERMISSION_TEMPLATES.map((t) => (
                          <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-neutral-600">
                    <Switch checked={role.active !== false} onCheckedChange={(v) => update(role, { active: v })} />
                    {role.active !== false ? 'Assignable' : 'Hidden'}
                  </label>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}