import React from 'react';
import { Card } from '@/components/ui/card';
import DayStatusButton from '@/components/availability/DayStatusButton';
import { DAYS, AVAILABILITY_STATUS } from '@/lib/availability';
import { displayName } from '@/lib/displayName';

export default function WeeklyAvailabilityCard({ person, statusFor, onCycle }) {
  if (!person) {
    return (
      <Card className="p-5 border border-neutral-200">
        <p className="text-sm font-semibold text-neutral-900">My weekly availability</p>
        <p className="text-xs text-neutral-500 mt-1">Your staff profile is being set up. Refresh in a moment to update your availability.</p>
      </Card>
    );
  }

  return (
    <Card className="p-5 border border-neutral-200">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-sm font-semibold text-neutral-900">My weekly availability — {displayName(person)}</p>
          <p className="text-xs text-neutral-500 mt-0.5">Click a day to cycle Grey → Green → Red. Changes save automatically.</p>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-neutral-500">
          {['available', 'unavailable', 'na'].map((key) => (
            <span key={key} className="flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${AVAILABILITY_STATUS[key].dot}`} />
              {AVAILABILITY_STATUS[key].label}
            </span>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => (
          <DayStatusButton key={day} day={day} status={statusFor(person.id, day)} onClick={() => onCycle(person, day)} />
        ))}
      </div>
    </Card>
  );
}