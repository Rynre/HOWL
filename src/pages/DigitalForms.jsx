import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Plus, FileText, Trash2, PenTool, Search, Eye } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import usePageAccess from '@/hooks/usePageAccess';
import SignedLink from '@/components/ui/SignedLink';
import SignedImage from '@/components/ui/SignedImage';
import FormDialog, { TYPES, BODY_LABEL } from '@/components/forms/FormDialog';

const TYPE_COLOR = { acknowledgment: 'bg-purple-50 text-purple-700', incident_report: 'bg-red-50 text-red-700', training_evaluation: 'bg-blue-50 text-blue-700', performance_review: 'bg-emerald-50 text-emerald-700', equipment_checkout: 'bg-amber-50 text-amber-700', inspection: 'bg-indigo-50 text-indigo-700' };
const STATUS_COLOR = { draft: 'bg-neutral-100 text-neutral-600', submitted: 'bg-blue-100 text-blue-700', acknowledged: 'bg-emerald-100 text-emerald-700', rejected: 'bg-red-100 text-red-700' };

export default function DigitalForms() {
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [view, setView] = useState(null);

  const { can, isAdmin } = usePageAccess();
  const canCreate = can('forms', 'create');
  const canDelete = can('forms', 'delete');

  const load = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const forms = await base44.entities.DigitalForm.list('-form_date', 200);
      setItems(forms || []);
      if (canCreate) {
        try {
          const staffList = await base44.entities.StaffProfile.filter({ active: true });
          setStaff(staffList || []);
        } catch (error) {
          setStaff([]);
          toast({ variant: 'destructive', title: 'Could not load staff list', description: error?.message });
        }
      } else {
        setStaff([]);
      }
    } catch (error) {
      setItems([]);
      setLoadError(error?.message || 'Unable to load Digital Forms.');
      toast({ variant: 'destructive', title: 'Failed to load Digital Forms', description: error?.message });
    } finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = items.filter((i) => (filter === 'all' || i.form_type === filter) && (!query || (i.title || '').toLowerCase().includes(query.toLowerCase()) || (i.assigned_to_name || '').toLowerCase().includes(query.toLowerCase())));

  const remove = async (it) => {
    try {
      await base44.entities.DigitalForm.delete(it.id);
      toast({ title: 'Form deleted' });
      load();
    } catch (error) {
      toast({ variant: 'destructive', title: 'Could not delete form', description: error?.message });
    }
  };

  return (
    <div className="p-6 md:p-8 max-w-6xl mx-auto">
      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900 flex items-center gap-2"><FileText className="w-6 h-6 text-red-600" /> Digital Forms</h1>
          <p className="text-sm text-neutral-500 mt-1">
            {isAdmin
              ? 'Acknowledgments, incident reports, evaluations, reviews, equipment checklists, and inspections — with e-signatures and document uploads.'
              : 'Read-only access to Digital Forms.'}
          </p>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)} className="bg-blue-600 hover:bg-blue-700 shrink-0"><Plus className="w-4 h-4 mr-1" /> New Form</Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        <div className="flex items-center gap-2 bg-white border border-neutral-200 rounded-lg px-3 h-9">
          <Search className="w-4 h-4 text-neutral-400" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search title or staff…" className="outline-none text-sm w-56 bg-transparent" />
        </div>
        <Select value={filter} onValueChange={setFilter}>
          <SelectTrigger className="w-56 h-9 bg-white"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All types</SelectItem>
            {Object.entries(TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {loading ? <div className="text-center py-12 text-neutral-400">Loading forms…</div> : loadError ? (
        <Card><CardContent className="py-12 text-center text-red-600">
          <p>{loadError}</p>
          <Button variant="outline" className="mt-4" onClick={load}>Try again</Button>
        </CardContent></Card>
      ) : filtered.length === 0 ? (
        <Card><CardContent className="py-12 text-center text-neutral-400"><FileText className="w-8 h-8 mx-auto mb-2 text-neutral-300" />No digital forms yet.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((it) => (
            <Card key={it.id}><CardContent className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${TYPE_COLOR[it.form_type]}`}>{TYPES[it.form_type]}</span>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded ${STATUS_COLOR[it.status]}`}>{it.status}</span>
                    {(it.signature_text || it.signature_image_url) && <span className="text-xs font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 inline-flex items-center gap-1"><PenTool className="w-3 h-3" />Signed</span>}
                    {it.form_date && <span className="text-xs text-neutral-400">{format(parseISO(it.form_date), 'MMM d, yyyy')}</span>}
                  </div>
                  <h3 className="font-semibold text-neutral-900">{it.title}</h3>
                  {it.assigned_to_name && <p className="text-xs text-neutral-500">For: {it.assigned_to_name}</p>}
                  {it.body && <p className="text-sm text-neutral-600 mt-1 line-clamp-2">{it.body}</p>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setView(it)}><Eye className="w-3.5 h-3.5" /></Button>
                  {canDelete && <Button variant="ghost" size="icon" className="h-7 w-7 text-red-600" onClick={() => remove(it)}><Trash2 className="w-3.5 h-3.5" /></Button>}
                </div>
              </div>
            </CardContent></Card>
          ))}
        </div>
      )}

      {canCreate && <FormDialog open={createOpen} onOpenChange={setCreateOpen} staff={staff} onSaved={load} />}

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader><DialogTitle>{view?.title}</DialogTitle></DialogHeader>
          {view && (
            <div className="space-y-3 text-sm">
              <div className="flex gap-2 flex-wrap">
                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${TYPE_COLOR[view.form_type]}`}>{TYPES[view.form_type]}</span>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded ${STATUS_COLOR[view.status]}`}>{view.status}</span>
                {view.form_date && <span className="text-xs text-neutral-400">{format(parseISO(view.form_date), 'MMM d, yyyy')}</span>}
              </div>
              {view.assigned_to_name && <p className="text-neutral-600"><span className="font-medium">Assigned to:</span> {view.assigned_to_name}</p>}
              {view.submitted_by_name && <p className="text-neutral-500 text-xs">Submitted by {view.submitted_by_name}</p>}
              {view.acknowledgment_statement && <div><p className="font-medium text-neutral-700">Acknowledgment Statement</p><p className="text-neutral-600 whitespace-pre-wrap">{view.acknowledgment_statement}</p></div>}
              {view.body && <div><p className="font-medium text-neutral-700">{BODY_LABEL[view.form_type] || 'Details'}</p><p className="text-neutral-600 whitespace-pre-wrap">{view.body}</p></div>}
              {view.notes && <div><p className="font-medium text-neutral-700">Notes</p><p className="text-neutral-600 whitespace-pre-wrap">{view.notes}</p></div>}
              {(view.signature_text || view.signature_image_url) && (
                <div className="border-t pt-3">
                  <p className="font-medium text-neutral-700 flex items-center gap-1"><PenTool className="w-3.5 h-3.5" /> Signature</p>
                  {view.signature_image_url && <SignedImage src={view.signature_image_url} alt="signature" fittingType="fit" className="max-h-24 mt-1 border border-neutral-200 rounded bg-white" />}
                  {view.signature_text && <p className="text-neutral-700 font-medium">{view.signature_text}</p>}
                  <p className="text-xs text-neutral-400">Signed by {view.signed_by || '—'}{view.signed_at ? ` on ${format(parseISO(view.signed_at), 'MMM d, yyyy · h:mm a')}` : ''}</p>
                </div>
              )}
              <SignedLink src={view.document_url} className="text-blue-600 hover:underline text-sm">View attached document →</SignedLink>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setView(null)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}