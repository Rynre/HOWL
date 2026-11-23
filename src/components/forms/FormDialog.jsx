import React, { useState, useEffect } from 'react';
import { base44 } from '@/lib/data';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import { Loader2 } from 'lucide-react';
import SignaturePad from './SignaturePad';
import { useAuth } from '@/lib/AuthContext';
import { format } from 'date-fns';
import { displayName } from '@/lib/displayName';
import SignedLink from '@/components/ui/SignedLink';

export const TYPES = {
  acknowledgment: 'Employee Acknowledgment',
  incident_report: 'Incident Report',
  training_evaluation: 'Training Evaluation',
  performance_review: 'Performance Review',
  equipment_checkout: 'Equipment Checkout Checklist',
  inspection: 'Inspection Form',
};

export const BODY_LABEL = {
  acknowledgment: 'Acknowledgment Details',
  incident_report: 'Incident Description',
  training_evaluation: 'Evaluation Feedback',
  performance_review: 'Review Notes',
  equipment_checkout: 'Equipment Items',
  inspection: 'Inspection Findings',
};

const empty = (type = 'acknowledgment') => ({
  form_type: type, title: '', assigned_to_id: '', assigned_to_name: '', submitted_by_name: '',
  form_date: format(new Date(), 'yyyy-MM-dd'), status: 'draft',
  body: '', acknowledgment_statement: '', signature_text: '', document_url: '', notes: '',
});

export default function FormDialog({ open, onOpenChange, staff, onSaved }) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [form, setForm] = useState(empty());
  const [sig, setSig] = useState(null);
  const [docFile, setDocFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadingEquip, setLoadingEquip] = useState(false);

  useEffect(() => {
    if (open) { setForm(empty()); setSig(null); setDocFile(null); }
  }, [open]);

  const setStaff = (id) => {
    const s = staff.find((x) => x.id === id);
    setForm((f) => ({ ...f, assigned_to_id: id, assigned_to_name: s ? displayName(s) : '' }));
  };

  const prefillEquipment = async () => {
    if (!form.assigned_to_name) { toast({ title: 'Select staff first', variant: 'destructive' }); return; }
    setLoadingEquip(true);
    try {
      const items = await base44.entities.Equipment.filter({ checked_out_to: form.assigned_to_name });
      const list = (items || []).map((i) => `- ${i.name}${i.location ? ' (' + i.location + ')' : ''}`).join('\n');
      setForm((f) => ({ ...f, body: list || 'No equipment currently checked out to this staff.' }));
    } catch { toast({ title: 'Could not load equipment', variant: 'destructive' }); }
    finally { setLoadingEquip(false); }
  };

  const save = async () => {
    if (!form.title || !form.form_date) { toast({ title: 'Title and date are required', variant: 'destructive' }); return; }
    setSaving(true);
    try {
      let signature_image_url = '';
      if (sig) {
        const blob = await (await fetch(sig)).blob();
        const file = new File([blob], 'signature.png', { type: 'image/png' });
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
        signature_image_url = file_uri;
      }
      let document_url = form.document_url;
      if (docFile) {
        const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file: docFile });
        document_url = file_uri;
      }
      const signed = !!(form.signature_text || sig);
      const payload = {
        ...form,
        document_url,
        signature_image_url,
        signed_at: signed ? new Date().toISOString() : '',
        signed_by: signed ? (user?.email || '') : '',
        submitted_by_name: form.submitted_by_name || user?.email || '',
        submitted_by_id: user?.id || '',
      };
      await base44.entities.DigitalForm.create(payload);
      toast({ title: 'Form saved' });
      onSaved?.();
      onOpenChange(false);
    } catch (e) { toast({ title: 'Save failed', description: String(e?.message || e), variant: 'destructive' }); }
    finally { setSaving(false); }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader><DialogTitle>New Digital Form</DialogTitle></DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="col-span-2"><Label>Form Type</Label>
            <Select value={form.form_type} onValueChange={(v) => setForm((f) => ({ ...f, form_type: v, title: TYPES[v] }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{Object.entries(TYPES).map(([k, v]) => <SelectItem key={k} value={k}>{v}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div className="col-span-2"><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={TYPES[form.form_type]} /></div>
          <div><Label>Assigned To (Staff)</Label>
            <Select value={form.assigned_to_id} onValueChange={setStaff}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>{staff.map((s) => <SelectItem key={s.id} value={s.id}>{displayName(s)}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          <div><Label>Form Date</Label><Input type="date" value={form.form_date} onChange={(e) => setForm({ ...form, form_date: e.target.value })} /></div>
          <div><Label>Status</Label>
            <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>{['draft', 'submitted', 'acknowledged', 'rejected'].map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
            </Select>
          </div>
          {form.form_type === 'acknowledgment' && (
            <div className="col-span-2"><Label>Acknowledgment Statement</Label><Textarea rows={3} value={form.acknowledgment_statement} onChange={(e) => setForm({ ...form, acknowledgment_statement: e.target.value })} placeholder="The policy or statement the employee acknowledges…" /></div>
          )}
          <div className="col-span-2">
            <div className="flex items-center justify-between">
              <Label>{BODY_LABEL[form.form_type]}</Label>
              {form.form_type === 'equipment_checkout' && <Button type="button" variant="ghost" size="sm" onClick={prefillEquipment} disabled={loadingEquip}>{loadingEquip && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}Prefill from checked-out equipment</Button>}
            </div>
            <Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
          </div>
          <div className="col-span-2"><Label>Notes</Label><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>

          <div className="col-span-2 border-t pt-3">
            <Label className="text-sm font-semibold">Electronic Signature</Label>
            <p className="text-xs text-neutral-500 mb-2">Type your full name and/or draw your signature. Signing stamps this form with your email and the current timestamp.</p>
            <Input value={form.signature_text} onChange={(e) => setForm({ ...form, signature_text: e.target.value })} placeholder="Type full name" className="mb-2" />
            <SignaturePad onChange={setSig} />
          </div>

          <div className="col-span-2 border-t pt-3">
            <Label className="text-sm font-semibold">Document Upload</Label>
            {form.document_url && !docFile && <p className="text-xs text-blue-600 mb-1"><SignedLink src={form.document_url}>Current document →</SignedLink></p>}
            <input type="file" onChange={(e) => setDocFile(e.target.files?.[0] || null)} className="text-sm file:mr-2 file:rounded file:border-0 file:bg-neutral-100 file:px-3 file:py-1" />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button className="bg-blue-600 hover:bg-blue-700" onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />}Save Form</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}