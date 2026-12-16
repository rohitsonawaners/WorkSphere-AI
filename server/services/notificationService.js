const nodemailer = require('nodemailer');
const Notification = require('../models/Notification');
const User = require('../models/User');

let cachedTransporter = null;

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT || 587),
    secure: Number(SMTP_PORT) === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  return cachedTransporter;
}

async function sendEmailSafe({ to, subject, text }) {
  if (!to || process.env.NODE_ENV === 'test') return;
  const transporter = getTransporter();
  if (!transporter) return;

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
    });
  } catch (err) {
    console.error('Email notification error:', err.message);
  }
}

/**
 * Creates an in-app notification and optionally sends an email if SMTP is configured.
 */
async function notifyUser({ userId, title = '', message, type = 'system', link = '', email = null }) {
  if (!userId || !message) return null;
  try {
    const doc = await Notification.create({
      userId,
      title,
      message,
      type,
      link,
      isRead: false,
    });

    if (email) {
      await sendEmailSafe({
        to: email,
        subject: title ? `WorkSphere: ${title}` : 'WorkSphere Notification',
        text: message,
      });
    }
    return doc;
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Notification create error:', err.message);
    }
    return null;
  }
}

/**
 * Sends notifications to all active users matching any of the specified roles.
 */
async function notifyRoles({ roles = [], title = '', message, type = 'hr', link = '', excludeUserId = null }) {
  if (!roles.length || !message) return [];
  try {
    const users = await User.find({
      role: { $in: roles },
      isActive: true,
      ...(excludeUserId ? { _id: { $ne: excludeUserId } } : {}),
    }).select('_id email');

    return Promise.all(
      users.map((u) =>
        notifyUser({
          userId: u._id,
          title,
          message,
          type,
          link,
          email: u.email,
        })
      )
    );
  } catch (err) {
    if (process.env.NODE_ENV !== 'test') {
      console.error('Role notification error:', err.message);
    }
    return [];
  }
}

module.exports = { notifyUser, notifyRoles };
