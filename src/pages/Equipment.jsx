import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Package, Plus, Pencil, Trash2, Boxes, Archive, ArrowUpRight, ArrowDownLeft, Clock } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import BulkUpdateEquipmentDialog from '@/components/equipment/BulkUpdateEquipmentDialog';
import ResponsiveSelect from '@/components/ui/responsive-select';

export default function Equipment() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', description: '', status: 'in_storage', estimated_use_minutes: 60, location: 'Main Storage', checked_out_to: '', notes: '', active: true });
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState([]);
  const [bulkOpen, setBulkOpen] = useState(false);

  const toggleSelect = (id) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);
  const selectAll = () => setSelected(items.map((i) => i.id));
  const clearSelection = () => setSelected([]);
  const allSelected = items.length > 0 && selected.length === items.length;

  const applyBulk = async (patch) => {
    if (selected.length === 0 || Object.keys(patch).length === 0) return;
    try {
      await base44.entities.Equipment.bulkUpdate(selected.map((id) => ({ id, ...patch })));
      toast({ title: `Updated ${selected.length} item${selected.length === 1 ? '' : 's'}` });
      clearSelection();
      load();
    } catch (e) {
      toast({ title: 'Bulk update failed', description: String(e?.message || e), variant: 'destructive' });
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.Equipment.list();
      setItems(data || []);
    } catch (e) {
      toast({ title: 'Failed to load equipment', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => { setEditing(null); setForm({ name: '', description: '', status: 'in_storage', estimated_use_minutes: 60, location: 'Main Storage', checked_out_to: '', notes: '', active: true }); setDialogOpen(true); };
  const openEdit = (it) => { setEditing(it); setForm({ name: it.name || '', description: it.description || '', status: it.status || 'in_storage', estimated_use_minutes: it.estimated_use_minutes ?? 60, location: it.location || 'Main Storage', checked_out_to: it.checked_out_to || '', notes: it.notes || '', active: it.active !== false }); setDialogOpen(true); };

  const save = async () => {
    if (!form.name.trim()) { toast({ title: 'Name is required', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      const cleanForm = { ...form, checked_out_to: form.status === 'in_storage' ? '' : form.checked_out_to };
      if (editing) await base44.entities.Equipment.update(editing.id, cleanForm);
      else await base44.entities.Equipment.create(cleanForm);
      setDialogOpen(false);
      load();
      toast({ title: editing ? 'Equipment updated' : 'Equipment added' });
    } catch (e) {
      toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (it) => {
    const next = it.status === 'in_storage' ? 'out' : 'in_storage';
    const previous = it;
    // Optimistic: reflect the toggle immediately
    setItems((arr) => arr.map((i) => i.id === it.id ? { ...i, status: next, checked_out_to: next === 'in_storage' ? '' : (i.checked_out_to || '') } : i));
    try {
      await base44.entities.Equipment.update(it.id, { status: next, checked_out_to: next === 'in_storage' ? '' : (it.checked_out_to || '') });
      load();
    } catch (e) {
      // Revert on failure
      setItems((arr) => arr.map((i) => i.id === it.id ? previous : i));
      toast({ title: 'Update failed', variant: 'destructive' });
    }
  };

  const remove = async (it) => {
    if (!confirm(`Delete "${it.name}"?`)) return;
    try { await base44.entities.Equipment.delete(it.id); load(); toast({ title: 'Deleted' }); }
    catch (e) { toast({ title: 'Delete failed', variant: 'destructive' }); }
  };

  const inStorage = items.filter((i) => i.status === 'in_storage').length;
  const outCount = items.length - inStorage;
  const totalMins = items.reduce((s, i) => s + (i.estimated_use_minutes || 0), 0);

  return (
    <div className="p-6 md:p-8 max-w-7xl mx-auto">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><Boxes className="w-6 h-6 text-red-600" /> Equipment Tracking</h1>
          <p className="text-sm text-neutral-500 mt-1">Track equipment in storage or checked out, with usage time estimates.</p>
        </div>
        <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4" /> Add Equipment</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <Card><CardContent className="pt-6"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-emerald-50 flex items-center justify-center"><Archive className="w-5 h-5 text-emerald-600" /></div><div><p className="text-2xl font-semibold">{inStorage}</p><p className="text-xs text-neutral-500">In Storage</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center"><ArrowUpRight className="w-5 h-5 text-amber-600" /></div><div><p className="text-2xl font-semibold">{outCount}</p><p className="text-xs text-neutral-500">Checked Out</p></div></div></CardContent></Card>
        <Card><CardContent className="pt-6"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center"><Clock className="w-5 h-5 text-blue-600" /></div><div><p className="text-2xl font-semibold">{Math.round(totalMins / 60 * 10) / 10}h</p><p className="text-xs text-neutral-500">Est. Total Use Time</p></div></div></CardContent></Card>
      </div>

      {loading ? (
        <div className="text-center py-20 text-neutral-400">Loading equipment…</div>
      ) : items.length === 0 ? (
        <Card><CardContent className="py-16 text-center"><Package className="w-10 h-10 mx-auto text-neutral-300 mb-3" /><p className="text-neutral-500">No equipment yet. Click “Add Equipment” to get started.</p></CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((it) => {
            const isSel = selected.includes(it.id);
            return (
            <Card key={it.id} className={`flex flex-col transition-shadow ${isSel ? 'ring-2 ring-red-500' : ''}`}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <input type="checkbox" checked={isSel} onChange={() => toggleSelect(it.id)} className="mt-0.5 h-4 w-4 rounded border-neutral-300 text-red-600 focus:ring-red-500" />
                    <CardTitle className="text-base flex items-center gap-2 min-w-0"><Package className="w-4 h-4 text-neutral-400 shrink-0" /> <span className="truncate">{it.name}</span></CardTitle>
                  </div>
                  {it.status === 'in_storage'
                    ? <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full bg-emerald-50 text-emerald-700"><Archive className="w-3 h-3" /> In Storage</span>
                    : <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full bg-amber-50 text-amber-700"><ArrowUpRight className="w-3 h-3" /> Out</span>}
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-2 text-sm">
                {it.description && <p className="text-neutral-600">{it.description}</p>}
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-neutral-500">
                  <span>📍 {it.location || '—'}</span>
                  <span>⏱️ Est. {it.estimated_use_minutes || 0} min</span>
                </div>
                {it.checked_out_to && <p className="text-xs text-amber-700">Checked out to: {it.checked_out_to}</p>}
                {it.notes && <p className="text-xs text-neutral-500 pt-1 border-t border-neutral-100">{it.notes}</p>}
                <div className="flex gap-2 pt-2">
                  <Button size="sm" variant={it.status === 'in_storage' ? 'outline' : 'default'} onClick={() => toggleStatus(it)} className="flex-1">
                    {it.status === 'in_storage' ? <><ArrowUpRight className="w-3.5 h-3.5" /> Check Out</> : <><ArrowDownLeft className="w-3.5 h-3.5" /> Return</>}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openEdit(it)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button size="sm" variant="ghost" className="text-red-600 hover:text-red-700" onClick={() => remove(it)}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}

      {selected.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-neutral-900 text-white rounded-full shadow-lg px-4 py-2 flex items-center gap-3 text-sm">
          <span className="font-medium">{selected.length} selected</span>
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 h-8" onClick={allSelected ? clearSelection : selectAll}>{allSelected ? 'Clear' : 'All'}</Button>
          <Button size="sm" className="bg-blue-600 hover:bg-blue-700 h-8" onClick={() => setBulkOpen(true)}>Update Selected</Button>
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 h-8" onClick={clearSelection}>Dismiss</Button>
        </div>
      )}

      <BulkUpdateEquipmentDialog open={bulkOpen} onOpenChange={setBulkOpen} count={selected.length} onApply={applyBulk} />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>{editing ? 'Edit Equipment' : 'Add Equipment'}</DialogTitle></DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5"><Label>Name *</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. CPR Manikin - Adult" /></div>
            <div className="space-y-1.5"><Label>Description</Label><Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this equipment, condition, etc." rows={3} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>Status</Label><ResponsiveSelect value={form.status} onValueChange={(v) => setForm({ ...form, status: v })} options={[{ value: 'in_storage', label: 'In Storage' }, { value: 'out', label: 'Checked Out' }]} placeholder="Status" title="Status" /></div>
              <div className="space-y-1.5"><Label>Estimated Use Time (min)</Label><Input type="number" min={0} value={form.estimated_use_minutes} onChange={(e) => setForm({ ...form, estimated_use_minutes: Number(e.target.value) })} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>Storage Location</Label><Input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} /></div>
              <div className="space-y-1.5"><Label>Checked Out To</Label><Input value={form.checked_out_to} onChange={(e) => setForm({ ...form, checked_out_to: e.target.value })} disabled={form.status === 'in_storage'} placeholder={form.status === 'in_storage' ? 'N/A while in storage' : 'Person / class'} /></div>
            </div>
            <div className="space-y-1.5"><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
            <Button onClick={save} disabled={saving} className="bg-blue-600 hover:bg-blue-700">{saving ? 'Saving…' : 'Save'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}