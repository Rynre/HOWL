// A schedule item is "assigned" when a person is attached to it, and "unassigned"
// (open for staff pickup) otherwise. Unassigned records keep the sentinel below in
// their id field so the stored record stays valid.
export const UNASSIGNED = 'unassigned';

export const isAssigned = (id) => Boolean(id) && id !== UNASSIGNED;

export const personLabel = (assigned, name) => (assigned ? (name || 'Assigned') : 'Unassigned');