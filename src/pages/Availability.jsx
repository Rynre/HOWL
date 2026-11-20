import React from 'react';
import useAvailability from '@/hooks/useAvailability';
import WeeklyAvailabilityCard from '@/components/availability/WeeklyAvailabilityCard';
import AvailabilityDirectory from '@/components/availability/AvailabilityDirectory';

export default function Availability() {
  const { staff, loading, statusFor, canEdit, cycle, ownProfile } = useAvailability();

  return (
    <div className="p-8 max-w-7xl space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-900">Weekly Availability</h1>
        <p className="text-sm text-neutral-500 mt-1">A quick day-by-day view of who is available across the team</p>
      </div>

      <WeeklyAvailabilityCard person={ownProfile} statusFor={statusFor} onCycle={cycle} />

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-neutral-200 border-t-blue-600 rounded-full animate-spin"></div>
        </div>
      ) : (
        <AvailabilityDirectory staff={staff} statusFor={statusFor} onCycle={cycle} canEdit={canEdit} />
      )}
    </div>
  );
}