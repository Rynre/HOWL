import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { useAuth } from '@/lib/AuthContext';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, CheckCircle2, XCircle, CalendarOff } from 'lucide-react';
import { format, parseISO, differenceInCalendarDays } from 'date-fns';
import { displayName } from '@/lib/displayName';
import usePermissions from '@/hooks/usePermissions';

const TYPES = ['vacation', 'sick', 'personal', 'unpaid', 'other'];
const emptyForm = () => ({ staff_id: '', type: 'vacation', start_date: format(new Date(), 'yyyy-MM-dd'), end_date: format(new Date(), 'yyyy-MM-dd'), reason: '', notes: '' });

export default function TimeOff() {
  const { user } = useAuth();
  const { isAdmin } = usePermissions();
  const { toast } = useToast();
  const [staff, setStaff] = useState([]);
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm());
  const [statusFilter, setStatusFilter] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const [stf, req] = await Promise.all([
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.TimeOffRequest.list('-start_date', 500),
      ]);
      setStaff(stf || []);
      setRequests(req || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  // Employees can only request time off for themselves; admins can request for anyone.
  const myStaff = staff.find((s) => s.user_id === user?.id);

  const openCreate = () => {
    const base = emptyForm();
    setForm(isAdmin ? base : { ...base, staff_id: myStaff?.id || '' });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.staff_id || !form.start_date || !form.end_date) { toast({ variant: 'destructive', title: 'Fill required fields' }); return; }
    const st = staff.find((s) => s.id === form.staff_id);
    try {
      await base44.entities.TimeOffRequest.create({
        staff_id: form.staff_id, staff_name: st ? displayName(st) : '', type: form.type,
        user_id: st?.user_id || user?.id || '',
        start_date: form.start_date, end_date: form.end_date, reason: form.reason,
        status: 'pending', notes: form.notes,
      });
      toast({ title: 'Request submitted' });
      setModalOpen(false); load();
    } catch (e) { toast({ variant: 'destructive', title: 'Failed', description: e.message }); }
  };

  const decide = async (r, status) => {
    try {
      await base44.entities.TimeOffRequest.update(r.id, {
        status, decided_by: user?.email || 'admin', decided_at: new Date().toISOString(),
      });
      toast({ title: status === 'approved' ? 'Approved' : 'Rejected' });
      load();
    } catch (e) { toast({ variant: 'destructive', title: 'Failed' }); }
  };

  const remove = async (r) => { if (!confirm('Delete this request?')) return; await base44.entities.TimeOffRequest.delete(r.id); load(); };

  const visible = requests
    .filter((r) => statusFilter === 'all' || r.status === statusFilter)
    .sort((a, b) => new Date(b.start_date) - new Date(a.start_date));

  const statusBadge = (s) => ({
    pending: 'bg-amber-50 text-amber-700', approved: 'bg-green-50 text-green-700', rejected: 'bg-red-50 text-red-700',
  }[s] || 'bg-neutral-100 text-neutral-600');

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><CalendarOff className="w-6 h-6 text-red-600" /> Time Off & Vacation</h1>
          <p className="text-sm text-neutral-500 mt-1">Request and approve time off</p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-2" /> New Request</Button>
      </div>

      <div className="w-48 mb-4">
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Statuses</SelectItem>
            <SelectItem value="pending">Pending</SelectItem>
            <SelectItem value="approved">Approved</SelectItem>
            <SelectItem value="rejected">Rejected</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div></div>
      ) : visible.length === 0 ? (
        <Card className="p-10 border border-neutral-200 text-center"><p className="text-sm text-neutral-400">No time-off requests</p></Card>
      ) : (
        <div className="space-y-3">
          {visible.map((r) => {
            const days = differenceInCalendarDays(parseISO(r.end_date), parseISO(r.start_date)) + 1;
            return (
              <Card key={r.id} className="p-4 border border-neutral-200">
                <div className="flex items-start justify-between flex-wrap gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-neutral-900">{r.staff_name || '—'}</p>
                      <span className="text-xs font-medium text-neutral-500 bg-neutral-100 px-2 py-0.5 rounded-full capitalize">{r.type}</span>
                      <span className={`text-xs font-medium px-2 py-0.5 rounded-full capitalize ${statusBadge(r.status)}`}>{r.status}</span>
                    </div>
                    <p className="text-xs text-neutral-500 mt-1">
                      {format(parseISO(r.start_date), 'MMM d, yyyy')} → {format(parseISO(r.end_date), 'MMM d, yyyy')} · {days} day(s)
                    </p>
                    {r.reason && <p className="text-sm text-neutral-600 mt-1">{r.reason}</p>}
                    {r.decided_by && <p className="text-xs text-neutral-400 mt-1">Decided by {r.decided_by}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && r.status === 'pending' && (
                      <>
                        <Button variant="outline" size="sm" className="border-green-200 text-green-700 hover:bg-green-50" onClick={() => decide(r, 'approved')}>
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                        </Button>
                        <Button variant="outline" size="sm" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => decide(r, 'rejected')}>
                          <XCircle className="w-3.5 h-3.5 mr-1" /> Reject
                        </Button>
                      </>
                    )}
                    {isAdmin && (
                      <Button variant="ghost" size="sm" className="text-neutral-400 hover:bg-neutral-100" onClick={() => remove(r)}>Delete</Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>New Time-Off Request</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Staff *</Label>
              <Select value={form.staff_id} onValueChange={(v) => setForm({ ...form, staff_id: v })} disabled={!isAdmin}>
                <SelectTrigger><SelectValue placeholder="Select staff..." /></SelectTrigger>
                <SelectContent>
                  {(isAdmin ? staff : staff.filter((s) => s.id === myStaff?.id)).map((s) => <SelectItem key={s.id} value={s.id}>{displayName(s)}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v })}>
                <SelectTrigger className="capitalize"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TYPES.map((t) => <SelectItem key={t} value={t} className="capitalize">{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Start Date *</Label><Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} /></div>
              <div><Label>End Date *</Label><Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} /></div>
            </div>
            <div><Label>Reason</Label><Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="Brief reason..." /></div>
            <div><Label>Notes</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">Submit Request</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}