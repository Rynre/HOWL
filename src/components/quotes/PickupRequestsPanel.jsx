import React from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Calendar, MapPin, UserCheck, Loader2, Inbox } from 'lucide-react';
import { format, parseISO } from 'date-fns';

// Every staff pickup request for unassigned bookings and shifts, grouped by the
// schedule item so an admin can pick who gets it when several people asked.
export default function PickupRequestsPanel({ requests, busyId, onApprove, onDecline }) {
  if (!requests.length) return null;

  const groups = [];
  const byItem = new Map();
  requests.forEach((r) => {
    const key = `${r.item_type}-${r.item_id}`;
    if (!byItem.has(key)) {
      const group = { key, item_type: r.item_type, item_id: r.item_id, title: r.item_title, start: r.item_start_time, location: r.item_location, requests: [] };
      byItem.set(key, group);
      groups.push(group);
    }
    byItem.get(key).requests.push(r);
  });

  return (
    <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 space-y-3">
      <div className="flex items-center gap-2">
        <Inbox className="w-4 h-4 text-emerald-700" />
        <h2 className="text-sm font-semibold text-emerald-900">Staff pickup requests</h2>
        <span className="text-xs font-medium bg-emerald-600 text-white rounded-full px-2 py-0.5">{requests.length}</span>
      </div>

      {groups.map((g) => (
        <Card key={g.key} className="border border-emerald-200 bg-white">
          <CardContent className="p-3 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] uppercase font-semibold text-neutral-500">{g.item_type === 'shift' ? 'Shift' : 'Booking'}</span>
              <p className="font-semibold text-neutral-900 text-sm">{g.title}</p>
              {g.start && (
                <span className="text-xs text-neutral-500 inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" /> {format(parseISO(g.start), 'MMM d, h:mm a')}
                </span>
              )}
              {g.location && (
                <span className="text-xs text-neutral-500 inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {g.location}
                </span>
              )}
            </div>

            <div className="divide-y divide-neutral-100">
              {g.requests.map((r) => (
                <div key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-neutral-900 truncate">{r.requester_name || 'Staff member'}</p>
                    {r.note && <p className="text-xs text-neutral-500 truncate">{r.note}</p>}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      size="sm"
                      onClick={() => onApprove(r)}
                      disabled={busyId === r.id}
                      className="h-8 bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      {busyId === r.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <><UserCheck className="w-3.5 h-3.5" /> Assign</>}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onDecline(r)} disabled={busyId === r.id} className="h-8">
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}