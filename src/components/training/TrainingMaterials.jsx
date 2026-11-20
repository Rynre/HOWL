import React, { useEffect, useState } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Pencil, Trash2, Download, ExternalLink, FileText, Video, ClipboardList, ClipboardCheck, Upload, X, GripVertical } from 'lucide-react';
import { safeUrl } from '@/lib/safeUrl';
import SignedLink from '@/components/ui/SignedLink';
import { DragDropContext, Droppable, Draggable } from '@hello-pangea/dnd';

const CATEGORIES = [
  { key: 'skill_checklist_initial', label: 'Initial Skill Checklists', icon: ClipboardList },
  { key: 'video', label: 'Training Videos', icon: Video },
  { key: 'exam', label: 'Exams', icon: ClipboardList },
  { key: 'answer_key', label: 'Exam Answer Keys', icon: FileText },
  { key: 'skill_checklist_final', label: 'Final Skill Assessments', icon: ClipboardCheck },
  { key: 'document', label: 'Documents', icon: FileText },
];

export default function TrainingMaterials({ isAdmin }) {
  const { toast } = useToast();
  const [classTypes, setClassTypes] = useState(null);
  const [selected, setSelected] = useState('');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', category: 'video', file_url: '', external_url: '' });
  const [uploading, setUploading] = useState(false);
  const [reorderMode, setReorderMode] = useState(false);

  useEffect(() => {
    (async () => {
      const ct = await base44.entities.ClassType.list();
      setClassTypes(ct || []);
      if (ct && ct.length) setSelected(ct[0].id);
      setLoading(false);
    })();
  }, []);

  useEffect(() => { if (selected) loadItems(); }, [selected]);

  const loadItems = async () => { setItems((await base44.entities.TrainingItem.filter({ class_type_id: selected })) || []); };

  const openAdd = () => { setEditing(null); setForm({ title: '', description: '', category: 'video', file_url: '', external_url: '' }); setShowForm(true); };
  const openEdit = (it) => { setEditing(it); setForm({ title: it.title, description: it.description || '', category: it.category, file_url: it.file_url || '', external_url: it.external_url || '' }); setShowForm(true); };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: f });
      setForm((s) => ({ ...s, file_url: file_uri }));
      toast({ title: 'File uploaded' });
    } catch {
      toast({ title: 'Upload failed', variant: 'destructive' });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!form.title || !form.category) return toast({ title: 'Title and category required' });
    const cls = (classTypes || []).find((c) => c.id === selected);
    const payload = { ...form, class_type_id: selected, class_type_name: cls?.name || '' };
    if (editing) await base44.entities.TrainingItem.update(editing.id, payload);
    else await base44.entities.TrainingItem.create(payload);
    setShowForm(false);
    loadItems();
    toast({ title: 'Saved' });
  };

  const remove = async (it) => { await base44.entities.TrainingItem.delete(it.id); loadItems(); };

  const onDragEnd = async (res) => {
    if (!res.destination) return;
    const cat = res.source.droppableId;
    const list = byCat(cat);
    const [moved] = list.splice(res.source.index, 1);
    list.splice(res.destination.index, 0, moved);
    list.forEach((it, idx) => { it.sort_order = idx; });
    const others = items.filter((i) => i.category !== cat);
    setItems([...others, ...list]);
    try { await base44.entities.TrainingItem.bulkUpdate(list.map((it, idx) => ({ id: it.id, sort_order: idx }))); } catch {}
  };

  if (loading) return <div className="w-6 h-6 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin" />;
  if (!classTypes || classTypes.length === 0) return <p className="text-sm text-neutral-500">No class types yet — add classes in the Class Catalog first.</p>;

  const byCat = (cat) => items.filter((i) => i.category === cat).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));

  return (
    <div className="space-y-5">
      <div className="flex items-end gap-3">
        <div className="w-72 bg-neutral-100 rounded-lg p-3">
          <Label className="text-lg text-blue-600 mb-1 block font-semibold">Class</Label>
          <Select value={selected} onValueChange={setSelected}>
            <SelectTrigger className="text-base text-blue-600 bg-neutral-100 border-neutral-300"><SelectValue placeholder="Select a class" /></SelectTrigger>
            <SelectContent>
              {classTypes.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <Button onClick={openAdd} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4" /> Add Material</Button>
            <Button variant={reorderMode ? 'default' : 'outline'} onClick={() => setReorderMode((v) => !v)}>
              {reorderMode ? 'Done' : 'Reorganize'}
            </Button>
          </div>
        )}
      </div>

      {showForm && (
        <Card className="border-red-100">
          <CardContent className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-medium text-sm text-neutral-800">{editing ? 'Edit Material' : 'New Material'}</p>
              <button onClick={() => setShowForm(false)} className="text-neutral-400 hover:text-neutral-700"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Title</Label>
                <Input value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />
              </div>
              <div>
                <Label className="text-xs">Category</Label>
                <Select value={form.category} onValueChange={(v) => setForm((s) => ({ ...s, category: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => <SelectItem key={c.key} value={c.key}>{c.label}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-xs">Description</Label>
              <Textarea rows={2} value={form.description} onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))} />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Upload File</Label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-3 h-9 rounded-md border border-neutral-200 text-sm cursor-pointer hover:bg-neutral-50">
                    <Upload className="w-4 h-4" /> {uploading ? 'Uploading…' : 'Choose file'}
                    <input type="file" className="hidden" onChange={onFile} disabled={uploading} />
                  </label>
                  {form.file_url && <span className="text-xs text-green-600 truncate max-w-[140px]">Attached</span>}
                </div>
              </div>
              <div>
                <Label className="text-xs">Or external link (YouTube, etc.)</Label>
                <Input value={form.external_url} placeholder="https://…" onChange={(e) => setForm((s) => ({ ...s, external_url: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
              <Button className="bg-blue-600 hover:bg-blue-700" onClick={save}>Save</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <DragDropContext onDragEnd={onDragEnd}>
      <div className="space-y-5">
        {CATEGORIES.map((cat) => {
          const list = byCat(cat.key);
          const Icon = cat.icon;
          return (
            <Card key={cat.key}>
              <CardContent className="p-5">
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center"><Icon className="w-4 h-4 text-blue-600" /></div>
                  <h3 className="font-semibold text-sm text-neutral-900">{cat.label}</h3>
                  <span className="text-xs text-neutral-400 ml-1">({list.length})</span>
                </div>
                {isAdmin && reorderMode ? (
                  <Droppable droppableId={cat.key}>
                    {(provided) => (
                      <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                        {list.map((it, index) => (
                          <Draggable key={it.id} draggableId={it.id} index={index}>
                            {(p) => (
                              <div ref={p.innerRef} {...p.draggableProps} {...p.dragHandleProps} className="flex items-center gap-2 border border-neutral-200 rounded-lg p-2 bg-white">
                                <GripVertical className="w-4 h-4 text-neutral-400" />
                                <span className="text-sm text-neutral-800 truncate">{it.title}</span>
                              </div>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                        {list.length === 0 && <p className="text-xs text-neutral-400 pl-1">No items yet.</p>}
                      </div>
                    )}
                  </Droppable>
                ) : list.length === 0 ? (
                  <p className="text-xs text-neutral-400 pl-1">No items yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {list.map((it) => (
                      <div key={it.id} className="border border-neutral-200 rounded-lg p-3 flex flex-col gap-1.5">
                        <p className="text-sm font-medium text-neutral-900">{it.title}</p>
                        {it.description && <p className="text-xs text-neutral-500">{it.description}</p>}
                        <div className="flex flex-wrap gap-2 mt-1">
                          <SignedLink src={it.file_url} className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline" fallback={null}><Download className="w-3.5 h-3.5" /> File</SignedLink>
                          {safeUrl(it.external_url) && <a href={safeUrl(it.external_url)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-blue-600 hover:underline"><ExternalLink className="w-3.5 h-3.5" /> Link</a>}
                          {isAdmin && (
                            <>
                              <button onClick={() => openEdit(it)} className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-neutral-800"><Pencil className="w-3.5 h-3.5" /> Edit</button>
                              <button onClick={() => remove(it)} className="inline-flex items-center gap-1 text-xs text-neutral-400 hover:text-red-600"><Trash2 className="w-3.5 h-3.5" /> Delete</button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
      </DragDropContext>
    </div>
  );
}