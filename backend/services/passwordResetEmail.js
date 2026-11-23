const { sendEmail } = require('./email');

const RESET_PASSWORD_EXPIRES_MINUTES = 60;

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function sendPasswordResetEmail({ to, name, url }) {
  const displayName = escapeHtml(name || 'there');
  const safeUrl = escapeHtml(url);
  const subject = 'Reset your HOWL password';
  const text = [
    `Hello ${name || 'there'},`,
    '',
    'A password reset was requested for your HOWL account.',
    `Reset your password: ${url}`,
    '',
    `This link expires in ${RESET_PASSWORD_EXPIRES_MINUTES} minutes.`,
    'If you did not request it, you can ignore this email.',
  ].join('\n');
  const html = `
    <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#171717">
      <h1 style="font-size:24px;margin-bottom:16px">Reset your password</h1>
      <p>Hello ${displayName},</p>
      <p>A password reset was requested for your HOWL account.</p>
      <p>
        <a href="${safeUrl}" style="display:inline-block;padding:12px 18px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">
          Reset password
        </a>
      </p>
      <p>This link expires in ${RESET_PASSWORD_EXPIRES_MINUTES} minutes.</p>
      <p>If you did not request it, you can ignore this email.</p>
      <p style="font-size:12px;color:#525252;word-break:break-all">
        If the button does not work, open: ${safeUrl}
      </p>
    </div>
  `;

  return sendEmail({ to, subject, html, text });
}

module.exports = {
  sendPasswordResetEmail,
  RESET_PASSWORD_EXPIRES_MINUTES,
};
