import React, { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { useToast } from '@/components/ui/use-toast';
import { displayName } from '@/lib/displayName';
import { roleLabel, PLATFORM_ROLES } from '@/lib/roles';
import { Loader2, ShieldCheck, UserCog } from 'lucide-react';

// Assigns the account's real role. A custom role maps onto its permission
// template, so the permission badge here always matches actual access.
export default function RoleAssignmentList() {
  const { toast } = useToast();
  const [users, setUsers] = useState([]);
  const [customRoles, setCustomRoles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');

  const load = async () => {
    try {
      const [people, roles] = await Promise.all([
        base44.functions.invoke('listAppUsers', {}),
        base44.entities.CustomRole.list(),
      ]);
      setUsers(people?.data?.users || []);
      setCustomRoles(roles || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load roles' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const options = [
    ...PLATFORM_ROLES.filter((r) => r.value !== 'owner').map((r) => ({ value: `platform:${r.value}`, label: r.label })),
    ...customRoles.filter((r) => r.active !== false).map((r) => ({ value: `custom:${r.id}`, label: r.name })),
  ];

  const selectedValue = (u) => (u.custom_role_id ? `custom:${u.custom_role_id}` : `platform:${u.role}`);

  const changeRole = async (u, value) => {
    setSavingId(u.id);
    try {
      const payload = value.startsWith('custom:')
        ? { user_id: u.id, custom_role_id: value.slice(7) }
        : { user_id: u.id, role: value.slice(9) };
      const res = await base44.functions.invoke('setUserRole', payload);
      if (res?.data?.error) throw new Error(res.data.error);
      toast({ title: 'Role updated', description: `${displayName(u)} · ${value.startsWith('custom:') ? customRoles.find((r) => r.id === value.slice(7))?.name : PLATFORM_ROLES.find((r) => `platform:${r.value}` === value)?.label}` });
      await load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Role change failed', description: e?.response?.data?.error || e.message });
    } finally {
      setSavingId('');
    }
  };

  if (loading) {
    return <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>;
  }

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2"><UserCog className="w-4 h-4 text-blue-600" /> Role Assignments</h2>
        <p className="text-sm text-neutral-500 mt-1">Change any employee's role. Access updates immediately.</p>
      </div>

      {users.length === 0 ? (
        <Card className="p-10 border border-neutral-200 text-center text-sm text-neutral-500">No accounts found.</Card>
      ) : (
        <div className="space-y-3">
          {users.map((u) => {
            const admin = u.role === 'admin' || u.role === 'owner';
            return (
              <Card key={u.id} className="p-4 border border-neutral-200">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium text-neutral-900 truncate">{displayName(u)}</p>
                    <p className="text-xs text-neutral-500 truncate">{u.email}</p>
                    <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${admin ? 'bg-red-50 text-red-700 border-red-200' : 'bg-blue-50 text-blue-700 border-blue-200'}`}>
                        {roleLabel(u)}
                      </span>
                      <span className={`text-[11px] px-2 py-0.5 rounded-full border ${u.disabled ? 'bg-neutral-100 text-neutral-600 border-neutral-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                        {u.disabled ? 'Disabled' : 'Active'}
                      </span>
                      {u.role === 'owner' && <span className="text-[11px] text-neutral-500 flex items-center gap-1"><ShieldCheck className="w-3 h-3" /> Owner</span>}
                    </div>
                  </div>
                  <div className="sm:w-56 shrink-0">
                    <ResponsiveSelect
                      value={selectedValue(u)}
                      onValueChange={(v) => changeRole(u, v)}
                      options={options}
                      placeholder="Select role"
                      title={`Role for ${displayName(u)}`}
                      disabled={savingId === u.id || u.role === 'owner'}
                      triggerClassName="w-full"
                    />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}