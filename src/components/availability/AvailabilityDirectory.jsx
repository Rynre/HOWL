import React from 'react';
import { Card } from '@/components/ui/card';
import DayStatusButton from '@/components/availability/DayStatusButton';
import { DAYS } from '@/lib/availability';
import { displayName } from '@/lib/displayName';

export default function AvailabilityDirectory({ staff, statusFor, onCycle, canEdit }) {
  if (!staff.length) {
    return (
      <Card className="p-10 border border-neutral-200 text-center">
        <p className="text-sm text-neutral-400">No staff profiles yet</p>
      </Card>
    );
  }

  return (
    <Card className="border border-neutral-200 overflow-hidden">
      <div className="px-4 py-3 border-b border-neutral-100 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-neutral-900">Staff availability</p>
          <p className="text-xs text-neutral-500">Everyone can see the week. You can only change your own days unless you are an Admin or Owner.</p>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-neutral-50 text-neutral-500 text-xs uppercase">
            <tr>
              <th className="text-left font-medium px-4 py-3">Staff</th>
              <th className="text-left font-medium px-4 py-3">Role</th>
              {DAYS.map((day) => (
                <th key={day} className="font-medium px-2 py-3 text-center w-12">{day}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {staff.map((person) => (
              <tr key={person.id} className="hover:bg-neutral-50">
                <td className="px-4 py-3">
                  <p className="font-medium text-neutral-900">{displayName(person)}</p>
                  {person.preferred_name && person.full_name && (
                    <p className="text-xs text-neutral-500">{person.full_name}</p>
                  )}
                </td>
                <td className="px-4 py-3 text-neutral-600">
                  <span className="text-xs">{person.job_level || 'Staff'}</span>
                </td>
                {DAYS.map((day) => (
                  <td key={day} className="px-2 py-2 text-center">
                    <DayStatusButton
                      compact
                      day={day}
                      status={statusFor(person.id, day)}
                      readOnly={!canEdit(person)}
                      onClick={() => onCycle(person, day)}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}