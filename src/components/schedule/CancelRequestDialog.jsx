import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { format, parseISO } from 'date-fns';

export default function CancelRequestDialog({ open, onOpenChange, scheduledClass, reason, setReason, onSubmit, submitting }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request Cancellation</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div>
            <p className="text-sm font-medium text-neutral-900">{scheduledClass?.class_type_name}</p>
            <p className="text-xs text-neutral-500 mt-0.5">
              {scheduledClass?.start_time ? format(parseISO(scheduledClass.start_time), 'EEEE, MMM d · h:mm a') : ''}
            </p>
          </div>
          <div>
            <p className="text-xs text-neutral-600 mb-1">Reason for cancellation *</p>
            <Textarea
              rows={4}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Why can't this class run as scheduled?"
            />
          </div>
          <p className="text-xs text-neutral-500">
            An admin reviews the request. The class stays on the schedule until they approve it.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={onSubmit} disabled={submitting || !reason.trim()} className="bg-blue-600 hover:bg-blue-700">
            {submitting ? 'Sending…' : 'Send request'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}