import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { addWeeks, format, parseISO } from 'date-fns';
import { displayName } from '@/lib/displayName';
import { UNASSIGNED } from '@/lib/assignment';
import { Loader2 } from 'lucide-react';

const STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled'];

const emptyForm = (profileId) => ({
  staff_id: profileId || '',
  title: '',
  date: format(new Date(), 'yyyy-MM-dd'),
  start_time: '09:00',
  end_time: '17:00',
  location: 'Main Training Center',
  status: 'scheduled',
  notes: '',
});

export default function ShiftDialog({ open, onClose, onSaved, staff, editing, ownProfile, canAssignAnyone }) {
  const { toast } = useToast();
  const [form, setForm] = useState(emptyForm());
  const [repeatWeeks, setRepeatWeeks] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setRepeatWeeks(1);
    if (editing) {
      const start = editing.start_time ? parseISO(editing.start_time) : new Date();
      setForm({
        staff_id: editing.staff_id || '',
        title: editing.title || '',
        date: format(start, 'yyyy-MM-dd'),
        start_time: format(start, 'HH:mm'),
        end_time: editing.end_time ? format(parseISO(editing.end_time), 'HH:mm') : '17:00',
        location: editing.location || '',
        status: editing.status || 'scheduled',
        notes: editing.notes || '',
      });
    } else {
      setForm(emptyForm(ownProfile?.id));
    }
  }, [open, editing, ownProfile]);

  const save = async () => {
    if (!form.staff_id || !form.date) {
      toast({ variant: 'destructive', title: 'Select a staff member and date' });
      return;
    }
    const person = staff.find((s) => s.id === form.staff_id);
    const base = {
      staff_id: form.staff_id,
      staff_name: form.staff_id === UNASSIGNED ? 'Unassigned' : (person ? displayName(person) : ''),
      title: form.title,
      location: form.location,
      status: form.status,
      notes: form.notes,
    };
    const stamp = (day) => ({
      start_time: `${format(day, 'yyyy-MM-dd')}T${form.start_time}:00`,
      end_time: `${format(day, 'yyyy-MM-dd')}T${form.end_time}:00`,
    });
    const start = parseISO(form.date);

    setSaving(true);
    try {
      if (editing) {
        await base44.entities.Shift.update(editing.id, { ...base, ...stamp(start) });
        toast({ title: 'Shift updated' });
      } else if (repeatWeeks > 1) {
        const rows = Array.from({ length: repeatWeeks }, (_, i) => ({ ...base, ...stamp(addWeeks(start, i)) }));
        await base44.entities.Shift.bulkCreate(rows);
        toast({ title: `${rows.length} shifts created` });
      } else {
        await base44.entities.Shift.create({ ...base, ...stamp(start) });
        toast({ title: 'Shift created' });
      }
      onSaved();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e?.response?.data?.error || e.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{editing ? 'Edit Shift' : 'Create Shift'}</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2 max-h-[65vh] overflow-y-auto pr-1">
          <div>
            <Label>Staff *</Label>
            <Select value={form.staff_id} onValueChange={(v) => setForm({ ...form, staff_id: v })} disabled={!canAssignAnyone}>
              <SelectTrigger><SelectValue placeholder="Select staff..." /></SelectTrigger>
              <SelectContent>
                {canAssignAnyone && <SelectItem value={UNASSIGNED}>Unassigned — open for pickup</SelectItem>}
                {staff.map((s) => <SelectItem key={s.id} value={s.id}>{displayName(s)}</SelectItem>)}
              </SelectContent>
            </Select>
            {!canAssignAnyone && <p className="text-xs text-neutral-400 mt-1">You can create and manage your own shifts.</p>}
            {canAssignAnyone && (
              <p className="text-xs text-neutral-400 mt-1">
                {form.staff_id === UNASSIGNED
                  ? 'Shows on the Schedule as unassigned (green) — staff can request to take it.'
                  : 'Shows on the Schedule as assigned (blue).'}
              </p>
            )}
          </div>
          <div>
            <Label>Shift Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Pool Lifeguard Shift" />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><Label>Date *</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div><Label>Start</Label><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
            <div><Label>End</Label><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
          </div>
          {!editing && (
            <div className="rounded-lg border border-neutral-200 p-3">
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                <input
                  type="checkbox"
                  className="rounded border-neutral-300"
                  checked={repeatWeeks > 1}
                  onChange={(e) => setRepeatWeeks(e.target.checked ? 4 : 1)}
                />
                Repeat this shift weekly
              </label>
              {repeatWeeks > 1 && (
                <div className="flex items-center gap-2 mt-2">
                  <Input
                    type="number"
                    min={2}
                    max={52}
                    className="w-20"
                    value={repeatWeeks}
                    onChange={(e) => setRepeatWeeks(Math.min(52, Math.max(2, Number(e.target.value) || 2)))}
                  />
                  <span className="text-xs text-neutral-500">weeks in a row, same weekday and times</span>
                </div>
              )}
            </div>
          )}
          <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
          <div>
            <Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {STATUSES.map((st) => <SelectItem key={st} value={st} className="capitalize">{st}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div><Label>Notes</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
            {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
            {editing ? 'Save' : repeatWeeks > 1 ? `Create ${repeatWeeks} shifts` : 'Create'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}