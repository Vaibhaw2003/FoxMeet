const { sendMail } = require('../config/mail');

async function sendVerificationOtpEmail(user, otpCode) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const subject = 'Verify your FoxMeet account';
  const text = `Hi ${user.name}, your FoxMeet verification OTP is ${otpCode}. It expires in 15 minutes. Or open ${clientUrl}/verify-email?token=${otpCode}`;
  const html = `
    <div style="font-family: Arial, sans-serif; background:#0B1120; color:#F8FAFC; padding:24px; border-radius:12px;">
      <h2 style="color:#F97316; margin-top:0;">🦊 FoxMeet Email Verification</h2>
      <p>Hi ${user.name},</p>
      <p>Use the one-time verification code below to activate your FoxMeet account:</p>
      <div style="font-size:28px; font-weight:bold; letter-spacing:6px; color:#F97316; background:#151F30; padding:14px 20px; border-radius:10px; display:inline-block;">
        ${otpCode}
      </div>
      <p style="color:#94A3B8; font-size:12px; margin-top:16px;">This code expires in 15 minutes. If you did not register on FoxMeet, you can safely ignore this email.</p>
    </div>
  `;
  return sendMail({ to: user.email, subject, html, text });
}

async function sendPasswordResetEmail(user, resetToken) {
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
  const resetLink = `${clientUrl}/reset-password/${resetToken}`;
  const subject = 'Reset your FoxMeet password';
  const text = `Hi ${user.name}, reset your FoxMeet password using this link: ${resetLink} (or token: ${resetToken}). Valid for 30 minutes.`;
  const html = `
    <div style="font-family: Arial, sans-serif; background:#0B1120; color:#F8FAFC; padding:24px; border-radius:12px;">
      <h2 style="color:#F97316; margin-top:0;">🦊 FoxMeet Password Reset</h2>
      <p>Hi ${user.name},</p>
      <p>Click the button below to choose a new password for your FoxMeet account:</p>
      <a href="${resetLink}" style="display:inline-block; background:#F97316; color:#FFFFFF; padding:12px 22px; border-radius:10px; text-decoration:none; font-weight:bold; margin:12px 0;">
        Reset Password
      </a>
      <p style="color:#94A3B8; font-size:12px;">Or use reset token: <code>${resetToken}</code>. This link expires in 30 minutes.</p>
    </div>
  `;
  return sendMail({ to: user.email, subject, html, text });
}

module.exports = {
  sendVerificationOtpEmail,
  sendPasswordResetEmail,
};
