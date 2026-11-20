import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/lib/data';
import { useAuth } from '@/lib/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { useToast } from '@/components/ui/use-toast';
import { CalendarClock, ChevronLeft, ChevronRight, Timer, AlertTriangle, CheckCircle2, XCircle, Clock4, UserX, Download } from 'lucide-react';
import { startOfWeek, endOfWeek, addWeeks, format, parseISO, isWithinInterval, differenceInMinutes } from 'date-fns';
import { displayName } from '@/lib/displayName';
import usePermissions from '@/hooks/usePermissions';

const OVERTIME_DAILY = 8;
const OVERTIME_WEEKLY = 40;
const LATE_GRACE_MIN = 5;

// Paid minutes on the clock, excluding regular breaks and lunch breaks
const paidMinutes = (e) =>
  Math.max(
    0,
    differenceInMinutes(new Date(e.clock_out), new Date(e.clock_in)) -
      (e.total_break_minutes || 0) -
      (e.total_lunch_minutes || 0)
  );

export default function Timesheets() {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [staff, setStaff] = useState([]);
  const [entries, setEntries] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [staffFilter, setStaffFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const [stf, ent, cls] = await Promise.all([
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.TimeEntry.list(),
        base44.entities.ScheduledClass.list(),
      ]);
      setStaff(stf || []);
      setEntries(ent || []);
      setClasses(cls || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load timesheets' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const weekEnd = endOfWeek(weekStart, { weekStartsOn: 1 });
  // Employees only ever see their own week.
  const myStaffId = staff.find((s) => s.user_id === user?.id)?.id;
  const scopeStaffId = isAdmin ? staffFilter : (myStaffId || 'none');

  const completedInWeek = useMemo(() => {
    return (entries || [])
      .filter((e) => e.clock_in && e.clock_out)
      .filter((e) => {
        try { return isWithinInterval(parseISO(e.clock_in), { start: weekStart, end: weekEnd }); }
        catch { return false; }
      })
      .filter((e) => scopeStaffId === 'all' || e.staff_id === scopeStaffId)
      .sort((a, b) => new Date(b.clock_in) - new Date(a.clock_in));
  }, [entries, weekStart, weekEnd, scopeStaffId]);

  const weeklyHoursByStaff = useMemo(() => {
    const map = {};
    for (const e of completedInWeek) {
      const h = paidMinutes(e) / 60;
      map[e.staff_id] = (map[e.staff_id] || 0) + h;
    }
    return map;
  }, [completedInWeek]);

  const totalHours = useMemo(() => Object.values(weeklyHoursByStaff).reduce((a, b) => a + b, 0), [weeklyHoursByStaff]);
  const overtimeHours = useMemo(() => Object.values(weeklyHoursByStaff).reduce((a, b) => a + Math.max(0, b - OVERTIME_WEEKLY), 0), [weeklyHoursByStaff]);
  const pendingCount = completedInWeek.filter((e) => (e.approval_status || 'pending') === 'pending').length;

  const absences = useMemo(() => {
    return (classes || [])
      .filter((c) => c.status !== 'cancelled')
      .filter((c) => {
        try { return isWithinInterval(parseISO(c.start_time), { start: weekStart, end: weekEnd }); }
        catch { return false; }
      })
      .filter((c) => scopeStaffId === 'all' || c.instructor_id === scopeStaffId)
      .filter((c) => {
        const cs = parseISO(c.start_time).getTime();
        return !(entries || []).some((e) =>
          e.staff_id === c.instructor_id &&
          e.clock_in &&
          Math.abs(new Date(e.clock_in).getTime() - cs) < 6 * 3600000
        );
      })
      .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));
  }, [classes, entries, weekStart, weekEnd, scopeStaffId]);

  const lateCount = completedInWeek.filter((e) => {
    if (!e.scheduled_class_id) return false;
    const cls = (classes || []).find((c) => c.id === e.scheduled_class_id);
    if (!cls) return false;
    const late = differenceInMinutes(new Date(e.clock_in), parseISO(cls.start_time));
    return late > LATE_GRACE_MIN;
  }).length;

  const setApproval = async (entry, status) => {
    try {
      await base44.entities.TimeEntry.update(entry.id, {
        approval_status: status,
        approved_by: status === 'pending' ? '' : (user?.email || 'admin'),
        approved_at: status === 'pending' ? '' : new Date().toISOString(),
      });
      toast({
        title: status === 'approved' ? 'Timesheet approved' : status === 'rejected' ? 'Timesheet rejected' : 'Timesheet reopened for correction',
      });
      const ent = await base44.entities.TimeEntry.list();
      setEntries(ent || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to update approval' });
    }
  };

  const lateMinutes = (e) => {
    if (!e.scheduled_class_id) return 0;
    const cls = (classes || []).find((c) => c.id === e.scheduled_class_id);
    if (!cls) return 0;
    return Math.max(0, differenceInMinutes(new Date(e.clock_in), parseISO(cls.start_time)));
  };

  const approveAllPending = async () => {
    const pending = completedInWeek.filter((e) => (e.approval_status || 'pending') === 'pending');
    if (!pending.length) return;
    await base44.entities.TimeEntry.bulkUpdate(pending.map((e) => ({
      id: e.id,
      approval_status: 'approved',
      approved_by: user?.email || 'admin',
      approved_at: new Date().toISOString(),
    })));
    toast({ title: `${pending.length} timesheets approved` });
    const ent = await base44.entities.TimeEntry.list();
    setEntries(ent || []);
  };

  const exportCsv = () => {
    const rows = [['Staff', 'Date', 'Clock In', 'Clock Out', 'Break Min', 'Lunch Min', 'Hours', 'Late Min', 'Overtime', 'Approval', 'Approved By', 'Location']];
    for (const e of completedInWeek) {
      const hrs = paidMinutes(e) / 60;
      const wHrs = weeklyHoursByStaff[e.staff_id] || 0;
      rows.push([
        e.staff_name || '', format(parseISO(e.clock_in), 'yyyy-MM-dd'),
        format(parseISO(e.clock_in), 'HH:mm'), format(parseISO(e.clock_out), 'HH:mm'),
        e.total_break_minutes || 0, e.total_lunch_minutes || 0, hrs.toFixed(2), lateMinutes(e),
        (hrs > OVERTIME_DAILY || wHrs > OVERTIME_WEEKLY) ? 'Yes' : '',
        e.approval_status || 'pending', e.approved_by || '', e.clock_in_location || '',
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `timesheets-${format(weekStart, 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const summaryCards = [
    { label: 'Total Hours', value: totalHours.toFixed(1), icon: Timer, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Overtime Hours', value: overtimeHours.toFixed(1), icon: CalendarClock, color: 'text-amber-600', bg: 'bg-amber-50' },
    { label: 'Late Punches', value: lateCount, icon: AlertTriangle, color: 'text-red-600', bg: 'bg-red-50' },
    { label: 'Pending Approval', value: pendingCount, icon: Clock4, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Timesheets & Attendance</h1>
          <p className="text-sm text-neutral-500 mt-1">
            {isAdmin ? 'Review hours, overtime, late punches, and approve entries' : 'Your own hours and approval status'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <div className="w-56">
              <ResponsiveSelect
                value={staffFilter}
                onValueChange={setStaffFilter}
                options={[{ value: 'all', label: 'All Staff' }, ...staff.map((s) => ({ value: s.id, label: displayName(s) }))]}
                placeholder="Filter staff"
                title="Filter by Staff"
              />
            </div>
          )}
          <Button onClick={exportCsv} variant="outline" className="border-neutral-300">
            <Download className="w-4 h-4 mr-2" /> Export Payroll CSV
          </Button>
          {isAdmin && (
            <Button onClick={approveAllPending} variant="outline" className="border-neutral-300" disabled={pendingCount === 0}>
              <CheckCircle2 className="w-4 h-4 mr-2" /> Approve All Pending
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setWeekStart(addWeeks(weekStart, -1))}><ChevronLeft className="w-4 h-4" /></Button>
          <span className="text-sm font-medium text-neutral-700 px-3">
            {format(weekStart, 'MMM d')} – {format(weekEnd, 'MMM d, yyyy')}
          </span>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))}>This Week</Button>
          <Button variant="outline" size="sm" onClick={() => setWeekStart(addWeeks(weekStart, 1))}><ChevronRight className="w-4 h-4" /></Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {summaryCards.map((c) => {
              const Icon = c.icon;
              return (
                <Card key={c.label} className="p-4 border border-neutral-200">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-neutral-500">{c.label}</p>
                      <p className="text-2xl font-semibold text-neutral-900 mt-1">{c.value}</p>
                    </div>
                    <div className={`w-10 h-10 rounded-lg ${c.bg} flex items-center justify-center`}>
                      <Icon className={`w-5 h-5 ${c.color}`} />
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          <Card className="border border-neutral-200 overflow-hidden mb-8">
            <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-50">
              <h2 className="font-semibold text-neutral-900 text-sm">Timesheet Entries</h2>
            </div>
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 text-neutral-500 text-xs uppercase">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">Staff</th>
                    <th className="text-left font-medium px-4 py-3">Date</th>
                    <th className="text-left font-medium px-4 py-3">In / Out</th>
                    <th className="text-left font-medium px-4 py-3">Break</th>
                    <th className="text-left font-medium px-4 py-3">Lunch</th>
                    <th className="text-left font-medium px-4 py-3">Hours</th>
                    <th className="text-left font-medium px-4 py-3">Late</th>
                    <th className="text-left font-medium px-4 py-3">Overtime</th>
                    <th className="text-left font-medium px-4 py-3">Approval</th>
                    <th className="text-right font-medium px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {completedInWeek.length === 0 ? (
                    <tr><td colSpan={10} className="text-center py-10 text-neutral-400">No completed entries this week</td></tr>
                  ) : completedInWeek.map((e) => {
                    const hrs = paidMinutes(e) / 60;
                    const wHrs = weeklyHoursByStaff[e.staff_id] || 0;
                    const isOT = hrs > OVERTIME_DAILY || wHrs > OVERTIME_WEEKLY;
                    const late = lateMinutes(e);
                    const isLate = late > LATE_GRACE_MIN;
                    const approval = e.approval_status || 'pending';
                    return (
                      <tr key={e.id} className="hover:bg-neutral-50">
                        <td className="px-4 py-3 font-medium text-neutral-900">{e.staff_name || '—'}</td>
                        <td className="px-4 py-3 text-neutral-600">{format(parseISO(e.clock_in), 'EEE, MMM d')}</td>
                        <td className="px-4 py-3 text-neutral-600">{format(parseISO(e.clock_in), 'h:mm a')} → {format(parseISO(e.clock_out), 'h:mm a')}</td>
                        <td className="px-4 py-3 text-neutral-600">{e.total_break_minutes || 0}m</td>
                        <td className="px-4 py-3 text-neutral-600">{e.total_lunch_minutes || 0}m</td>
                        <td className="px-4 py-3 font-medium text-neutral-900">{hrs.toFixed(2)}</td>
                        <td className="px-4 py-3">
                          {isLate ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600 bg-red-50 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3 h-3" /> {late}m
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-400">On time</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {isOT ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                              <CalendarClock className="w-3 h-3" /> OT
                            </span>
                          ) : (
                            <span className="text-xs text-neutral-400">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {approval === 'approved' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-green-600"><CheckCircle2 className="w-3.5 h-3.5" /> Approved</span>
                          ) : approval === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-red-600"><XCircle className="w-3.5 h-3.5" /> Rejected</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500"><Clock4 className="w-3.5 h-3.5" /> Pending</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {approval === 'pending' && isAdmin ? (
                            <div className="flex justify-end gap-1">
                              <Button variant="outline" size="sm" className="h-7 text-xs border-green-200 text-green-700 hover:bg-green-50" onClick={() => setApproval(e, 'approved')}>
                                <CheckCircle2 className="w-3 h-3 mr-1" /> Approve
                              </Button>
                              <Button variant="outline" size="sm" className="h-7 text-xs border-red-200 text-red-700 hover:bg-red-50" onClick={() => setApproval(e, 'rejected')}>
                                <XCircle className="w-3 h-3 mr-1" /> Reject
                              </Button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <span className="text-xs text-neutral-400">{e.approved_by ? `by ${e.approved_by}` : '—'}</span>
                              {isAdmin && approval !== 'pending' && (
                                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setApproval(e, 'pending')}>
                                  Revert to pending
                                </Button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {/* Mobile stacked cards */}
            <div className="md:hidden divide-y divide-neutral-100">
              {completedInWeek.length === 0 ? (
                <p className="text-center py-10 text-neutral-400">No completed entries this week</p>
              ) : completedInWeek.map((e) => {
                const hrs = paidMinutes(e) / 60;
                const wHrs = weeklyHoursByStaff[e.staff_id] || 0;
                const isOT = hrs > OVERTIME_DAILY || wHrs > OVERTIME_WEEKLY;
                const late = lateMinutes(e);
                const isLate = late > LATE_GRACE_MIN;
                const approval = e.approval_status || 'pending';
                return (
                  <div key={e.id} className="p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-neutral-900">{e.staff_name || '—'}</p>
                      <span className="text-sm font-semibold text-neutral-900">{hrs.toFixed(2)}h</span>
                    </div>
                    <p className="text-xs text-neutral-500">{format(parseISO(e.clock_in), 'EEE, MMM d')} · {format(parseISO(e.clock_in), 'h:mm a')} → {format(parseISO(e.clock_out), 'h:mm a')}</p>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <span className="text-neutral-500">Break: {e.total_break_minutes || 0}m · Lunch: {e.total_lunch_minutes || 0}m</span>
                      {isLate ? <span className="text-red-600">Late {late}m</span> : <span className="text-neutral-400">On time</span>}
                      {isOT && <span className="text-amber-700">Overtime</span>}
                    </div>
                    <div className="flex items-center justify-between">
                      {approval === 'approved' ? <span className="text-xs text-green-600">Approved</span> : approval === 'rejected' ? <span className="text-xs text-red-600">Rejected</span> : <span className="text-xs text-neutral-500">Pending</span>}
                      {approval === 'pending' && isAdmin && (
                        <div className="flex gap-1">
                          <Button variant="outline" size="sm" className="h-7 text-xs border-green-200 text-green-700 hover:bg-green-50" onClick={() => setApproval(e, 'approved')}>Approve</Button>
                          <Button variant="outline" size="sm" className="h-7 text-xs border-red-200 text-red-700 hover:bg-red-50" onClick={() => setApproval(e, 'rejected')}>Reject</Button>
                        </div>
                      )}
                      {isAdmin && approval !== 'pending' && (
                        <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => setApproval(e, 'pending')}>Revert to pending</Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="border border-neutral-200 overflow-hidden">
            <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-50 flex items-center gap-2">
              <UserX className="w-4 h-4 text-red-600" />
              <h2 className="font-semibold text-neutral-900 text-sm">Absences — Scheduled Classes Without a Punch</h2>
            </div>
            {absences.length === 0 ? (
              <p className="text-sm text-neutral-400 py-8 text-center">No absences detected this week</p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {absences.map((c) => (
                  <div key={c.id} className="px-5 py-3 flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-neutral-900">{c.class_type_name}</p>
                      <p className="text-xs text-neutral-500">{format(parseISO(c.start_time), 'EEE, MMM d · h:mm a')}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-neutral-500">Instructor</p>
                      <p className="text-sm font-medium text-neutral-900">{c.instructor_name || '—'}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}