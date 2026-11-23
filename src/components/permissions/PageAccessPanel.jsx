import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { APP_PAGES, applyRoleRestrictions, defaultAccessFor, STAFF_FORMS_ACCESS } from '@/lib/pages';
import { Loader2, Save, ShieldCheck } from 'lucide-react';

const ACTIONS = [
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
];

// Page-level access matrix. Stored per role: the employee template (role_key
// 'employee') or a custom role (role_key = custom role id).
export default function PageAccessPanel() {
  const { toast } = useToast();
  const [roles, setRoles] = useState([]);
  const [roleKey, setRoleKey] = useState('employee');
  const [access, setAccess] = useState(defaultAccessFor(false));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await base44.entities.CustomRole.list();
        setRoles((list || []).filter((r) => r.active !== false));
      } catch {
        setRoles([]);
      }
    })();
  }, []);

  const load = async (key) => {
    setLoading(true);
    try {
      const rows = await base44.entities.RolePermission.filter({ role_key: key });
      const next = defaultAccessFor(false);
      (rows || []).forEach((r) => {
        if (!next[r.page_key]) return;
        next[r.page_key] = {
          view: Boolean(r.can_view),
          create: Boolean(r.can_create),
          edit: Boolean(r.can_edit),
          delete: Boolean(r.can_delete),
        };
      });
      setAccess(applyRoleRestrictions(next, false));
    } catch {
      setAccess(defaultAccessFor(false));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(roleKey); }, [roleKey]);

  const setPage = (pageKey, patch) => {
    setAccess((prev) => ({ ...prev, [pageKey]: { ...prev[pageKey], ...patch } }));
  };

  const toggleView = (pageKey, view) => {
    setPage(pageKey, view
      ? { view: true }
      : { view: false, create: false, edit: false, delete: false });
  };

  const save = async () => {
    setSaving(true);
    try {
      const existing = await base44.entities.RolePermission.filter({ role_key: roleKey });
      const byPage = new Map((existing || []).map((r) => [r.page_key, r]));
      const creates = [];
      const updates = [];
      APP_PAGES.forEach((p) => {
        const a = p.key === 'forms' ? STAFF_FORMS_ACCESS : access[p.key] || {};
        const row = {
          can_view: Boolean(a.view),
          can_create: Boolean(a.view && a.create),
          can_edit: Boolean(a.view && a.edit),
          can_delete: Boolean(a.view && a.delete),
        };
        const current = byPage.get(p.key);
        if (current) updates.push({ id: current.id, ...row });
        else creates.push({ role_key: roleKey, page_key: p.key, ...row });
      });
      if (creates.length) await base44.entities.RolePermission.bulkCreate(creates);
      if (updates.length) await base44.entities.RolePermission.bulkUpdate(updates);
      toast({ title: 'Page access saved', description: 'Employees see the change on their next page load.' });
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e.message });
    } finally {
      setSaving(false);
    }
  };

  const groups = useMemo(() => {
    const map = new Map();
    APP_PAGES.forEach((p) => {
      if (!map.has(p.group)) map.set(p.group, []);
      map.get(p.group).push(p);
    });
    return Array.from(map.entries());
  }, []);

  const roleOptions = [
    { key: 'employee', label: 'Employee (default)' },
    ...roles.map((r) => ({ key: r.id, label: r.name })),
  ];

  return (
    <div>
      <div className="mb-4">
        <h2 className="font-semibold text-neutral-900 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-600" /> Page Access
        </h2>
        <p className="text-sm text-neutral-500 mt-1">
          Choose which pages a role can open, and which actions it can take there. Admins and owners always have full access.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {roleOptions.map((r) => (
          <Button
            key={r.key}
            size="sm"
            variant={roleKey === r.key ? 'default' : 'outline'}
            onClick={() => setRoleKey(r.key)}
            className={roleKey === r.key ? 'bg-blue-600 hover:bg-blue-700' : 'border-neutral-200'}
          >
            {r.label}
          </Button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>
      ) : (
        <div className="space-y-4">
          {groups.map(([group, pages]) => (
            <Card key={group} className="border border-neutral-200 overflow-hidden">
              <div className="px-4 py-2 bg-neutral-50 border-b border-neutral-200">
                <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{group}</p>
              </div>
              <div className="divide-y divide-neutral-100">
                {pages.map((p) => {
                  const a = access[p.key] || {};
                  return (
                    <div key={p.key} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <label className="flex items-center gap-2 flex-1 min-w-0 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(a.view)}
                          disabled={p.key === 'forms'}
                          onChange={(e) => toggleView(p.key, e.target.checked)}
                          className="rounded"
                        />
                        <span className="text-sm font-medium text-neutral-800 truncate">{p.label}</span>
                      </label>
                      <div className="flex items-center gap-4 pl-6 sm:pl-0">
                        {ACTIONS.map((act) => (
                          <label
                            key={act.key}
                            className={`flex items-center gap-1.5 text-xs ${a.view ? 'text-neutral-600 cursor-pointer' : 'text-neutral-300 cursor-not-allowed'}`}
                          >
                            <input
                              type="checkbox"
                              checked={Boolean(a.view && a[act.key])}
                              disabled={!a.view || p.key === 'forms'}
                              onChange={(e) => setPage(p.key, { [act.key]: e.target.checked })}
                              className="rounded"
                            />
                            {act.label}
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}

          <div className="flex justify-end">
            <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
              {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Save page access
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}