// Preferred name is the primary display name everywhere, with the legal full
// name as the fallback and the email prefix as the last resort.
export function displayName(person) {
  const preferred = String(person?.preferred_name || '').trim();
  if (preferred) return preferred;
  const full = String(person?.full_name || '').trim();
  if (full) return full;
  const email = String(person?.email || '').trim();
  if (email) return email.split('@')[0];
  return 'Unknown';
}

export function initials(person) {
  const name = displayName(person);
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase();
}