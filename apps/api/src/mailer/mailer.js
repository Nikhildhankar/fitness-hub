import nodemailer from 'nodemailer';
import { config } from '../config/env.js';
import { logger } from '../logger/logger.js';

const transportOptions = {
  host: config.SMTP_HOST,
  port: config.SMTP_PORT,
  secure: config.SMTP_SECURE,
  connectionTimeout: 5000,
  greetingTimeout: 5000
};

if (config.SMTP_USER && config.SMTP_PASS) {
  transportOptions.auth = {
    user: config.SMTP_USER,
    pass: config.SMTP_PASS
  };
} else {
  transportOptions.ignoreTLS = true;
}

export const transporter = nodemailer.createTransport(transportOptions);

/**
 * Sends account verification email.
 *
 * @param {string} to - Recipient email address
 * @param {string} token - Plaintext single-use token
 */
export async function sendVerificationEmail(to, token) {
  const verifyUrl = `${config.WEB_ORIGIN}/verify-email?token=${encodeURIComponent(token)}`;

  const mailOptions = {
    from: config.EMAIL_FROM,
    to,
    subject: 'Verify your Fitness Hub Account',
    text: `Welcome to Fitness Hub!\n\nPlease verify your email address by clicking the link below:\n${verifyUrl}\n\nThis link is valid for 24 hours.`,
    html: `
      <h2>Welcome to Fitness Hub</h2>
      <p>Please verify your email address by clicking the link below:</p>
      <p><a href="${verifyUrl}" id="verify-email-link">Verify Email</a></p>
      <p>This link is valid for 24 hours.</p>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info({ messageId: info.messageId, to }, 'Verification email sent');
    return info;
  } catch (err) {
    logger.error({ err, to }, 'Failed to send verification email');
    // In dev/test, do not block the request if mail server is unreachable
    if (config.NODE_ENV === 'production') {
      throw err;
    }
  }
}

/**
 * Sends password reset email.
 *
 * @param {string} to - Recipient email address
 * @param {string} token - Plaintext single-use token
 */
export async function sendPasswordResetEmail(to, token) {
  const resetUrl = `${config.WEB_ORIGIN}/reset-password?token=${encodeURIComponent(token)}`;

  const mailOptions = {
    from: config.EMAIL_FROM,
    to,
    subject: 'Reset your Fitness Hub Password',
    text: `You requested a password reset for your Fitness Hub account.\n\nClick the link below to set a new password:\n${resetUrl}\n\nThis link is valid for 30 minutes. If you did not request this, you can safely ignore this email.`,
    html: `
      <h2>Password Reset Request</h2>
      <p>You requested a password reset for your Fitness Hub account.</p>
      <p><a href="${resetUrl}" id="reset-password-link">Reset Password</a></p>
      <p>This link is valid for 30 minutes. If you did not request this, you can safely ignore this email.</p>
    `
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info({ messageId: info.messageId, to }, 'Password reset email sent');
    return info;
  } catch (err) {
    logger.error({ err, to }, 'Failed to send password reset email');
    if (config.NODE_ENV === 'production') {
      throw err;
    }
  }
}
