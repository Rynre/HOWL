import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CheckCircle2, Eye } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function ReadReceiptsDialog({ open, announcement, reads, onClose }) {
  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader><DialogTitle>Read receipts</DialogTitle></DialogHeader>
        <p className="text-xs text-neutral-500 -mt-2 mb-3">{announcement?.title}</p>
        {reads.length === 0 ? (
          <p className="text-sm text-neutral-500 py-6 text-center">No reads recorded yet.</p>
        ) : (
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {reads.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2 px-3 rounded-lg bg-neutral-50 border border-neutral-100">
                <div>
                  <p className="text-sm font-medium text-neutral-900">{r.user_name || 'Staff member'}</p>
                  <p className="text-xs text-neutral-500">Read {r.read_at ? format(parseISO(r.read_at), 'MMM d, h:mm a') : ''}</p>
                </div>
                {r.acknowledged ? (
                  <span className="inline-flex items-center gap-1 text-xs text-green-600"><CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged</span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs text-neutral-400"><Eye className="w-3.5 h-3.5" /> Read only</span>
                )}
              </div>
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}