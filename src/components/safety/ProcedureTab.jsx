import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { safeUrl } from '@/lib/safeUrl';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Pencil, Trash2, ShieldAlert, Phone } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

const CAT_LABEL = { fire: 'Fire', medical: 'Medical', evacuation: 'Evacuation', lockdown: 'Lockdown', earthquake: 'Earthquake', other: 'Other' };
const CAT_COLOR = { fire: 'bg-red-50 text-red-700', medical: 'bg-blue-50 text-blue-700', evacuation: 'bg-amber-50 text-amber-700', lockdown: 'bg-purple-50 text-purple-700', earthquake: 'bg-orange-50 text-orange-700', other: 'bg-neutral-100 text-neutral-700' };
const empty = { title: '', category: 'fire', description: '', steps: '', contact_name: '', contact_phone: '', file_url: '' };

export default function ProcedureTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);

  const load = async () => { setLoading(true); try { const d = await base44.entities.EmergencyProcedure.list('-updated_date', 200); setItems(d || []); } catch { setItems([]); } finally { setLoading(false); } };
  useEffect(() => { load(); }, []);

  const canEdit = user?.role === 'admin' || user?.role === 'owner';

  const openNew = () => { setForm(empty); setEditing(null); setOpen(true); };
  const openEdit = (it) => { setForm({ ...empty, ...it }); setEditing(it); setOpen(true); };

  const save = async () => {
    if (!form.title) { toast({ title: 'Title is required', variant: 'destructive' }); return; }
    try {
      if (editing) await base44.entities.EmergencyProcedure.update(editing.id, form);
      else await base44.entities.EmergencyProcedure.create(form);
      setOpen(false); toast({ title: editing ? 'Procedure updated' : 'Procedure created' }); load();
    } catch (e) { toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' }); }
  };
  const remove = async (it) => { await base44.entities.EmergencyProcedure.delete(it.id); toast({ title: 'Procedure deleted' }); load(); };

  return (
    <div>
      <div className="flex justify-end mb-4">{canEdit && <Button onClick={openNew} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1" /> New Procedure</Button>}</div>
      {loading ? <div className="text-center py-12 text-neutral-400">Loading…</div> : items.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-neutral-400"><ShieldAlert className="w-8 h-8 mx-auto mb-2 text-neutral-300" /> No emergency procedures documented.</CardContent></Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((it) => (
            <Card key={it.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${CAT_COLOR[it.category]}`}>{CAT_LABEL[it.category]}</span>
                  </div>
                  <h3 className="font-semibold text-neutral-900">{it.title}</h3>
                  {it.description && <p className="text-sm text-neutral-600 mt-1">{it.description}</p>}
                  {it.steps && <pre className="text-sm text-neutral-700 mt-2 whitespace-pre-wrap font-sans bg-neutral-50 rounded p-2 border border-neutral-100">{it.steps}</pre>}
                  {(it.contact_name || it.contact_phone) && (
                    <p className="text-xs text-neutral-500 mt-2 flex items-center gap-1"><Phone className="w-3 h-3" /> {it.contact_name}{it.contact_name && it.contact_phone ? ' · ' : ''}{it.contact_phone}</p>
                  )}
                  {safeUrl(it.file_url) && <a href={safeUrl(it.file_url)} target="_blank" rel="noreferrer" className="text-xs text-blue-600 hover:underline mt-2 inline-block">View document →</a>}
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
          <DialogHeader><DialogTitle>{editing ? 'Edit Procedure' : 'New Emergency Procedure'}</DialogTitle></DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2"><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(CAT_LABEL).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Contact Phone</Label><Input value={form.contact_phone} onChange={(e) => setForm({ ...form, contact_phone: e.target.value })} /></div>
            <div className="col-span-2"><Label>Contact Name</Label><Input value={form.contact_name} onChange={(e) => setForm({ ...form, contact_name: e.target.value })} /></div>
            <div className="col-span-2"><Label>Description</Label><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="col-span-2"><Label>Steps</Label><Textarea rows={5} value={form.steps} onChange={(e) => setForm({ ...form, steps: e.target.value })} placeholder="One step per line" /></div>
            <div className="col-span-2"><Label>Document URL</Label><Input value={form.file_url} onChange={(e) => setForm({ ...form, file_url: e.target.value })} placeholder="https://…" /></div>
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