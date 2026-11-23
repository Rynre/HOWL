const { sendEmail } = require('./email');

const INVITATION_DAYS = 7;

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function roleLabel(role) {
  if (role === 'owner') return 'Owner';
  if (role === 'admin') return 'Admin';
  return 'Instructor';
}

async function sendEmployeeInviteEmail({ to, name, role, setupUrl }) {
  const displayName = escapeHtml(name || 'there');
  const safeSetupUrl = escapeHtml(setupUrl);
  const roleLabelText = escapeHtml(roleLabel(role));
  const subject = `Set up your HOWL ${roleLabelText} account`;
  const text = [
    `Hello ${name || 'there'},`,
    '',
    'You have been invited to the HOWL staff portal.',
    `Assigned role: ${roleLabel(role)}`,
    `Set up your account: ${setupUrl}`,
    '',
    `This invitation is single-use and expires in ${INVITATION_DAYS} days.`,
  ].join('\n');
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#171717">
      <h1 style="font-size:24px;margin-bottom:16px">Welcome to HOWL</h1>
      <p>Hello ${displayName},</p>
      <p>You have been invited to the HOWL staff portal.</p>
      <p><strong>Assigned role:</strong> ${roleLabelText}</p>
      <p>
        <a href="${safeSetupUrl}" style="display:inline-block;padding:12px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">
          Set up my account
        </a>
      </p>
      <p>This invitation is single-use and expires in ${INVITATION_DAYS} days.</p>
      <p style="font-size:12px;color:#525252;word-break:break-all">
        If the button does not work, open: ${safeSetupUrl}
      </p>
    </div>
  `;

  return sendEmail({ to, subject, html, text });
}

module.exports = {
  INVITATION_DAYS,
  sendEmployeeInviteEmail,
};
