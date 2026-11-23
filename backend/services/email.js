const { Resend } = require('resend');

let resendClient;

function getEmailConfig() {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.EMAIL_FROM || '').trim();
  if (!apiKey) throw new Error('RESEND_API_KEY is required');
  if (!from) throw new Error('EMAIL_FROM is required');
  return { apiKey, from };
}

function getResendClient() {
  if (resendClient) return resendClient;
  const { apiKey } = getEmailConfig();
  resendClient = new Resend(apiKey);
  return resendClient;
}

async function sendEmail({ to, subject, html, text, replyTo }) {
  if (!to || typeof to !== 'string') {
    throw new Error('Email recipient is required');
  }
  if (!subject || typeof subject !== 'string') {
    throw new Error('Email subject is required');
  }

  const { from } = getEmailConfig();
  const payload = {
    from,
    to,
    subject,
    html,
  };
  if (text) payload.text = text;
  if (replyTo) payload.replyTo = replyTo;

  const result = await getResendClient().emails.send(payload);
  if (result?.error) {
    throw new Error(result.error.message || 'Email delivery failed');
  }
  return result?.data || result;
}

module.exports = {
  getEmailConfig,
  sendEmail,
};
