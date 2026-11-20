import { isAssigned } from '@/lib/assignment';

// One Schedule view fed by every scheduling record: bookings/classes
// (ScheduledClass) and Staff Hub shifts (Shift).
export function buildScheduleItems(classes, shifts) {
  const items = [];

  (classes || []).forEach((c) => {
    if (!c.start_time) return;
    const assigned = isAssigned(c.instructor_id);
    items.push({
      key: `class-${c.id}`,
      kind: 'class',
      id: c.id,
      title: c.class_type_name || 'Class',
      start: c.start_time,
      end: c.end_time,
      location: c.location,
      assigned,
      personName: assigned ? c.instructor_name : '',
      status: c.status,
      raw: c,
    });
  });

  (shifts || []).forEach((s) => {
    if (!s.start_time) return;
    const assigned = isAssigned(s.staff_id);
    items.push({
      key: `shift-${s.id}`,
      kind: 'shift',
      id: s.id,
      title: s.title || 'Shift',
      start: s.start_time,
      end: s.end_time,
      location: s.location,
      assigned,
      personName: assigned ? s.staff_name : '',
      status: s.status,
      raw: s,
    });
  });

  return items.sort((a, b) => new Date(a.start) - new Date(b.start));
}