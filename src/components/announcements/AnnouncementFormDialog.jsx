import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';

export default function AnnouncementFormDialog({ open, editing, onClose, onSave }) {
  const [form, setForm] = useState({ title: '', body: '', category: 'company', priority: 'normal', requires_acknowledgment: false, target_audience: 'all', target_value: '', pinned: false });

  useEffect(() => {
    if (editing) setForm({ title: editing.title || '', body: editing.body || '', category: editing.category || 'company', priority: editing.priority || 'normal', requires_acknowledgment: editing.requires_acknowledgment || false, target_audience: editing.target_audience || 'all', target_value: editing.target_value || '', pinned: editing.pinned || false });
    else setForm({ title: '', body: '', category: 'company', priority: 'normal', requires_acknowledgment: false, target_audience: 'all', target_value: '', pinned: false });
  }, [editing, open]);

  const submit = () => {
    if (!form.title || !form.body) return;
    onSave(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>{editing ? 'Edit Announcement' : 'New Announcement'}</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Title</Label><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Announcement title" /></div>
          <div><Label>Message</Label><Textarea rows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} placeholder="Write your announcement..." /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Category</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="company">Company</SelectItem>
                  <SelectItem value="department">Department</SelectItem>
                  <SelectItem value="training">Training</SelectItem>
                  <SelectItem value="safety">Safety</SelectItem>
                  <SelectItem value="policy">Policy</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div><Label>Priority</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="important">Important</SelectItem>
                  <SelectItem value="urgent">Urgent</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Target Audience</Label>
              <Select value={form.target_audience} onValueChange={(v) => setForm({ ...form, target_audience: v, target_value: '' })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Everyone</SelectItem>
                  <SelectItem value="department">Department</SelectItem>
                  <SelectItem value="role">Role</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {form.target_audience !== 'all' && (
              <div><Label>{form.target_audience === 'department' ? 'Department' : 'Role'}</Label>
                <Input value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} placeholder={form.target_audience === 'department' ? 'e.g. Training' : 'e.g. instructor'} />
              </div>
            )}
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="ack">Require acknowledgment</Label>
            <Switch id="ack" checked={form.requires_acknowledgment} onCheckedChange={(v) => setForm({ ...form, requires_acknowledgment: v })} />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="pin">Pin to top</Label>
            <Switch id="pin" checked={form.pinned} onCheckedChange={(v) => setForm({ ...form, pinned: v })} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>{editing ? 'Save' : 'Post'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}