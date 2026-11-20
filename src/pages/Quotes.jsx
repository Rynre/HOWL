import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { useToast } from '@/components/ui/use-toast';
import { getRefreshHandler } from '@/lib/refreshRegistry';
import InquiryList from '@/components/quotes/InquiryList';
import BookingDialog from '@/components/quotes/BookingDialog';
import PickupRequestsPanel from '@/components/quotes/PickupRequestsPanel';
import usePermissions from '@/hooks/usePermissions';
import { displayName } from '@/lib/displayName';
import { syncQuoteEvent } from '@/lib/quotes';
import { Loader2, Search, ClipboardList, CheckCircle2, XCircle, UserCheck, GraduationCap, Stethoscope, Calendar, Clock, Mail, Phone, Users, CalendarCheck, Plus, RotateCcw } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const STATUS_FILTERS = [
  { value: 'pending', label: 'Unassigned' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
];

const statusStyle = {
  pending: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  assigned: 'bg-blue-50 text-blue-700 border-blue-200',
  completed: 'bg-neutral-100 text-neutral-600 border-neutral-200',
  cancelled: 'bg-neutral-100 text-neutral-500 border-neutral-200',
};

export default function Quotes() {
  const { toast } = useToast();
  const { user } = usePermissions();
  const [quotes, setQuotes] = useState([]);
  const [staff, setStaff] = useState([]);
  const [classTypes, setClassTypes] = useState([]);
  const [services, setServices] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('quotes');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState({ open: false, quote: null, inquiry: null });
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignStaffId, setAssignStaffId] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [saving, setSaving] = useState(false);

  const lookup = { staff, classTypes, services };

  const load = async () => {
    setLoading(true);
    try {
      const [q, s, ct, sv, pk] = await Promise.all([
        base44.entities.Quote.list('-created_date', 500),
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.ClassType.filter({ active: true }),
        base44.entities.PublicService.filter({ active: true }),
        base44.entities.PickupRequest.filter({ status: 'pending' }).catch(() => []),
      ]);
      setQuotes(q || []);
      setStaff((s || []).filter((x) => x.full_name));
      setClassTypes(ct || []);
      setServices(sv || []);
      setPickups(pk || []);
    } catch (err) {
      toast({ title: 'Failed to load bookings', description: err.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const refreshSchedule = () => {
    try { getRefreshHandler('/schedule')?.(); } catch { /* schedule not mounted */ }
  };

  // Every booking lives on the shared Schedule: created when booked, updated when
  // reassigned or completed, removed when cancelled.
  const applyChanges = async (quote, changes, msg) => {
    const next = { ...quote, ...changes };
    try {
      const eventId = await syncQuoteEvent(next, lookup);
      const payload = { ...changes, calendar_event_id: eventId };
      await base44.entities.Quote.update(quote.id, payload);
      setQuotes((prev) => prev.map((q) => (q.id === quote.id ? { ...q, ...payload } : q)));
      refreshSchedule();
      toast({ title: msg });
    } catch (err) {
      toast({ title: 'Update failed', description: err?.response?.data?.error || err.message, variant: 'destructive' });
    }
  };

  const openAssign = (q) => {
    setAssignTarget(q);
    const existing = staff.find((s) => s.id === q.assigned_staff_id) ||
      staff.find((s) => s.full_name === q.assigned_to);
    setAssignStaffId(existing?.id || '');
  };

  const saveAssign = async () => {
    if (!assignTarget) return;
    const person = staff.find((s) => s.id === assignStaffId);
    setSaving(true);
    try {
      await applyChanges(assignTarget, {
        assigned_staff_id: person?.id || '',
        assigned_to: person ? displayName(person) : '',
        status: assignTarget.status === 'completed' ? 'completed' : (person ? 'assigned' : 'pending'),
      }, person ? `Assigned to ${displayName(person)}` : 'Left unassigned for pickup');
      setAssignTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const complete = (q) => applyChanges(q, { status: 'completed' }, 'Marked completed');
  const cancel = (q) => {
    if (!confirm(`Cancel the booking for ${q.customer_name}?`)) return;
    applyChanges(q, { status: 'cancelled' }, 'Booking cancelled');
  };
  const reopen = (q) => applyChanges(q, { status: q.assigned_staff_id ? 'assigned' : 'pending' }, 'Booking reopened');

  const approvePickup = async (req) => {
    setBusyId(req.id);
    try {
      const person = staff.find((s) => s.id === req.staff_id);
      const name = person ? displayName(person) : (req.requester_name || 'Staff member');
      if (req.item_type === 'shift') {
        await base44.entities.Shift.update(req.item_id, {
          staff_id: person?.id || req.requester_id,
          staff_name: name,
          status: 'confirmed',
        });
      } else {
        await base44.entities.ScheduledClass.update(req.item_id, {
          instructor_id: person?.id || req.requester_id,
          instructor_name: name,
        });
        const linked = quotes.find((q) => q.calendar_event_id === req.item_id || q.id === req.item_id);
        if (linked) {
          await base44.entities.Quote.update(linked.id, {
            assigned_staff_id: person?.id || '',
            assigned_to: name,
            status: 'assigned',
          });
        }
      }
      const reviewed = { reviewed_by_name: user?.full_name || user?.email || '', reviewed_at: new Date().toISOString() };
      await base44.entities.PickupRequest.update(req.id, { status: 'approved', ...reviewed });
      const others = pickups.filter((p) => p.item_id === req.item_id && p.id !== req.id);
      if (others.length) {
        await base44.entities.PickupRequest.bulkUpdate(others.map((p) => ({ id: p.id, status: 'declined', ...reviewed })));
      }
      toast({ title: `Assigned to ${name}` });
      refreshSchedule();
      load();
    } catch (err) {
      toast({ title: 'Could not assign', description: err?.response?.data?.error || err.message, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const declinePickup = async (req) => {
    setBusyId(req.id);
    try {
      await base44.entities.PickupRequest.update(req.id, {
        status: 'declined',
        reviewed_by_name: user?.full_name || user?.email || '',
        reviewed_at: new Date().toISOString(),
      });
      setPickups((prev) => prev.filter((p) => p.id !== req.id));
      toast({ title: 'Request declined' });
    } catch (err) {
      toast({ title: 'Could not decline', description: err.message, variant: 'destructive' });
    } finally {
      setBusyId(null);
    }
  };

  const filtered = quotes
    .filter((q) => (filter === 'all' ? true : q.status === filter))
    .filter((q) => {
      if (!query.trim()) return true;
      const t = query.toLowerCase();
      return (q.customer_name || '').toLowerCase().includes(t) ||
        (q.customer_email || '').toLowerCase().includes(t) ||
        (q.offering_name || '').toLowerCase().includes(t);
    });

  const counts = quotes.reduce((acc, q) => {
    acc[q.status] = (acc[q.status] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="p-4 md:p-6 space-y-4 max-w-6xl mx-auto">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-blue-600" />
            <h1 className="text-2xl font-bold text-neutral-900">Bookings & Quotes</h1>
          </div>
          <p className="text-sm text-neutral-600 mt-1">Bookings, quotes and certification inquiries. Every booking appears on the Schedule, assigned or open for staff pickup.</p>
        </div>
        <Button onClick={() => setDialog({ open: true, quote: null, inquiry: null })} className="bg-blue-600 hover:bg-blue-700 text-white">
          <Plus className="w-4 h-4 mr-2" /> New booking
        </Button>
      </div>

      <div className="flex gap-1 border-b border-neutral-200">
        {[{ v: 'quotes', l: 'Booking & Quotes' }, { v: 'inquiries', l: 'Certification Inquiries' }].map((t) => (
          <button
            key={t.v}
            onClick={() => setTab(t.v)}
            className={`px-4 py-2 text-sm font-medium -mb-px border-b-2 transition-colors ${tab === t.v ? 'border-blue-500 text-blue-600' : 'border-transparent text-neutral-500 hover:text-neutral-700'}`}
          >
            {t.l}
          </button>
        ))}
      </div>

      <div className={`space-y-4 ${tab === 'inquiries' ? 'hidden' : ''}`}>
        <PickupRequestsPanel requests={pickups} busyId={busyId} onApprove={approvePickup} onDecline={declinePickup} />

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s.value}
              onClick={() => setFilter(s.value)}
              className={`p-3 rounded-lg border text-left transition-colors ${filter === s.value ? 'border-blue-500 bg-blue-50' : 'border-neutral-200 bg-white hover:border-neutral-300'}`}
            >
              <p className="text-xs uppercase font-semibold text-neutral-500">{s.label}</p>
              <p className="text-lg font-bold text-neutral-900">{s.value === 'all' ? quotes.length : (counts[s.value] || 0)}</p>
            </button>
          ))}
        </div>

        <div className="relative max-w-sm">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, email, or class…" className="pl-9" />
        </div>

        {loading ? (
          <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-neutral-400" /></div>
        ) : filtered.length === 0 ? (
          <Card><CardContent className="py-12 text-center text-sm text-neutral-500">No bookings in this view.</CardContent></Card>
        ) : (
          <div className="space-y-3">
            {filtered.map((q) => (
              <Card key={q.id} className="border border-neutral-200">
                <CardContent className="p-4">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${q.offering_type === 'service' ? 'bg-blue-50' : 'bg-red-50'}`}>
                        {q.offering_type === 'service' ? <Stethoscope className="w-5 h-5 text-blue-600" /> : <GraduationCap className="w-5 h-5 text-red-600" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-semibold text-neutral-900">{q.customer_name}</p>
                          <span className={`text-xs font-medium px-2 py-0.5 rounded-full border ${statusStyle[q.status] || statusStyle.pending}`}>{q.status}</span>
                          {q.calendar_event_id && (
                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border bg-slate-50 text-slate-600 border-slate-200">
                              <CalendarCheck className="w-3 h-3" /> On schedule
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-neutral-700">{q.offering_name}</p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1 mt-1 text-xs text-neutral-500">
                          <span className="inline-flex items-center gap-1"><Mail className="w-3 h-3" /> {q.customer_email}</span>
                          {q.customer_phone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" /> {q.customer_phone}</span>}
                          {q.preferred_date && <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {format(parseISO(q.preferred_date), 'MMM d, yyyy')}</span>}
                          {q.preferred_time && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" /> {q.preferred_time}</span>}
                          <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> {q.party_size || 1}</span>
                        </div>
                        <p className="text-xs mt-1">
                          {q.assigned_to
                            ? <span className="text-blue-700 font-medium">Assigned: {q.assigned_to}</span>
                            : <span className="text-emerald-700 font-medium">Unassigned — open for pickup</span>}
                        </p>
                        {q.notes && <p className="text-xs text-neutral-500 mt-1 italic whitespace-pre-wrap">"{q.notes}"</p>}
                      </div>
                    </div>

                    <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
                      <p className="text-xl font-bold text-neutral-900">${(Number(q.amount) || 0).toFixed(2)}</p>
                      <div className="flex flex-wrap gap-2 justify-end">
                        {q.status !== 'completed' && q.status !== 'cancelled' && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => openAssign(q)} className="h-8">
                              <UserCheck className="w-3.5 h-3.5" /> {q.assigned_to ? 'Reassign' : 'Assign'}
                            </Button>
                            <Button size="sm" onClick={() => complete(q)} className="bg-green-600 hover:bg-green-700 text-white h-8">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => cancel(q)} className="h-8 text-red-600 hover:bg-red-50">
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </Button>
                          </>
                        )}
                        {(q.status === 'completed' || q.status === 'cancelled') && (
                          <Button size="sm" variant="ghost" onClick={() => reopen(q)} className="h-8 text-neutral-500">
                            <RotateCcw className="w-3.5 h-3.5" /> Reopen
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {tab === 'inquiries' && <InquiryList onConvert={(inquiry) => setDialog({ open: true, quote: null, inquiry })} />}

      <BookingDialog
        open={dialog.open}
        onOpenChange={(open) => setDialog((d) => ({ ...d, open }))}
        quote={dialog.quote}
        inquiry={dialog.inquiry}
        staff={staff}
        classTypes={classTypes}
        services={services}
        onSaved={load}
      />

      <Dialog open={!!assignTarget} onOpenChange={(o) => !o && setAssignTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign instructor</DialogTitle>
          </DialogHeader>
          {assignTarget && (
            <div className="space-y-3 py-1">
              <p className="text-sm text-neutral-600">{assignTarget.customer_name} · {assignTarget.offering_name}</p>
              <div>
                <Label>Instructor</Label>
                <div className="mt-1">
                  <ResponsiveSelect
                    value={assignStaffId || 'none'}
                    onValueChange={(v) => setAssignStaffId(v === 'none' ? '' : v)}
                    options={[{ value: 'none', label: 'None — leave unassigned' }, ...staff.map((s) => ({ value: s.id, label: displayName(s) }))]}
                    placeholder="Select instructor"
                    title="Instructor"
                  />
                </div>
                <p className="text-xs text-neutral-500 mt-1">
                  {assignStaffId ? 'The Schedule entry turns blue as assigned.' : 'The Schedule entry stays green and open to staff pickup requests.'}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setAssignTarget(null)}>Cancel</Button>
            <Button onClick={saveAssign} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}