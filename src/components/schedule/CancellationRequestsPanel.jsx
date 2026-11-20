import React from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Check, X, AlertTriangle } from 'lucide-react';
import { format, parseISO } from 'date-fns';

export default function CancellationRequestsPanel({ requests, onApprove, onDeny, busyId }) {
  if (!requests.length) return null;

  return (
    <Card className="p-5 border border-amber-200 bg-amber-50 mb-6">
      <div className="flex items-center gap-2 mb-3">
        <AlertTriangle className="w-4 h-4 text-amber-600" />
        <h2 className="font-semibold text-neutral-900">Cancellation Requests</h2>
        <span className="text-xs px-2 py-0.5 rounded-full bg-amber-200 text-amber-800 font-medium">{requests.length} pending</span>
      </div>
      <p className="text-xs text-neutral-600 mb-3">The class stays on the schedule until you approve. Approving cancels it.</p>
      <div className="space-y-2">
        {requests.map((r) => (
          <div key={r.id} className="p-3 rounded-lg bg-white border border-amber-200">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-neutral-900">{r.class_type_name}</p>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {r.class_start_time ? format(parseISO(r.class_start_time), 'EEE, MMM d · h:mm a') : '—'}
                  {r.instructor_name ? ` · ${r.instructor_name}` : ''}
                </p>
                <p className="text-xs text-neutral-700 mt-1">Reason: {r.reason}</p>
                <p className="text-[11px] text-neutral-500 mt-1">Requested by {r.requested_by_name || 'staff'}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Button size="sm" variant="outline" disabled={busyId === r.id} onClick={() => onDeny(r)}>
                  <X className="w-3.5 h-3.5 mr-1" /> Deny
                </Button>
                <Button size="sm" disabled={busyId === r.id} onClick={() => onApprove(r)} className="bg-blue-600 hover:bg-blue-700">
                  <Check className="w-3.5 h-3.5 mr-1" /> Approve & cancel
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}