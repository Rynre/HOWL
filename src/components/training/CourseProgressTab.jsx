import React, { useEffect, useMemo, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';

const STATUS_STYLES = {
  not_started: { bg: 'bg-neutral-100', text: 'text-neutral-600', label: 'Not Started' },
  in_progress: { bg: 'bg-amber-50', text: 'text-amber-700', label: 'In Progress' },
  completed: { bg: 'bg-green-50', text: 'text-green-700', label: 'Completed' },
};

export default function CourseProgressTab({ isAdmin, user }) {
  const [staff, setStaff] = useState(null);
  const [classes, setClasses] = useState(null);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [s, c, p] = await Promise.all([
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.ClassType.list(),
        base44.entities.CourseProgress.list(),
      ]);
      setStaff(s || []); setClasses(c || []); setProgress(p || []); setLoading(false);
    })();
  }, []);

  const byKey = useMemo(() => {
    const m = {};
    (progress || []).forEach((pr) => { m[pr.staff_id + '|' + pr.class_type_id] = pr; });
    return m;
  }, [progress]);

  const me = (staff || []).find((s) => s.user_id === user?.id);
  const rows = isAdmin ? (staff || []) : (me ? [me] : []);

  const setStatus = async (s, cls, status, pr) => {
    if (pr) await base44.entities.CourseProgress.update(pr.id, { status });
    else await base44.entities.CourseProgress.create({ staff_id: s.id, staff_name: s.full_name, class_type_id: cls.id, class_type_name: cls.name, status });
    const refreshed = await base44.entities.CourseProgress.list();
    setProgress(refreshed || []);
  };

  if (loading) return <div className="w-6 h-6 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" />;
  if (!rows.length) return <p className="text-sm text-neutral-500">No staff profile linked to your account yet.</p>;

  return (
    <div className="space-y-4">
      {rows.map((s) => (
        <Card key={s.id}>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-full bg-neutral-200 flex items-center justify-center text-xs font-semibold text-neutral-600">{(s.full_name || '?').charAt(0)}</div>
              <h3 className="font-semibold text-sm text-neutral-900">{s.full_name}</h3>
            </div>
            {(!classes || classes.length === 0) ? (
              <p className="text-xs text-neutral-400">No classes configured.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {classes.map((cls) => {
                  const pr = byKey[s.id + '|' + cls.id];
                  const st = STATUS_STYLES[pr?.status || 'not_started'];
                  return (
                    <div key={cls.id} className="flex items-center justify-between border border-neutral-200 rounded-lg px-3 py-2">
                      <span className="text-sm text-neutral-700 truncate pr-2">{cls.name}</span>
                      {isAdmin ? (
                        <Select value={pr?.status || 'not_started'} onValueChange={(v) => setStatus(s, cls, v, pr)}>
                          <SelectTrigger className={`h-7 w-36 text-xs border-0 ${st.bg} ${st.text}`}><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="not_started">Not Started</SelectItem>
                            <SelectItem value="in_progress">In Progress</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <span className={`text-xs px-2 py-1 rounded-full ${st.bg} ${st.text}`}>{st.label}</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}