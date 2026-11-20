import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Image as ImageIcon, Upload, Loader2, CheckCircle2 } from 'lucide-react';
import SignedImage from '@/components/ui/SignedImage';
import { base44 } from '@/api/base44Client';

const BLANK = {
  staff_id: '',
  certification_name: '',
  certification_number: '',
  issue_date: '',
  expiration_date: '',
  qualified_classes: [],
  certificate_file_url: '',
  notes: '',
};

export default function CertFormDialog({ open, onOpenChange, staffList, classTypes, editing, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          staff_id: editing.staff_id || '',
          certification_name: editing.certification_name || '',
          certification_number: editing.certification_number || '',
          issue_date: editing.issue_date || '',
          expiration_date: editing.expiration_date || '',
          qualified_classes: editing.qualified_classes || [],
          certificate_file_url: editing.certificate_file_url || '',
          notes: editing.notes || '',
        });
      } else {
        setForm(BLANK);
      }
    }
  }, [open, editing]);

  const selectedStaff = staffList.find((s) => s.id === form.staff_id);

  const toggleClass = (name) => {
    setForm((f) => ({
      ...f,
      qualified_classes: f.qualified_classes.includes(name)
        ? f.qualified_classes.filter((c) => c !== name)
        : [...f.qualified_classes, name],
    }));
  };

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setForm((f) => ({ ...f, certificate_file_url: file_uri }));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    if (!form.staff_id || !form.certification_name) return;
    setSaving(true);
    try {
      await onSaved({ ...form, staff_name: selectedStaff?.full_name || '' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit Certification' : 'Add Certification'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <Label>Staff Member *</Label>
            <Select value={form.staff_id} onValueChange={(v) => setForm({ ...form, staff_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select staff" /></SelectTrigger>
              <SelectContent>
                {staffList.map((s) => <SelectItem key={s.id} value={s.id}>{s.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Certification Name *</Label>
            <Input value={form.certification_name} onChange={(e) => setForm({ ...form, certification_name: e.target.value })} placeholder="BLS for Healthcare Providers" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Certification Number</Label>
              <Input value={form.certification_number} onChange={(e) => setForm({ ...form, certification_number: e.target.value })} placeholder="RC-12345678" />
            </div>
            <div>
              <Label>Issue Date</Label>
              <Input type="date" value={form.issue_date} onChange={(e) => setForm({ ...form, issue_date: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Expiration Date</Label>
            <Input type="date" value={form.expiration_date} onChange={(e) => setForm({ ...form, expiration_date: e.target.value })} />
          </div>
          <div>
            <Label>Classes Qualified to Teach</Label>
            <div className="border border-input rounded-md max-h-40 overflow-y-auto p-2 space-y-1.5">
              {classTypes.length === 0 && <p className="text-xs text-neutral-400 p-1">No class types available.</p>}
              {classTypes.map((ct) => (
                <label key={ct.id} className="flex items-center gap-2 text-sm cursor-pointer hover:bg-neutral-50 px-1 py-0.5 rounded">
                  <input
                    type="checkbox"
                    checked={form.qualified_classes.includes(ct.name)}
                    onChange={() => toggleClass(ct.name)}
                    className="rounded"
                  />
                  <span className="truncate">{ct.name}</span>
                </label>
              ))}
            </div>
            <p className="text-xs text-neutral-400 mt-1">{form.qualified_classes.length} selected</p>
          </div>
          <div>
            <Label>Upload Certificate / Card</Label>
            {form.certificate_file_url ? (
              <div className="relative mt-1">
                <SignedImage src={form.certificate_file_url} alt="Certificate" className="w-full h-32 rounded-md border border-neutral-200" fittingType="fit" />
                <Button type="button" variant="ghost" size="sm" className="absolute top-1 right-1 bg-white/80" onClick={() => setForm((f) => ({ ...f, certificate_file_url: '' }))}>
                  Remove
                </Button>
              </div>
            ) : (
              <label className="flex flex-col items-center justify-center gap-1 border border-dashed border-neutral-300 rounded-md h-24 cursor-pointer hover:bg-neutral-50">
                {uploading ? <Loader2 className="w-5 h-5 animate-spin text-neutral-400" /> : <Upload className="w-5 h-5 text-neutral-400" />}
                <span className="text-xs text-neutral-500">{uploading ? 'Uploading...' : 'Click to upload'}</span>
                <input type="file" className="hidden" onChange={handleUpload} accept="image/*,application/pdf" />
              </label>
            )}
          </div>
          <div>
            <Label>Notes</Label>
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} placeholder="Renewal details, authority, restrictions..." />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !form.staff_id || !form.certification_name} className="bg-blue-600 hover:bg-blue-700">
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Certification'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}