import { differenceInCalendarDays, parseISO, isValid } from 'date-fns';

export const EXPIRING_WINDOW_DAYS = 30;

export function parseDate(d) {
  if (!d) return null;
  const dt = typeof d === 'string' ? parseISO(d) : new Date(d);
  return isValid(dt) ? dt : null;
}

export function daysUntil(expirationDate) {
  const dt = parseDate(expirationDate);
  if (!dt) return null;
  return differenceInCalendarDays(dt, new Date());
}

export function certStatus(expirationDate) {
  const days = daysUntil(expirationDate);
  if (days === null) return 'unknown';
  if (days < 0) return 'expired';
  if (days <= EXPIRING_WINDOW_DAYS) return 'expiring';
  return 'active';
}

export const STATUS_STYLES = {
  expired: { label: 'Expired', className: 'bg-red-100 text-red-700 border-red-200' },
  expiring: { label: 'Expiring Soon', className: 'bg-amber-100 text-amber-700 border-amber-200' },
  active: { label: 'Active', className: 'bg-green-100 text-green-700 border-green-200' },
  unknown: { label: 'No Expiration', className: 'bg-neutral-100 text-neutral-600 border-neutral-200' },
};

export function statusBadge(expirationDate) {
  return STATUS_STYLES[certStatus(expirationDate)] || STATUS_STYLES.unknown;
}