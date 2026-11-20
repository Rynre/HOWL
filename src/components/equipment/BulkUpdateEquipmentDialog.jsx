import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

// "keep" sentinel values mean "leave this field unchanged on the selected items"
export default function BulkUpdateEquipmentDialog({ open, onOpenChange, count, onApply }) {
  const [status, setStatus] = useState('keep');
  const [location, setLocation] = useState('keep');
  const [locationValue, setLocationValue] = useState('');
  const [checkedOutTo, setCheckedOutTo] = useState('keep');
  const [checkedOutToValue, setCheckedOutToValue] = useState('');
  const [clearCheckedOut, setClearCheckedOut] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setStatus('keep'); setLocation('keep'); setLocationValue('');
      setCheckedOutTo('keep'); setCheckedOutToValue(''); setClearCheckedOut(false);
    }
  }, [open]);

  const buildPatch = () => {
    const patch = {};
    if (status !== 'keep') patch.status = status;
    if (location === 'set') patch.location = locationValue.trim();
    if (clearCheckedOut) {
      patch.checked_out_to = '';
      if (patch.status === undefined) patch.status = 'in_storage';
    } else if (checkedOutTo === 'set') {
      patch.checked_out_to = checkedOutToValue.trim();
      if (patch.status === undefined) patch.status = 'out';
    }
    return patch;
  };

  const apply = async () => {
    const patch = buildPatch();
    setSaving(true);
    try {
      await onApply(patch);
      onOpenChange(false);
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = Object.keys(buildPatch()).length > 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Update {count} item{count === 1 ? '' : 's'}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-neutral-500">Set the fields you want to change. Unselected fields are left untouched on each item.</p>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="keep">Keep unchanged</SelectItem>
                <SelectItem value="in_storage">In Storage</SelectItem>
                <SelectItem value="out">Checked Out</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label>Storage Location</Label>
            <Select value={location} onValueChange={setLocation}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="keep">Keep unchanged</SelectItem>
                <SelectItem value="set">Set new location</SelectItem>
              </SelectContent>
            </Select>
            {location === 'set' && (
              <Input value={locationValue} onChange={(e) => setLocationValue(e.target.value)} placeholder="e.g. Main Storage" />
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Checked Out To</Label>
            <Select value={checkedOutTo} onValueChange={setCheckedOutTo}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="keep">Keep unchanged</SelectItem>
                <SelectItem value="set">Set / check out to</SelectItem>
                <SelectItem value="clear">Clear (return to storage)</SelectItem>
              </SelectContent>
            </Select>
            {checkedOutTo === 'set' && (
              <Input value={checkedOutToValue} onChange={(e) => setCheckedOutToValue(e.target.value)} placeholder="Person / class" />
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>Cancel</Button>
          <Button onClick={apply} disabled={saving || !hasChanges} className="bg-blue-600 hover:bg-blue-700">
            {saving ? 'Applying…' : 'Apply to Selected'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}