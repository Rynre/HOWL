import React, { useState, useEffect, useMemo, useRef } from 'react';
import { base44 } from '@/lib/data';
import { registerRefresh } from '@/lib/refreshRegistry';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { startOfMonth, endOfMonth, eachDayOfInterval, format, addMonths, isSameMonth, isSameDay, parseISO } from 'date-fns';
import usePermissions from '@/hooks/usePermissions';
import usePageAccess from '@/hooks/usePageAccess';
import { displayName } from '@/lib/displayName';
import { UNASSIGNED, isAssigned } from '@/lib/assignment';
import { buildScheduleItems } from '@/lib/scheduleItems';
import CancellationRequestsPanel from '@/components/schedule/CancellationRequestsPanel';
import CancelRequestDialog from '@/components/schedule/CancelRequestDialog';
import DayScheduleList from '@/components/schedule/DayScheduleList';

export default function Schedule() {
  const [classes, setClasses] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [classTypes, setClassTypes] = useState([]);
  const [staff, setStaff] = useState([]);
  const [requests, setRequests] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [modalOpen, setModalOpen] = useState(false);
  const { toast } = useToast();
  const [form, setForm] = useState({ class_type_id: '', instructor_id: '', date: '', start_time: '09:00', end_time: '10:00', location: 'Main Training Center' });
  const { user, isAdmin } = usePermissions();
  const { can } = usePageAccess();
  const canSchedule = can('schedule', 'create');
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelReason, setCancelReason] = useState('');
  const [requesting, setRequesting] = useState(false);
  const [busyRequestId, setBusyRequestId] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [sched, shiftRows, types, stf, reqs, pickupRows] = await Promise.all([
        base44.entities.ScheduledClass.list(),
        base44.entities.Shift.list('-start_time', 500).catch(() => []),
        base44.entities.ClassType.filter({ active: true }),
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.CancellationRequest.list('-created_date', 100).catch(() => []),
        base44.entities.PickupRequest.list('-created_date', 300).catch(() => []),
      ]);
      setClasses(sched || []);
      setShifts(shiftRows || []);
      setClassTypes(types || []);
      setStaff(stf || []);
      setRequests(reqs || []);
      setPickups(pickupRows || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load data' });
    } finally {
      setLoading(false);
    }
  };

  const loadAllRef = useRef(loadAll);
  loadAllRef.current = loadAll;
  useEffect(() => { loadAll(); }, []);
  useEffect(() => registerRefresh('/schedule', () => loadAllRef.current()), []);

  const items = useMemo(() => buildScheduleItems(classes, shifts), [classes, shifts]);
  const ownProfile = useMemo(() => staff.find((s) => s.user_id === user?.id) || null, [staff, user]);

  const days = useMemo(() => {
    const start = startOfMonth(currentMonth);
    const end = endOfMonth(currentMonth);
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const itemsOnDay = (day) => items.filter((item) => {
    try { return isSameDay(parseISO(item.start), day); } catch { return false; }
  });

  const itemsOnSelectedDate = itemsOnDay(selectedDate);

  const openCreate = () => {
    setForm({
      class_type_id: '',
      instructor_id: '',
      date: format(selectedDate, 'yyyy-MM-dd'),
      start_time: '09:00',
      end_time: '10:00',
      location: 'Main Training Center',
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.class_type_id || !form.date) {
      toast({ variant: 'destructive', title: 'Pick a class type and a date' });
      return;
    }
    const ct = classTypes.find((c) => c.id === form.class_type_id);
    const inst = staff.find((s) => s.id === form.instructor_id);
    try {
      await base44.entities.ScheduledClass.create({
        class_type_id: form.class_type_id,
        class_type_name: ct?.name,
        instructor_id: inst?.id || UNASSIGNED,
        instructor_name: inst ? displayName(inst) : '',
        start_time: `${form.date}T${form.start_time}:00`,
        end_time: `${form.date}T${form.end_time}:00`,
        location: form.location,
        status: 'scheduled',
      });
      toast({ title: inst ? 'Class scheduled' : 'Class added as unassigned' });
      setModalOpen(false);
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Schedule failed', description: e.message });
    }
  };

  const cancelItem = async (item) => {
    const label = item.kind === 'shift' ? `the shift "${item.title}"` : `"${item.title}"`;
    if (!confirm(`Cancel ${label}?`)) return;
    try {
      if (item.kind === 'shift') {
        await base44.entities.Shift.update(item.id, { status: 'cancelled' });
      } else {
        await base44.entities.ScheduledClass.update(item.id, { status: 'cancelled' });
        if (item.raw?.quote_id) {
          await base44.entities.Quote.update(item.raw.quote_id, { status: 'cancelled' }).catch(() => {});
        }
      }
      toast({ title: 'Cancelled' });
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed', description: e?.response?.data?.error || e.message });
    }
  };

  const requestPickup = async (item) => {
    if (!user?.id) return;
    try {
      await base44.entities.PickupRequest.create({
        item_type: item.kind === 'shift' ? 'shift' : 'class',
        item_id: item.id,
        item_title: item.title,
        item_start_time: item.start,
        item_location: item.location || '',
        requester_id: user.id,
        requester_name: (ownProfile && displayName(ownProfile)) || user.full_name || user.email,
        staff_id: ownProfile?.id || '',
        status: 'pending',
      });
      toast({ title: 'Pickup request sent', description: 'An admin reviews it. The item stays unassigned until then.' });
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Request failed', description: e?.response?.data?.error || e.message });
    }
  };

  const openCancelRequest = (item) => {
    setCancelTarget(item);
    setCancelReason('');
  };

  const submitCancelRequest = async () => {
    if (!cancelTarget || !cancelReason.trim()) return;
    setRequesting(true);
    try {
      await base44.entities.CancellationRequest.create({
        scheduled_class_id: cancelTarget.id,
        class_type_name: cancelTarget.title,
        class_start_time: cancelTarget.start,
        instructor_id: cancelTarget.raw?.instructor_id,
        instructor_name: cancelTarget.personName,
        requested_by_id: user?.id,
        requested_by_name: user?.full_name || user?.email,
        reason: cancelReason.trim(),
        status: 'pending',
      });
      toast({ title: 'Cancellation requested', description: 'An admin reviews it. The class stays scheduled until then.' });
      setCancelTarget(null);
      setCancelReason('');
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Request failed' });
    } finally {
      setRequesting(false);
    }
  };

  const pendingRequests = requests.filter((r) => r.status === 'pending');
  const pendingByClass = {};
  pendingRequests.forEach((r) => { pendingByClass[r.scheduled_class_id] = r; });

  const requestedKeys = new Set(
    pickups
      .filter((p) => p.status === 'pending' && p.requester_id === user?.id)
      .map((p) => `${p.item_type}-${p.item_id}`)
  );

  const reviewRequest = async (r, approve) => {
    setBusyRequestId(r.id);
    try {
      await base44.entities.CancellationRequest.update(r.id, {
        status: approve ? 'approved' : 'denied',
        reviewed_by_name: user?.full_name || user?.email,
        reviewed_at: new Date().toISOString(),
      });
      if (approve) {
        await base44.entities.ScheduledClass.update(r.scheduled_class_id, { status: 'cancelled' });
      }
      toast({ title: approve ? 'Class cancelled' : 'Request denied' });
      loadAll();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Review failed' });
    } finally {
      setBusyRequestId(null);
    }
  };

  const weekDayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className="p-4 md:p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Schedule</h1>
          <p className="text-sm text-neutral-500 mt-1">Bookings, classes and staff shifts in one calendar</p>
        </div>
        {canSchedule && (
          <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" /> Schedule Class
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 mb-4 text-xs text-neutral-600">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Assigned</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Unassigned — open for pickup</span>
      </div>

      {isAdmin && (
        <CancellationRequestsPanel
          requests={pendingRequests}
          busyId={busyRequestId}
          onApprove={(r) => reviewRequest(r, true)}
          onDeny={(r) => reviewRequest(r, false)}
        />
      )}

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Card className="p-5 border border-neutral-200 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-neutral-900 capitalize">{format(currentMonth, 'MMMM yyyy')}</h2>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" onClick={() => setCurrentMonth(addMonths(currentMonth, -1))}><ChevronLeft className="w-4 h-4" /></Button>
                <Button variant="outline" size="sm" onClick={() => { setCurrentMonth(new Date()); setSelectedDate(new Date()); }}>Today</Button>
                <Button variant="outline" size="sm" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}><ChevronRight className="w-4 h-4" /></Button>
              </div>
            </div>
            <div className="grid grid-cols-7 gap-1 mb-1">
              {weekDayLabels.map((d) => (
                <div key={d} className="text-center text-[11px] font-semibold text-neutral-400 py-1">{d}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const dayItems = itemsOnDay(day);
                const isSelected = isSameDay(day, selectedDate);
                const isCurrentMonth = isSameMonth(day, currentMonth);
                return (
                  <button
                    key={day.toISOString()}
                    onClick={() => setSelectedDate(day)}
                    className={`min-h-[64px] rounded-lg p-1.5 text-left border transition-colors ${
                      isSelected ? 'border-blue-500 bg-blue-50' : 'border-neutral-100 hover:border-neutral-300'
                    } ${!isCurrentMonth ? 'opacity-40' : ''}`}
                  >
                    <span className={`text-xs font-medium ${isSelected ? 'text-blue-700' : 'text-neutral-700'}`}>
                      {format(day, 'd')}
                    </span>
                    <div className="mt-1 space-y-0.5">
                      {dayItems.slice(0, 2).map((item) => (
                        <div
                          key={item.key}
                          className={`text-[10px] px-1 py-0.5 rounded truncate text-white ${item.assigned ? 'bg-blue-600' : 'bg-emerald-500'}`}
                        >
                          {item.title}
                        </div>
                      ))}
                      {dayItems.length > 2 && <div className="text-[10px] text-neutral-400 px-1">+{dayItems.length - 2} more</div>}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5 border border-neutral-200">
            <h2 className="font-semibold text-neutral-900 mb-1">{format(selectedDate, 'EEEE, MMM d')}</h2>
            <p className="text-xs text-neutral-500 mb-4">{itemsOnSelectedDate.length} scheduled item(s)</p>
            <DayScheduleList
              items={itemsOnSelectedDate}
              isAdmin={isAdmin}
              pendingByClass={pendingByClass}
              requestedKeys={requestedKeys}
              onRequestPickup={requestPickup}
              onCancelItem={cancelItem}
              onRequestCancel={openCancelRequest}
            />
          </Card>
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Schedule a Class</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Class Type *</Label>
              <ResponsiveSelect
                value={form.class_type_id}
                onValueChange={(v) => setForm({ ...form, class_type_id: v })}
                options={classTypes.map((c) => ({ value: c.id, label: `${c.name} — $${c.price}` }))}
                placeholder="Select class..."
                title="Class Type"
              />
            </div>
            <div>
              <Label>Instructor</Label>
              <ResponsiveSelect
                value={form.instructor_id || 'none'}
                onValueChange={(v) => setForm({ ...form, instructor_id: v === 'none' ? '' : v })}
                options={[{ value: 'none', label: 'None — leave unassigned' }, ...staff.map((s) => ({ value: s.id, label: `${displayName(s)} (${s.job_level})` }))]}
                placeholder="Select instructor..."
                title="Instructor"
              />
              <p className="text-xs text-neutral-500 mt-1">Unassigned classes appear green and staff can request to take them.</p>
            </div>
            <div>
              <Label>Date *</Label>
              <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Start Time</Label>
                <Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
              </div>
              <div>
                <Label>End Time</Label>
                <Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Location</Label>
              <Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">Schedule</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <CancelRequestDialog
        open={!!cancelTarget}
        onOpenChange={(o) => { if (!o) { setCancelTarget(null); setCancelReason(''); } }}
        scheduledClass={cancelTarget ? { ...cancelTarget.raw, class_type_name: cancelTarget.title } : null}
        reason={cancelReason}
        setReason={setCancelReason}
        onSubmit={submitCancelRequest}
        submitting={requesting}
      />
    </div>
  );
}