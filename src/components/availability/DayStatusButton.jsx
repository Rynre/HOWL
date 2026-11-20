import React from 'react';
import { cn } from '@/lib/utils';
import { statusMeta } from '@/lib/availability';

export default function DayStatusButton({ day, status = 'na', onClick, readOnly, compact }) {
  const meta = statusMeta(status);

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={readOnly}
        title={`${day}: ${meta.label}`}
        aria-label={`${day}: ${meta.label}`}
        className={cn(
          'h-8 w-9 rounded-md border flex items-center justify-center transition-colors',
          meta.tone,
          readOnly && 'pointer-events-none'
        )}
      >
        <span className={cn('w-2.5 h-2.5 rounded-full', meta.dot)} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={readOnly}
      title={`${day}: ${meta.label}`}
      className={cn(
        'flex flex-col items-center gap-1.5 rounded-lg border px-3 py-3 transition-colors flex-1 min-w-[96px]',
        meta.tone,
        readOnly && 'pointer-events-none'
      )}
    >
      <span className="text-xs font-semibold uppercase tracking-wide">{day}</span>
      <span className="flex items-center gap-1.5">
        <span className={cn('w-2.5 h-2.5 rounded-full', meta.dot)} />
        <span className="text-[11px] font-medium">{meta.label}</span>
      </span>
    </button>
  );
}