export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DAY_LABELS = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

export const AVAILABILITY_STATUS = {
  available: { label: 'Available', dot: 'bg-green-500', tone: 'border-green-300 bg-green-50 text-green-800 hover:bg-green-100' },
  unavailable: { label: 'Not Available', dot: 'bg-red-500', tone: 'border-red-300 bg-red-50 text-red-800 hover:bg-red-100' },
  na: { label: 'N/A', dot: 'bg-neutral-300', tone: 'border-neutral-200 bg-neutral-50 text-neutral-500 hover:bg-neutral-100' },
};

// Grey → Green → Red → Grey
export function nextStatus(current) {
  if (current === 'available') return 'unavailable';
  if (current === 'unavailable') return 'na';
  return 'available';
}

export function statusMeta(status) {
  return AVAILABILITY_STATUS[status] || AVAILABILITY_STATUS.na;
}