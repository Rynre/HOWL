import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Trash2, Pencil, MapPin, Users, Clock } from 'lucide-react';
import { format, parseISO } from 'date-fns';

const emptyForm = () => ({
  title: '', date: format(new Date(), 'yyyy-MM-dd'), start_time: '10:00', end_time: '11:00',
  location: 'Main Training Center', organizer: '', attendeesInput: '', notes: '',
});

export default function Meetings() {
  const { toast } = useToast();
  const [staff, setStaff] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm());

  const load = async () => {
    setLoading(true);
    try {
      const [stf, mt] = await Promise.all([
        base44.entities.StaffProfile.filter({ active: true }),
        base44.entities.Meeting.list('-start_time', 200),
      ]);
      setStaff(stf || []);
      setMeetings(mt || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm(emptyForm()); setModalOpen(true); };

  const openEdit = (m) => {
    setEditing(m);
    const sd = m.start_time ? parseISO(m.start_time) : new Date();
    setForm({
      title: m.title || '', date: format(sd, 'yyyy-MM-dd'),
      start_time: format(sd, 'HH:mm'), end_time: m.end_time ? format(parseISO(m.end_time), 'HH:mm') : '11:00',
      location: m.location || '', organizer: m.organizer || '',
      attendeesInput: (m.attendees || []).join(', '), notes: m.notes || '',
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title || !form.date) { toast({ variant: 'destructive', title: 'Fill title and date' }); return; }
    const attendees = form.attendeesInput.split(',').map((s) => s.trim()).filter(Boolean);
    const payload = {
      title: form.title, start_time: `${form.date}T${form.start_time}:00`, end_time: `${form.date}T${form.end_time}:00`,
      location: form.location, organizer: form.organizer, attendees, notes: form.notes, status: editing?.status || 'scheduled',
    };
    try {
      if (editing) { await base44.entities.Meeting.update(editing.id, payload); toast({ title: 'Meeting updated' }); }
      else { await base44.entities.Meeting.create(payload); toast({ title: 'Meeting scheduled' }); }
      setModalOpen(false); load();
    } catch (e) { toast({ variant: 'destructive', title: 'Failed', description: e.message }); }
  };

  const remove = async (m) => { if (!confirm('Delete this meeting?')) return; await base44.entities.Meeting.delete(m.id); toast({ title: 'Deleted' }); load(); };

  const upcoming = meetings
    .filter((m) => m.status !== 'cancelled')
    .sort((a, b) => new Date(a.start_time) - new Date(b.start_time));

  return (
    <div className="p-8 max-w-5xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><Users className="w-6 h-6 text-red-600" /> Meetings</h1>
          <p className="text-sm text-neutral-500 mt-1">Schedule team meetings and training sessions</p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-2" /> Schedule Meeting</Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div></div>
      ) : upcoming.length === 0 ? (
        <Card className="p-10 border border-neutral-200 text-center"><Users className="w-8 h-8 text-neutral-300 mx-auto mb-2" /><p className="text-sm text-neutral-400">No meetings scheduled</p></Card>
      ) : (
        <div className="space-y-3">
          {upcoming.map((m) => (
            <Card key={m.id} className="p-4 border border-neutral-200">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold text-neutral-900">{m.title}</p>
                  <p className="text-xs text-neutral-500 mt-1 flex items-center gap-1"><Clock className="w-3 h-3" /> {format(parseISO(m.start_time), 'EEE, MMM d · h:mm a')} – {m.end_time ? format(parseISO(m.end_time), 'h:mm a') : '—'}</p>
                  {m.location && <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1"><MapPin className="w-3 h-3" /> {m.location}</p>}
                  {m.organizer && <p className="text-xs text-neutral-500 mt-0.5">Organized by {m.organizer}</p>}
                  {(m.attendees && m.attendees.length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-2">
                      {m.attendees.map((a, i) => <span key={i} className="text-xs bg-neutral-100 text-neutral-600 px-2 py-0.5 rounded-full">{a}</span>)}
                    </div>
                  )}
                  {m.notes && <p className="text-xs text-neutral-600 mt-2">{m.notes}</p>}
                </div>
                <div className="flex gap-1">
                  <Button variant="ghost" size="sm" className="h-7" onClick={() => openEdit(m)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" className="h-7 text-red-600 hover:bg-red-50" onClick={() => remove(m)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Meeting' : 'Schedule Meeting'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div><Label>Title *</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Meeting topic..." /></div>
            <div className="grid grid-cols-3 gap-3">
              <div><Label>Date *</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
              <div><Label>Start</Label><Input type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} /></div>
              <div><Label>End</Label><Input type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} /></div>
            </div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div><Label>Organizer</Label><Input value={form.organizer} onChange={(e) => setForm({ ...form, organizer: e.target.value })} placeholder="Organizer name..." /></div>
            <div><Label>Attendees (comma-separated)</Label><Input value={form.attendeesInput} onChange={(e) => setForm({ ...form, attendeesInput: e.target.value })} placeholder="Jane Doe, John Smith..." /></div>
            <div><Label>Notes</Label><Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">{editing ? 'Save' : 'Schedule'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}