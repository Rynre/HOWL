import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import usePermissions from '@/hooks/usePermissions';
import { Plus, Pencil, Trash2, DollarSign, Clock, Users, GraduationCap, BookOpen, BookX } from 'lucide-react';

export default function ClassCatalog() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('offered'); // 'all' | 'offered' | 'not_offered'
  const { toast } = useToast();
  const { isAdmin } = usePermissions();

  const emptyForm = { name: '', description: '', sku: '', delivery_type: '', base_cost: 0, price: 0, duration_minutes: 60, capacity: 12, color: '#dc2626', currently_offered: false, active: true };
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.ClassType.list();
      setClasses(data || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load catalog' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const filtered = classes.filter(c => {
    if (filter === 'offered') return c.currently_offered !== false;
    if (filter === 'not_offered') return c.currently_offered === false;
    return true;
  });

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name, description: c.description || '', sku: c.sku || '',
      delivery_type: c.delivery_type || '', base_cost: c.base_cost ?? 0,
      price: c.price ?? 0, duration_minutes: c.duration_minutes ?? 60,
      capacity: c.capacity ?? 12, color: c.color || '#dc2626',
      currently_offered: c.currently_offered !== false,
      active: c.active !== false,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name) {
      toast({ variant: 'destructive', title: 'Class name is required' });
      return;
    }
    try {
      const payload = {
        ...form,
        base_cost: Number(form.base_cost),
        price: Number(form.price),
        duration_minutes: Number(form.duration_minutes),
        capacity: Number(form.capacity),
      };
      if (editing) {
        await base44.entities.ClassType.update(editing.id, payload);
        toast({ title: 'Class updated' });
      } else {
        await base44.entities.ClassType.create(payload);
        toast({ title: 'Class type added' });
      }
      setModalOpen(false);
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed', description: e.message });
    }
  };

  const remove = async (c) => {
    if (!confirm(`Remove "${c.name}" from the catalog?`)) return;
    try {
      await base44.entities.ClassType.delete(c.id);
      toast({ title: 'Class removed' });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  const toggleOffered = async (c) => {
    try {
      await base44.entities.ClassType.update(c.id, { currently_offered: !c.currently_offered });
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Update failed' });
    }
  };

  const counts = {
    all: classes.length,
    offered: classes.filter(c => c.currently_offered !== false).length,
    not_offered: classes.filter(c => c.currently_offered === false).length,
  };

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Class Catalog</h1>
          <p className="text-sm text-neutral-500 mt-1">Manage class types and pricing</p>
        </div>
        {isAdmin && (
          <Button onClick={openCreate} className="bg-blue-600 hover:bg-blue-700">
            <Plus className="w-4 h-4 mr-2" /> Add Class Type
          </Button>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {[
          { key: 'offered', label: 'Currently Offered', icon: BookOpen, color: 'text-green-700' },
          { key: 'not_offered', label: 'Not Currently Offered', icon: BookX, color: 'text-neutral-500' },
          { key: 'all', label: 'All Classes', icon: GraduationCap, color: 'text-neutral-700' },
        ].map(({ key, label, icon: Icon, color }) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-base font-medium border transition-colors ${
              filter === key
                ? 'bg-neutral-900 border-neutral-900 text-white'
                : 'bg-white border-neutral-200 text-neutral-600 hover:bg-white hover:text-neutral-600'
            }`}
          >
            <Icon className={`w-4 h-4 ${filter === key ? 'text-red-600' : color}`} />
            {label}
            <span className={`text-xs px-1.5 py-0.5 rounded-full ${filter === key ? 'bg-red-100 text-red-700' : 'bg-neutral-100 text-neutral-500'}`}>
              {counts[key]}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <GraduationCap className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No classes in this category.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Card key={c.id} className={`p-5 border transition-shadow hover:shadow-md ${c.currently_offered === false ? 'opacity-60 border-neutral-200' : 'border-neutral-200'}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center" style={{ backgroundColor: c.color || '#dc2626' }}>
                  <GraduationCap className="w-5 h-5 text-white" />
                </div>
                {isAdmin && (
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => remove(c)} className="text-red-600 hover:text-red-700 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>
                  </div>
                )}
              </div>
              <h3 className="font-semibold text-neutral-900 text-sm leading-snug">{c.name}</h3>
              {c.sku && <p className="text-[11px] text-neutral-400 mt-0.5 font-mono">{c.sku}</p>}
              {c.description && <p className="text-xs text-neutral-500 mt-1 line-clamp-2">{c.description}</p>}

              {/* Pricing row */}
              <div className="mt-3 pt-3 border-t border-neutral-100 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-500">Base Cost (RC)</span>
                  <span className="text-xs font-medium text-neutral-700">${Number(c.base_cost ?? 0).toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-neutral-500 font-medium">Our Price</span>
                  <span className="text-sm font-bold text-green-700">${Number(c.price ?? 0).toFixed(2)}</span>
                </div>
                {Number(c.price ?? 0) > Number(c.base_cost ?? 0) && (
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-neutral-400">Margin</span>
                    <span className="text-[11px] text-blue-600 font-medium">+${(Number(c.price ?? 0) - Number(c.base_cost ?? 0)).toFixed(2)}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between mt-3">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-xs text-neutral-600">{c.duration_minutes}m</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-amber-500" />
                    <span className="text-xs text-neutral-600">{c.capacity}</span>
                  </div>
                </div>
                {isAdmin ? (
                  <button
                    onClick={() => toggleOffered(c)}
                    className={`text-[11px] px-2 py-0.5 rounded-full border font-medium transition-colors ${
                      c.currently_offered !== false
                        ? 'bg-green-50 text-green-700 border-green-200 hover:bg-green-100'
                        : 'bg-neutral-100 text-neutral-500 border-neutral-200 hover:bg-neutral-200'
                    }`}
                  >
                    {c.currently_offered !== false ? '● Offered' : '○ Not Offered'}
                  </button>
                ) : (
                  <span className={`text-[11px] px-2 py-0.5 rounded-full border font-medium ${
                    c.currently_offered !== false ? 'bg-green-50 text-green-700 border-green-200' : 'bg-neutral-100 text-neutral-500 border-neutral-200'
                  }`}>
                    {c.currently_offered !== false ? '● Offered' : '○ Not Offered'}
                  </span>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Class Type' : 'Add Class Type'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[70vh] overflow-y-auto pr-1">
            <div>
              <Label>Class Name *</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Adult First Aid/CPR/AED" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>SKU / Course Number</Label>
                <Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="AP-HSSSFA404-r.25" className="font-mono text-xs" />
              </div>
              <div>
                <Label>Delivery Type</Label>
                <Input value={form.delivery_type} onChange={(e) => setForm({ ...form, delivery_type: e.target.value })} placeholder="Classroom / Blended" />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief description of the class" rows={2} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Base Cost — Red Cross Price ($)</Label>
                <Input type="number" step="0.01" value={form.base_cost} onChange={(e) => setForm({ ...form, base_cost: e.target.value })} />
              </div>
              <div>
                <Label>Our Total Price ($)</Label>
                <Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Duration (min)</Label>
                <Input type="number" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
              </div>
              <div>
                <Label>Capacity</Label>
                <Input type="number" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Calendar Color</Label>
              <div className="flex items-center gap-2 mt-1">
                <input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} className="w-12 h-9 rounded border border-neutral-200 cursor-pointer" />
                <span className="text-sm text-neutral-600">{form.color}</span>
              </div>
            </div>
            <div className="flex gap-6">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.currently_offered} onChange={(e) => setForm({ ...form, currently_offered: e.target.checked })} className="rounded" />
                <span className="text-sm">Currently Offered</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="rounded" />
                <span className="text-sm">Active</span>
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">{editing ? 'Save Changes' : 'Add Class'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}