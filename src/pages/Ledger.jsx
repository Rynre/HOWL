import React, { useState, useEffect, useMemo } from 'react';
import { base44 } from '@/lib/data';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import ResponsiveSelect from '@/components/ui/responsive-select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, Trash2, TrendingUp, TrendingDown, DollarSign, Pencil } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { useAuth } from '@/lib/AuthContext';
import { readRolePreview } from '@/lib/rolePreview';
import usePageAccess from '@/hooks/usePageAccess';

const numericAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

export default function Ledger() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [filter, setFilter] = useState('all');
  const { toast } = useToast();
  const { user } = useAuth();
  const previewRole = readRolePreview(user);
  const effectiveRole = previewRole || user?.role;
  const isAdmin = effectiveRole === 'owner' || effectiveRole === 'admin';
  const { can } = usePageAccess();
  const canCreate = can('ledger', 'create');
  const canEdit = can('ledger', 'edit');
  const canDelete = can('ledger', 'delete');
  const userName = user?.full_name || user?.email || 'Me';
  const [staffFilter, setStaffFilter] = useState('all');
  const [form, setForm] = useState({ type: 'income', amount: '', description: '', category: 'Class Revenue', date: format(new Date(), 'yyyy-MM-dd') });

  const load = async () => {
    setLoading(true);
    try {
      const data = await base44.entities.LedgerEntry.list('-date', 200);
      setEntries(data || []);
    } catch (e) {
      toast({ variant: 'destructive', title: 'Failed to load ledger' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const scoped = useMemo(() => {
    if (isAdmin && staffFilter !== 'all') {
      return entries.filter((e) => (e.entered_by_name || e.created_by_name) === staffFilter);
    }
    return entries;
  }, [entries, staffFilter, isAdmin]);

  const totals = useMemo(() => {
    const income = scoped.filter((e) => e.type === 'income').reduce((s, e) => s + numericAmount(e.amount), 0);
    const expenses = scoped.filter((e) => e.type === 'expense').reduce((s, e) => s + numericAmount(e.amount), 0);
    return { income, expenses, net: income - expenses };
  }, [scoped]);

  const staffNames = useMemo(() => {
    const names = new Set();
    entries.forEach((e) => { const n = e.entered_by_name || e.created_by_name; if (n) names.add(n); });
    return Array.from(names).sort();
  }, [entries]);

  const filtered = useMemo(() => {
    let result = scoped;
    if (filter !== 'all') result = result.filter((e) => e.type === filter);
    return result;
  }, [scoped, filter]);

  const openCreate = (type) => {
    setEditing(null);
    setForm({ type, amount: '', description: '', category: type === 'income' ? 'Class Revenue' : 'Operating Cost', date: format(new Date(), 'yyyy-MM-dd') });
    setModalOpen(true);
  };

  const openEdit = (e) => {
    setEditing(e);
    setForm({ type: e.type, amount: String(e.amount), description: e.description, category: e.category, date: format(parseISO(e.date), 'yyyy-MM-dd'), entered_by_name: e.entered_by_name || userName });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.description || !form.amount || !form.date) {
      toast({ variant: 'destructive', title: 'Fill in all fields' });
      return;
    }
    try {
      const payload = {
        ...form,
        amount: Number(form.amount),
        entered_by_name: editing?.entered_by_name || userName,
        user_id: editing?.user_id || user?.id || '',
      };
      if (editing) {
        await base44.entities.LedgerEntry.update(editing.id, payload);
        toast({ title: 'Entry updated' });
      } else {
        await base44.entities.LedgerEntry.create(payload);
        toast({ title: 'Entry added' });
      }
      setModalOpen(false);
      load();
    } catch (e) {
      toast({ variant: 'destructive', title: 'Save failed' });
    }
  };

  const remove = async (e) => {
    if (!confirm('Delete this entry?')) return;
    try {
      await base44.entities.LedgerEntry.delete(e.id);
      toast({ title: 'Entry deleted' });
      load();
    } catch (err) {
      toast({ variant: 'destructive', title: 'Delete failed' });
    }
  };

  return (
    <div className="p-8 max-w-6xl">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Money Ledger</h1>
          <p className="text-sm text-neutral-500 mt-1">{isAdmin ? 'Track income and expenses across all staff' : 'Your own ledger records'}</p>
        </div>
        {canCreate && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => openCreate('expense')} className="border-red-200 text-red-600 hover:bg-red-50">
              <TrendingDown className="w-4 h-4 mr-2" /> Add Cost
            </Button>
            <Button onClick={() => openCreate('income')} className="bg-green-600 hover:bg-green-700">
              <TrendingUp className="w-4 h-4 mr-2" /> Add Payment
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-green-50 flex items-center justify-center"><TrendingUp className="w-4 h-4 text-green-600" /></div>
            <span className="text-xs text-neutral-500">Total Income</span>
          </div>
          <p className="text-2xl font-semibold text-green-600">${totals.income.toLocaleString()}</p>
        </Card>
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center"><TrendingDown className="w-4 h-4 text-red-600" /></div>
            <span className="text-xs text-neutral-500">Total Expenses</span>
          </div>
          <p className="text-2xl font-semibold text-red-600">${totals.expenses.toLocaleString()}</p>
        </Card>
        <Card className="p-5 border border-neutral-200">
          <div className="flex items-center gap-2 mb-2">
            <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center"><DollarSign className="w-4 h-4 text-blue-600" /></div>
            <span className="text-xs text-neutral-500">Net Balance</span>
          </div>
          <p className={`text-2xl font-semibold ${totals.net >= 0 ? 'text-neutral-900' : 'text-red-600'}`}>${totals.net.toLocaleString()}</p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4">
        {['all', 'income', 'expense'].map((f) => (
          <Button
            key={f}
            variant="ghost"
            size="sm"
            onClick={() => setFilter(f)}
            className={
              filter === f
                ? 'bg-neutral-900 text-white hover:bg-neutral-900'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-white hover:text-neutral-700'
            }
          >
            {f === 'all' ? 'All' : f === 'income' ? 'Income' : 'Expenses'}
          </Button>
        ))}
        {isAdmin && staffNames.length > 0 && (
          <ResponsiveSelect
            value={staffFilter}
            onValueChange={setStaffFilter}
            options={[{ value: 'all', label: 'All staff' }, ...staffNames.map((n) => ({ value: n, label: n }))]}
            placeholder="All staff"
            title="Filter by Staff"
            triggerClassName="w-48 bg-white border-neutral-200 text-neutral-700"
          />
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-20">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-12 border border-neutral-200 text-center">
          <DollarSign className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
          <p className="text-neutral-500">No ledger entries found</p>
        </Card>
      ) : (
        <Card className="border border-neutral-200 overflow-hidden">
          {filtered.map((e, i) => (
            <div key={e.id} className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 ${i !== filtered.length - 1 ? 'border-b border-neutral-100' : ''} hover:bg-neutral-50 transition-colors`}>
              <div className="flex items-center gap-3">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${e.type === 'income' ? 'bg-green-50' : 'bg-red-50'}`}>
                  {e.type === 'income' ? <TrendingUp className="w-4 h-4 text-green-600" /> : <TrendingDown className="w-4 h-4 text-red-600" />}
                </div>
                <div>
                  <p className="text-sm font-medium text-neutral-900">{e.description}</p>
                  <p className="text-xs text-neutral-500">{e.category} · {format(parseISO(e.date), 'MMM d, yyyy')}{isAdmin && (e.entered_by_name || e.created_by_name) ? ` · ${e.entered_by_name || e.created_by_name}` : ''}</p>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
                <span className={`text-sm font-semibold ${e.type === 'income' ? 'text-green-600' : 'text-red-600'}`}>
                  {e.type === 'income' ? '+' : '-'}${numericAmount(e.amount).toLocaleString()}
                </span>
                {canEdit && <Button variant="ghost" size="sm" onClick={() => openEdit(e)}><Pencil className="w-3.5 h-3.5" /></Button>}
                {canDelete && <Button variant="ghost" size="sm" onClick={() => remove(e)} className="text-red-600 hover:bg-red-50"><Trash2 className="w-3.5 h-3.5" /></Button>}
              </div>
            </div>
          ))}
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Entry' : `Add ${form.type === 'income' ? 'Income' : 'Expense'}`}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Type</Label>
              <ResponsiveSelect
                value={form.type}
                onValueChange={(v) => setForm({ ...form, type: v, category: v === 'income' ? 'Class Revenue' : 'Operating Cost' })}
                options={[{ value: 'income', label: 'Income (Payment)' }, { value: 'expense', label: 'Expense (Cost)' }]}
                placeholder="Select type"
                title="Entry Type"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label>Amount ($)</Label>
                <Input type="number" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              </div>
              <div>
                <Label>Date</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div>
              <Label>Category</Label>
              <Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="e.g. Class Revenue, Equipment, Rent" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="What is this for?" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} className="bg-blue-600 hover:bg-blue-700">Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}