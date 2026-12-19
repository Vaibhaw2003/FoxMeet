const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    logger.warn('SMTP credentials are incomplete; emails will be logged in development mode.');
    return null;
  }

  transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  return transporter;
}

async function sendMail({ to, subject, html, text }) {
  const activeTransporter = getTransporter();
  const from = process.env.SMTP_FROM || '"FoxMeet" <no-reply@foxmeet.app>';

  if (!activeTransporter) {
    logger.info(`[DEV MAIL] To: ${to} | Subject: ${subject} | Text: ${text || ''}`);
    return { queued: false, devLogged: true };
  }

  const info = await activeTransporter.sendMail({
    from,
    to,
    subject,
    html,
    text,
  });

  return info;
}

module.exports = {
  getTransporter,
  sendMail,
};
