import { base44 } from '@/lib/data';
import { UNASSIGNED } from '@/lib/assignment';
import { displayName } from '@/lib/displayName';

// Parse a stored preferred time ("10:00 AM", "14:30", "morning") into HH:mm.
export const parseTime = (t) => {
  if (!t) return '09:00';
  const m = String(t).match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i);
  if (!m) return '09:00';
  let h = parseInt(m[1], 10);
  const min = m[2];
  const ap = m[3] ? m[3].toUpperCase() : '';
  if (ap === 'PM' && h < 12) h += 12;
  if (ap === 'AM' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
};

const toLocalISO = (dt) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}:00`;
};

export const staffForQuote = (quote, staff) =>
  (staff || []).find((s) => s.id === quote.assigned_staff_id) ||
  (staff || []).find((s) => s.full_name === quote.assigned_to) ||
  null;

// The calendar event a booking/quote occupies on the shared Schedule.
export function buildClassPayload(quote, { staff, classTypes, services }) {
  const date = quote.preferred_date || new Date().toISOString().slice(0, 10);
  const start = new Date(`${date}T${parseTime(quote.preferred_time)}:00`);
  const source = quote.offering_type === 'service'
    ? (services || []).find((s) => s.id === quote.offering_id)
    : (classTypes || []).find((c) => c.id === quote.offering_id);
  const dur = Number(source?.duration_minutes) || 60;
  const end = new Date(start.getTime() + dur * 60000);
  const person = staffForQuote(quote, staff);
  return {
    class_type_id: quote.offering_id,
    class_type_name: quote.offering_name,
    instructor_id: person?.id || UNASSIGNED,
    instructor_name: person ? displayName(person) : (quote.assigned_to || ''),
    start_time: toLocalISO(start),
    end_time: toLocalISO(end),
    location: quote.location || 'Main Training Center',
    status: 'scheduled',
    quote_id: quote.id,
  };
}

// Keeps the Schedule entry in step with a quote: created when the booking is
// booked, updated when it is reassigned, removed when it is cancelled.
export async function syncQuoteEvent(quote, lookup) {
  const cancelled = quote.status === 'cancelled' || quote.status === 'rejected';
  if (cancelled) {
    if (quote.calendar_event_id) {
      await base44.entities.ScheduledClass.delete(quote.calendar_event_id).catch(() => {});
    }
    return '';
  }
  const payload = buildClassPayload(quote, lookup);
  if (quote.status === 'completed') payload.status = 'completed';
  if (quote.calendar_event_id) {
    await base44.entities.ScheduledClass.update(quote.calendar_event_id, payload);
    return quote.calendar_event_id;
  }
  const evt = await base44.entities.ScheduledClass.create(payload);
  return evt.id;
}