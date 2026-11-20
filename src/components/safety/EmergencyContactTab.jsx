import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Pencil, Trash2, Phone, Mail } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { displayName } from '@/lib/displayName';

const empty = { staff_id: '', staff_name: '', contact_name: '', relationship: '', phone: '', email: '', notes: '' };

export default function EmergencyContactTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    setLoading(true);
    try {
      const [d, s] = await Promise.all([
        base44.entities.EmergencyContact.list('-created_date', 200),
        base44.entities.StaffProfile.filter({ active: true }),
      ]);
      setItems(d || []); setStaff(s || []);
    } catch { setItems([]); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const canEdit = user?.role === 'admin' || user?.role === 'owner';

  const openNew = () => { setForm(empty); setEditing(null); setOpen(true); };
  const openEdit = (it) => { setForm({ ...empty, ...it }); setEditing(it); setOpen(true); };

  const save = async () => {
    if (!form.contact_name || !form.phone) { toast({ title: 'Contact name and phone are required', variant: 'destructive' }); return; }
    try {
      if (editing) await base44.entities.EmergencyContact.update(editing.id, form);
      else await base44.entities.EmergencyContact.create(form);
      setOpen(false); toast({ title: editing ? 'Contact updated' : 'Contact added' }); load();
    } catch (e) { toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' }); }
  };
  const remove = async (it) => { await base44.entities.EmergencyContact.delete(it.id); toast({ title: 'Contact removed' }); load(); };

  return (
    <div>
      <div className="flex justify-end mb-4">{canEdit && <Button onClick={openNew} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" /> Add Contact</Button>}</div>
      {loading ? <div className="text-center py-12 text-neutral-400">Loading…</div> : items.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-neutral-400"><Phone className="w-8 h-8 mx-auto mb-2 text-neutral-300" /> No emergency contacts recorded.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((it) => (
            <Card key={it.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="font-semibold text-neutral-900">{it.contact_name}</h3>
                  {it.relationship && <p className="text-xs text-neutral-500">{it.relationship}</p>}
                  {it.staff_name && <p className="text-xs text-neutral-400 mt-1">For: {it.staff_name}</p>}
                  <div className="mt-2 space-y-1">
                    <a href={`tel:${it.phone}`} className="text-sm text-neutral-700 flex items-center gap-1.5 hover:text-red-600"><Phone className="w-3 h-3" /> {it.phone}</a>
                    {it.email && <a href={`mailto:${it.email}`} className="text-sm text-neutral-700 flex items-center gap-1.5 hover:text-red-600"><Mail className="w-3 h-3" /> {it.email}</a>}
                  </div>
                  {it.notes && <p className="text-xs text-neutral-500 mt-2">{it.notes}</p>}
                </div>
                {canEdit && (
                  <div className="flex gap-1 shrink-0">
                    <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => openEdit(it)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600" onClick={() => remove(it)}><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                )}
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>{editing ? 'Edit Contact' : 'Add Emergency Contact'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label>Staff Member</Label>
              <Select value={form.staff_id} onValueChange={(v) => { const s = staff.find((x) => x.id === v); setForm({ ...form, staff_id: v, staff_name: s ? displayName(s) : '' }); }}>
                <SelectTrigger><SelectValue placeholder="Select staff (optional)" /></SelectTrigger>
                <SelectContent>{staff.map((s) => <SelectItem key={s.id} value={s.id}>{displayName(s)}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Contact Name</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
            <div><Label>Relationship</Label><Input value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })} placeholder="Parent, spouse…" /></div>
            <div><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            <div><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
            <div className="col-span-2"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={save}>{editing ? 'Update' : 'Add'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}