import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Upload, Loader2 } from 'lucide-react';
import SignedImage from '@/components/ui/SignedImage';
import { base44 } from '@/api/base44Client';

const BLANK = { staff_id: '', class_type_id: '', completion_date: '', certificate_file_url: '', notes: '' };

export default function CompletionFormDialog({ open, onOpenChange, staffList, classTypes, editing, onSaved }) {
  const [form, setForm] = useState(BLANK);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      if (editing) {
        setForm({
          staff_id: editing.staff_id || '',
          class_type_id: editing.class_type_id || '',
          completion_date: editing.completion_date || '',
          certificate_file_url: editing.certificate_file_url || '',
          notes: editing.notes || '',
        });
      } else {
        setForm(BLANK);
      }
    }
  }, [open, editing]);

  const selectedStaff = staffList.find((s) => s.id === form.staff_id);
  const selectedClass = classTypes.find((ct) => ct.id === form.class_type_id);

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
    if (!form.staff_id || !form.completion_date) return;
    setSaving(true);
    try {
      await onSaved({
        ...form,
        staff_name: selectedStaff?.full_name || '',
        class_type_name: selectedClass?.name || '',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit Completion Record' : 'Add Course Completion'}</DialogTitle>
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
            <Label>Course / Class Type</Label>
            <Select value={form.class_type_id} onValueChange={(v) => setForm({ ...form, class_type_id: v })}>
              <SelectTrigger><SelectValue placeholder="Select course (optional)" /></SelectTrigger>
              <SelectContent>
                {classTypes.map((ct) => <SelectItem key={ct.id} value={ct.id}>{ct.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Completion Date *</Label>
            <Input type="date" value={form.completion_date} onChange={(e) => setForm({ ...form, completion_date: e.target.value })} />
          </div>
          <div>
            <Label>Upload Completion Certificate</Label>
            {form.certificate_file_url ? (
              <div className="relative mt-1">
                <SignedImage src={form.certificate_file_url} alt="Completion" className="w-full h-32 rounded-md border border-neutral-200" fittingType="fit" />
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
            <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={saving || !form.staff_id || !form.completion_date} className="bg-blue-600 hover:bg-blue-700">
            {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Record'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}