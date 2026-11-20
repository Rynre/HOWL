import React, { useState, useEffect, useRef } from 'react';
import { list, listAll } from '@/lib/offline/repo';
import { registerRefresh } from '@/lib/refreshRegistry';
import { useAuth } from '@/lib/AuthContext';
import usePermissions from '@/hooks/usePermissions';
import { Calendar, Users, DollarSign, Clock, TrendingUp, AlertCircle } from 'lucide-react';
import { Card } from '@/components/ui/card';

export default function Dashboard() {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const [stats, setStats] = useState({ classes: 0, staff: 0, revenue: 0, hours: 0, upcoming: 0 });
  const [upcoming, setUpcoming] = useState([]);
  const [recentLedger, setRecentLedger] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      // Employees only ever see their own numbers; admins see the whole operation.
      const { data: myStaffRows } = await list('StaffProfile', { user_id: user?.id });
      const myProfile = isAdmin ? null : myStaffRows[0] || null;
      const [{ data: classes }, { data: staff }, { data: ledger }, { data: timeEntries }] = await Promise.all([
        listAll('ScheduledClass'),
        list('StaffProfile', { active: true }),
        listAll('LedgerEntry', '-date', 10),
        listAll('TimeEntry'),
      ]);

      const now = new Date();
      const myClasses = isAdmin
        ? (classes || [])
        : (classes || []).filter((c) => myProfile && c.instructor_id === myProfile.id);
      const myLedger = isAdmin
        ? (ledger || [])
        : (ledger || []).filter((l) => l.user_id === user?.id || l.created_by_id === user?.id);
      const myEntries = isAdmin
        ? (timeEntries || [])
        : (timeEntries || []).filter((t) => myProfile && t.staff_id === myProfile.id);

      const upcomingClasses = myClasses
        .filter((c) => new Date(c.start_time) >= now && c.status === 'scheduled')
        .sort((a, b) => new Date(a.start_time) - new Date(b.start_time))
        .slice(0, 5);

      const revenue = myLedger
        .filter((l) => l.type === 'income')
        .reduce((sum, l) => sum + (l.amount || 0), 0);
      const expenses = myLedger
        .filter((l) => l.type === 'expense')
        .reduce((sum, l) => sum + (l.amount || 0), 0);

      const totalHours = myEntries.reduce((sum, t) => {
        if (t.clock_in && t.clock_out) {
          return sum + (new Date(t.clock_out) - new Date(t.clock_in)) / 3600000;
        }
        return sum;
      }, 0);

      setStats({
        classes: myClasses.filter((c) => c.status === 'scheduled').length,
        staff: (staff || []).length,
        revenue: revenue - expenses,
        hours: Math.round(totalHours * 10) / 10,
        upcoming: upcomingClasses.length,
      });
      setUpcoming(upcomingClasses);
      setRecentLedger(myLedger);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => { load(); }, []);
  useEffect(() => registerRefresh('/', () => loadRef.current()), []);

  const statCards = isAdmin
    ? [
        { label: 'Scheduled Classes', value: stats.classes, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Active Staff', value: stats.staff, icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'Net Revenue', value: `$${stats.revenue.toLocaleString()}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
        { label: 'Staff Hours', value: `${stats.hours}h`, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
      ]
    : [
        { label: 'My Scheduled Classes', value: stats.classes, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'My Upcoming Classes', value: stats.upcoming, icon: Calendar, color: 'text-blue-600', bg: 'bg-blue-50' },
        { label: 'My Net Ledger', value: `$${stats.revenue.toLocaleString()}`, icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
        { label: 'My Hours', value: `${stats.hours}h`, icon: Clock, color: 'text-amber-600', bg: 'bg-amber-50' },
      ];

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <div className="p-8 max-w-6xl">
      <div className="mb-8">
        <h1 className="text-2xl font-semibold text-neutral-900">Dashboard</h1>
        <p className="text-sm text-neutral-500 mt-1">
          {isAdmin ? 'Overview of your training operations' : 'Your classes, hours, and ledger at a glance'}
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <Card key={s.label} className="p-5 border border-neutral-200">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 rounded-lg ${s.bg} flex items-center justify-center`}>
                  <Icon className={`w-5 h-5 ${s.color}`} />
                </div>
              </div>
              <p className="text-2xl font-semibold text-neutral-900">{s.value}</p>
              <p className="text-xs text-neutral-500 mt-1">{s.label}</p>
            </Card>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 border border-neutral-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-neutral-900">{isAdmin ? 'Upcoming Classes' : 'My Upcoming Classes'}</h2>
            <Calendar className="w-4 h-4 text-neutral-400" />
          </div>
          {upcoming.length === 0 ? (
            <div className="py-8 text-center">
              <AlertCircle className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-sm text-neutral-400">No upcoming classes scheduled</p>
            </div>
          ) : (
            <div className="space-y-3">
              {upcoming.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">{c.class_type_name || 'Untitled Class'}</p>
                    <p className="text-xs text-neutral-500">{c.instructor_name || 'Unassigned'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs font-medium text-neutral-700">
                      {new Date(c.start_time).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                    <p className="text-xs text-neutral-400">
                      {new Date(c.start_time).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 border border-neutral-200">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-neutral-900">{isAdmin ? 'Recent Ledger Activity' : 'My Ledger Activity'}</h2>
            <TrendingUp className="w-4 h-4 text-neutral-400" />
          </div>
          {recentLedger.length === 0 ? (
            <div className="py-8 text-center">
              <DollarSign className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
              <p className="text-sm text-neutral-400">No ledger entries yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentLedger.slice(0, 5).map((l) => (
                <div key={l.id} className="flex items-center justify-between py-2 border-b border-neutral-100 last:border-0">
                  <div>
                    <p className="text-sm font-medium text-neutral-900">{l.description}</p>
                    <p className="text-xs text-neutral-500">{l.category} · {new Date(l.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                  </div>
                  <p className={`text-sm font-semibold ${l.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                    {l.type === 'income' ? '+' : '-'}${(l.amount || 0).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}