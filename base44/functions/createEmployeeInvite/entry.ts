import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import {
  newInviteToken,
  inviteExpiry,
  escapeHtml,
  ROLE_LABELS,
} from '../../shared/employeeInvite.ts';

const APP_URL_FALLBACK = 'https://redcross-flow-hq.base44.app';
const ALLOWED_ROLES = ['instructor', 'admin', 'owner'];
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// Creates a single-use invitation (24h) and tries to email the setup link.
// Any earlier unused link for the same address is expired, so a replacement
// invitation always supersedes the old one.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!['admin', 'owner'].includes(user.role)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.full_name || '').trim().slice(0, 120);
    const role = ALLOWED_ROLES.includes(body.role) ? body.role : 'instructor';
    if (!EMAIL_RE.test(email)) {
      return Response.json({ error: 'A valid employee email is required' }, { status: 400 });
    }

    const sr = base44.asServiceRole;

    const existing = await sr.entities.EmployeeInvite.filter({ email });
    const nowIso = new Date().toISOString();
    const stale = (existing || [])
      .filter((invite) => !invite.used_at && new Date(invite.expires_at).getTime() > Date.now())
      .map((invite) => ({ id: invite.id, expires_at: nowIso }));
    if (stale.length) await sr.entities.EmployeeInvite.bulkUpdate(stale);

    const token = newInviteToken();
    const invite = await sr.entities.EmployeeInvite.create({
      token,
      email,
      full_name: fullName,
      role,
      expires_at: inviteExpiry(),
      invited_by_name: user.full_name || user.email,
    });

    const origin = (req.headers.get('x-base44-app-url') || APP_URL_FALLBACK).replace(/\/$/, '');
    const inviteUrl = `${origin}/invite?token=${token}`;

    let emailSent = false;
    try {
      const res = await sr.integrations.Core.SendEmail({
        to: email,
        template_name: 'EmployeeInvite',
        category: 'transactional',
        variables: {
          full_name: escapeHtml(fullName || 'there'),
          role_label: escapeHtml(ROLE_LABELS[role] || ROLE_LABELS.instructor),
          invite_url: inviteUrl,
          expires_hours: '24',
        },
      });
      emailSent = res?.success !== false;
    } catch {
      emailSent = false;
    }

    return Response.json({
      status: 'ok',
      token,
      invite_url: inviteUrl,
      expires_at: invite.expires_at,
      email_sent: emailSent,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}