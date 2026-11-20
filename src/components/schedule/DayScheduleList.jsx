import React from 'react';
import { Button } from '@/components/ui/button';
import { Calendar, MapPin, User, XCircle, Trash2, Hand } from 'lucide-react';
import { format, parseISO } from 'date-fns';

// One day's schedule: bookings/classes and Staff Hub shifts together, with the
// assigned (blue) / unassigned (green) state and the pickup request action.
export default function DayScheduleList({
  items,
  isAdmin,
  pendingByClass,
  requestedKeys,
  onRequestPickup,
  onCancelItem,
  onRequestCancel,
}) {
  if (!items.length) {
    return (
      <div className="py-8 text-center">
        <Calendar className="w-8 h-8 text-neutral-300 mx-auto mb-2" />
        <p className="text-sm text-neutral-400">Nothing scheduled this day</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const cancelled = item.status === 'cancelled' || item.status === 'completed';
        const requested = requestedKeys.has(item.key);
        return (
          <div
            key={item.key}
            className={`p-3 rounded-lg border ${
              cancelled ? 'border-neutral-200 opacity-60'
                : item.assigned ? 'border-blue-200 bg-blue-50/50'
                : 'border-emerald-200 bg-emerald-50/50'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.assigned ? 'bg-blue-600' : 'bg-emerald-500'}`} />
                <p className="text-sm font-medium text-neutral-900 truncate">{item.title}</p>
              </div>
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                  item.assigned ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {item.assigned ? 'Assigned' : 'Unassigned'}
              </span>
            </div>

            <p className="text-xs text-neutral-600 mt-1.5 flex items-center gap-1">
              <User className="w-3 h-3" />
              {item.assigned ? item.personName : 'Open for pickup'}
              <span className="text-neutral-400 ml-1">· {item.kind === 'shift' ? 'Shift' : 'Booking'}</span>
            </p>
            <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {format(parseISO(item.start), 'h:mm a')}
              {item.end ? ` – ${format(parseISO(item.end), 'h:mm a')}` : ''}
            </p>
            {item.location && (
              <p className="text-xs text-neutral-500 mt-0.5 flex items-center gap-1"><MapPin className="w-3 h-3" /> {item.location}</p>
            )}
            {item.status === 'cancelled' && <p className="text-[10px] text-red-600 font-medium mt-1">CANCELLED</p>}
            {item.status === 'completed' && <p className="text-[10px] text-neutral-500 font-medium mt-1">COMPLETED</p>}

            {item.status === 'scheduled' && (
              <div className="flex flex-wrap gap-1 mt-2">
                {!item.assigned && (
                  requested ? (
                    <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                      Pickup requested
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-emerald-700 hover:bg-emerald-50"
                      onClick={() => onRequestPickup(item)}
                    >
                      <Hand className="w-3 h-3 mr-1" /> Request to take
                    </Button>
                  )
                )}

                {isAdmin ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-xs text-red-600 hover:bg-red-50"
                    onClick={() => onCancelItem(item)}
                  >
                    <Trash2 className="w-3 h-3 mr-1" /> Cancel
                  </Button>
                ) : item.kind === 'class' ? (
                  pendingByClass[item.id] ? (
                    <span className="text-[11px] font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
                      Cancellation requested
                    </span>
                  ) : (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs text-amber-700 hover:bg-amber-50"
                      onClick={() => onRequestCancel(item)}
                    >
                      <XCircle className="w-3 h-3 mr-1" /> Request cancellation
                    </Button>
                  )
                ) : null}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}