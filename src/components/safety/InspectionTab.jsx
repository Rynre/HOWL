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
import { Plus, Pencil, Trash2, ClipboardCheck } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/lib/AuthContext';

const STATUS_COLOR = { pass: 'bg-emerald-50 text-emerald-700', needs_attention: 'bg-amber-50 text-amber-700', fail: 'bg-red-50 text-red-700' };
const empty = { date: '', inspector_name: '', area: '', status: 'pass', findings: '', corrective_action: '', follow_up_date: '', completed: false };

export default function InspectionTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => { setLoading(true); try { const d = await base44.entities.SafetyInspection.list('-date', 200); setItems(d || []); } catch { setItems([]); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const canEdit = user?.role === 'admin' || user?.role === 'owner' || user?.role === 'instructor';

  const openNew = () => { setForm({ ...empty, date: format(new Date(), 'yyyy-MM-dd'), inspector_name: user?.email || '' }); setEditing(null); setOpen(true); };
  const openEdit = (it) => { setForm({ ...empty, ...it, date: it.date ? it.date.slice(0, 10) : '', follow_up_date: it.follow_up_date ? it.follow_up_date.slice(0, 10) : '' }); setEditing(it); setOpen(true); };

  const save = async () => {
    if (!form.date || !form.inspector_name) { toast({ title: 'Date and inspector are required', variant: 'destructive' }); return; }
    try {
      if (editing) await base44.entities.SafetyInspection.update(editing.id, form);
      else await base44.entities.SafetyInspection.create(form);
      setOpen(false); toast({ title: editing ? 'Inspection updated' : 'Inspection recorded' }); load();
    } catch (e) { toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' }); }
  };
  const remove = async (it) => { await base44.entities.SafetyInspection.delete(it.id); toast({ title: 'Inspection deleted' }); load(); };

  return (
    <div>
      <div className="flex justify-end mb-4"><Button onClick={openNew} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" /> New Inspection</Button></div>
      {loading ? <div className="text-center py-12 text-neutral-400">Loading…</div> : items.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-neutral-400"><ClipboardCheck className="w-8 h-8 mx-auto mb-2 text-neutral-300" /> No inspections recorded.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {items.map((it) => (
            <Card key={it.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${STATUS_COLOR[it.status]}`}>{it.status.replace('_', ' ')}</span>
                    {it.date && <span className="text-xs text-neutral-400">{format(parseISO(it.date), 'MMM d, yyyy')}</span>}
                    {it.completed && <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-100 text-emerald-700">Completed</span>}
                  </div>
                  <p className="text-sm font-medium text-neutral-800">{it.area || 'Unspecified area'}</p>
                  <p className="text-xs text-neutral-500">Inspector: {it.inspector_name}</p>
                  {it.findings && <p className="text-sm text-neutral-600 mt-1">{it.findings}</p>}
                  {it.corrective_action && <p className="text-xs text-neutral-600 mt-1"><span className="font-medium">Corrective action:</span> {it.corrective_action}</p>}
                  {it.follow_up_date && <p className="text-xs text-neutral-500">Follow-up: {format(parseISO(it.follow_up_date), 'MMM d, yyyy')}</p>}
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
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit Inspection' : 'New Safety Inspection'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Date</Label><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div><Label>Inspector</Label><Input value={form.inspector_name} onChange={(e) => setForm({ ...form, inspector_name: e.target.value })} /></div>
            <div className="col-span-2"><Label>Area / Location</Label><Input value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} /></div>
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['pass', 'needs_attention', 'fail'].map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.completed} onChange={(e) => setForm({ ...form, completed: e.target.checked })} /> Completed</label></div>
            <div className="col-span-2"><Label>Findings</Label><Textarea rows={3} value={form.findings} onChange={(e) => setForm({ ...form, findings: e.target.value })} /></div>
            <div className="col-span-2"><Label>Corrective Action</Label><Textarea rows={2} value={form.corrective_action} onChange={(e) => setForm({ ...form, corrective_action: e.target.value })} /></div>
            <div><Label>Follow-up Date</Label><Input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={save}>{editing ? 'Update' : 'Record'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}