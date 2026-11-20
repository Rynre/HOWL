// Shared rules for employee invitations. The invite lookup, the setup gate and
// the claim endpoint must all agree on what "valid" means, so it lives here.

export const INVITE_HOURS = 24;

export function newInviteToken(): string {
  return `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, '');
}

export function inviteExpiry(from: number = Date.now()): string {
  return new Date(from + INVITE_HOURS * 3600_000).toISOString();
}

// 'used' beats 'expired': an invitation that was already redeemed stays used.
export function inviteState(invite: any): 'used' | 'expired' | 'valid' {
  if (!invite) return 'expired';
  if (invite.used_at) return 'used';
  if (!invite.expires_at) return 'expired';
  return new Date(invite.expires_at).getTime() > Date.now() ? 'valid' : 'expired';
}

export function normalizeUsername(value: unknown): string {
  return String(value ?? '').trim().toLowerCase().slice(0, 32);
}

export function validUsername(name: string): boolean {
  return /^[a-z0-9._-]{3,32}$/.test(name);
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export const ROLE_LABELS: Record<string, string> = {
  owner: 'Owner / Developer',
  admin: 'Admin / Management',
  instructor: 'Staff / Instructor',
};