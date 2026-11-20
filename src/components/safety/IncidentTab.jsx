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
import { Plus, Pencil, Trash2, AlertTriangle, Search } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/lib/AuthContext';

const TYPE_LABEL = { incident: 'Incident', injury: 'Injury', emergency: 'Emergency', equipment_problem: 'Equipment Problem' };
const SEV_COLOR = { low: 'bg-blue-50 text-blue-700', medium: 'bg-amber-50 text-amber-700', high: 'bg-orange-50 text-orange-700', critical: 'bg-red-50 text-red-700' };
const STATUS_COLOR = { open: 'bg-red-100 text-red-700', in_progress: 'bg-amber-100 text-amber-700', resolved: 'bg-emerald-100 text-emerald-700', closed: 'bg-neutral-100 text-neutral-600' };

const empty = { report_type: 'incident', severity: 'medium', date_time: '', location: '', involved_persons: '', description: '', status: 'open', corrective_action: '', follow_up_status: 'none', follow_up_date: '', follow_up_notes: '' };

export default function IncidentTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('all');
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => {
    setLoading(true);
    try { const d = await base44.entities.IncidentReport.list('-date_time', 200); setItems(d || []); }
    catch { setItems([]); } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const canEdit = user?.role === 'admin' || user?.role === 'owner';

  const filtered = items.filter((i) => (filterType === 'all' || i.report_type === filterType) &&
    (!query || (i.description || '').toLowerCase().includes(query.toLowerCase()) || (i.location || '').toLowerCase().includes(query.toLowerCase())));

  const openNew = () => { setForm({ ...empty, date_time: new Date().toISOString().slice(0, 16), reported_by_name: user?.email || '' }); setEditing(null); setOpen(true); };
  const openEdit = (it) => { setForm({ ...empty, ...it, date_time: it.date_time ? it.date_time.slice(0, 16) : '' }); setEditing(it); setOpen(true); };

  const save = async () => {
    if (!form.description || !form.date_time) { toast({ title: 'Description and date are required', variant: 'destructive' }); return; }
    const payload = { ...form, date_time: new Date(form.date_time).toISOString(), reported_by_name: form.reported_by_name || user?.email || '' };
    try {
      if (editing) await base44.entities.IncidentReport.update(editing.id, payload);
      else await base44.entities.IncidentReport.create(payload);
      setOpen(false); toast({ title: editing ? 'Report updated' : 'Report created' }); load();
    } catch (e) { toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' }); }
  };

  const remove = async (it) => { await base44.entities.IncidentReport.delete(it.id); toast({ title: 'Report deleted' }); load(); };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-lg px-3 h-9">
          <Search className="w-4 h-4 text-neutral-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search description or location…" className="outline-none text-sm w-56 bg-transparent" />
        </div>
        <Select value={filterType} onValueChange={setFilterType}>
          <SelectTrigger className="w-44 h-9 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {Object.entries(TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
        <div className="ml-auto"><Button onClick={openNew} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" /> New Report</Button></div>
      </div>

      {loading ? <div className="text-center py-12 text-neutral-400">Loading reports…</div> : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-neutral-400"><AlertTriangle className="w-8 h-8 mx-auto mb-2 text-neutral-300" /> No incident reports found.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((it) => (
            <Card key={it.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-neutral-100 text-neutral-700">{TYPE_LABEL[it.report_type]}</span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${SEV_COLOR[it.severity]}`}>{it.severity}</span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${STATUS_COLOR[it.status]}`}>{it.status.replace('_', ' ')}</span>
                    {it.follow_up_status === 'pending' && <span className="text-xs font-semibold px-2 py-0.5 rounded bg-blue-50 text-blue-700">Follow-up: pending</span>}
                    {it.follow_up_status === 'completed' && <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">Follow-up: done</span>}
                    {it.date_time && <span className="text-xs text-neutral-400">{format(parseISO(it.date_time), 'MMM d, yyyy · h:mm a')}</span>}
                  </div>
                  <p className="text-sm text-neutral-800">{it.description}</p>
                  {it.location && <p className="text-xs text-neutral-500 mt-1">📍 {it.location}</p>}
                  {it.involved_persons && <p className="text-xs text-neutral-500">Persons: {it.involved_persons}</p>}
                  {it.corrective_action && <p className="text-xs text-neutral-600 mt-1"><span className="font-medium">Corrective action:</span> {it.corrective_action}</p>}
                  {it.follow_up_notes && <p className="text-xs text-neutral-500 mt-1"><span className="font-medium">Follow-up:</span> {it.follow_up_notes}{it.follow_up_date ? ` (due ${format(parseISO(it.follow_up_date), 'MMM d, yyyy')})` : ''}</p>}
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
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{editing ? 'Edit Report' : 'New Incident Report'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Report Type</Label>
              <Select value={form.report_type} onValueChange={(v) => setForm({ ...form, report_type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(TYPE_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Severity</Label>
              <Select value={form.severity} onValueChange={(v) => setForm({ ...form, severity: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['low', 'medium', 'high', 'critical'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Date & Time</Label><Input type="datetime-local" value={form.date_time} onChange={(e) => setForm({ ...form, date_time: e.target.value })} /></div>
            <div><Label>Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
            <div className="col-span-2"><Label>Involved Persons</Label><Input value={form.involved_persons} onChange={(e) => setForm({ ...form, involved_persons: e.target.value })} placeholder="Names of people involved" /></div>
            <div className="col-span-2"><Label>Description</Label><Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div><Label>Status</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['open', 'in_progress', 'resolved', 'closed'].map((s) => <SelectItem key={s} value={s}>{s.replace('_', ' ')}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Follow-up Status</Label>
              <Select value={form.follow_up_status} onValueChange={(v) => setForm({ ...form, follow_up_status: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{['none', 'pending', 'completed'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="col-span-2"><Label>Corrective Action</Label><Textarea rows={2} value={form.corrective_action} onChange={(e) => setForm({ ...form, corrective_action: e.target.value })} /></div>
            <div><Label>Follow-up Date</Label><Input type="date" value={form.follow_up_date} onChange={(e) => setForm({ ...form, follow_up_date: e.target.value })} /></div>
            <div className="col-span-2"><Label>Follow-up Notes</Label><Textarea rows={2} value={form.follow_up_notes} onChange={(e) => setForm({ ...form, follow_up_notes: e.target.value })} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" onClick={save}>{editing ? 'Update' : 'Create'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}