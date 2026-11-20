import React, { useEffect, useState, useMemo } from 'react';
import { base44 } from '@/lib/data';
import { useAuth } from '@/lib/AuthContext';
import { Card, CardContent } from '@/components/ui/card';
import { LogIn, Users, Activity, ShieldAlert } from 'lucide-react';
import { format } from 'date-fns';

export default function LoginActivity() {
  const { user } = useAuth();
  const [events, setEvents] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const data = await base44.entities.LoginEvent.list('-occurred_at', 500);
        if (mounted) setEvents(data || []);
      } catch (e) {
        if (mounted) setEvents([]);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const list = events || [];
  const uniqueUsers = useMemo(() => new Set(list.map((e) => e.email)).size, [list]);
  const lastLogin = list[0]?.occurred_at;

  if (!['admin', 'owner'].includes(user?.role)) {
    return (
      <div className="p-8 text-sm text-neutral-500 flex items-center gap-2">
        <ShieldAlert className="w-4 h-4" /> Admins only.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="p-8">
        <div className="w-6 h-6 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  const stats = [
    { label: 'Total Sign-ins', value: list.length, icon: LogIn },
    { label: 'Unique Staff', value: uniqueUsers, icon: Users },
    { label: 'Most Recent', value: lastLogin ? format(new Date(lastLogin), 'MMM d, h:mm a') : '—', icon: Activity },
  ];

  return (
    <div className="p-6 md:p-8 space-y-6 max-w-6xl">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Login Activity</h1>
        <p className="text-sm text-neutral-500 mt-1">When staff sign in to the app.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {stats.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label}>
              <CardContent className="p-5">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-50 flex items-center justify-center">
                    <Icon className="w-5 h-5 text-red-600" />
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500">{s.label}</p>
                    <p className="text-lg font-semibold text-neutral-900">{s.value}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardContent className="p-0">
          {list.length === 0 ? (
            <div className="p-10 text-center text-sm text-neutral-500">
              No login activity recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-xs text-neutral-500 uppercase tracking-wide">
                    <th className="px-4 py-3 font-medium">Staff</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Method</th>
                    <th className="px-4 py-3 font-medium">Event</th>
                    <th className="px-4 py-3 font-medium">When</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((e) => (
                    <tr key={e.id} className="border-b border-neutral-100 hover:bg-neutral-50">
                      <td className="px-4 py-3 text-neutral-900 font-medium">{e.email}</td>
                      <td className="px-4 py-3 capitalize text-neutral-600">{e.role || '—'}</td>
                      <td className="px-4 py-3 capitalize text-neutral-600">{e.auth_method}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium capitalize ${e.event_type === 'signup' ? 'bg-green-50 text-green-700' : 'bg-blue-50 text-blue-700'}`}>
                          {e.event_type}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {e.occurred_at ? format(new Date(e.occurred_at), 'MMM d, yyyy h:mm a') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}