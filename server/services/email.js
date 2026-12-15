const env = require('../config/env');

let transporter = null;
const outbox = []; // last emails when SMTP is not configured (used by tests)

/**
 * Sends an email via SMTP when configured. Without SMTP (local development) the message is
 * printed to the server console so the password-reset flow can still be tested.
 */
async function sendMail({ to, subject, text, html }) {
  if (!env.useSmtp) {
    outbox.push({ to, subject, text });
    if (outbox.length > 20) outbox.shift();
    if (!env.isTest) {
      console.log('\n📧 ─── Email (SMTP not configured, printing instead) ───');
      console.log(`To: ${to}\nSubject: ${subject}\n\n${text}\n────────────────────────────────────────────\n`);
    }
    return { delivered: false };
  }
  if (!transporter) {
    const nodemailer = require('nodemailer');
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
  }
  await transporter.sendMail({ from: env.MAIL_FROM, to, subject, text, html });
  return { delivered: true };
}

module.exports = { sendMail, outbox };
