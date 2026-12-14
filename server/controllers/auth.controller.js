const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');

function signAuthToken(user) {
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
  );
}

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !user.isActive) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const token = signAuthToken(user);
  await recordAudit({
    userId: user._id,
    action: 'AUTH_LOGIN',
    entityType: 'User',
    entityId: user._id,
  });

  return res.json({
    token,
    user: user.toJSON(),
  });
});

exports.me = asyncHandler(async (req, res) => {
  let employee = null;
  if (req.user.employeeId) {
    employee = await Employee.findById(req.user.employeeId).populate('departmentId', 'name description');
  }
  return res.json({
    user: req.user.toJSON(),
    employee,
  });
});

exports.logout = asyncHandler(async (req, res) => {
  await recordAudit({
    userId: req.user._id,
    action: 'AUTH_LOGOUT',
    entityType: 'User',
    entityId: req.user._id,
  });
  return res.json({ message: 'Logged out successfully' });
});

exports.forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email, isActive: true });

  const responsePayload = {
    message: 'If an active account exists for that email, a password reset token has been generated.',
  };

  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    user.resetPasswordTokenHash = tokenHash;
    user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    await recordAudit({
      userId: user._id,
      action: 'AUTH_FORGOT_PASSWORD',
      entityType: 'User',
      entityId: user._id,
    });

    if (process.env.NODE_ENV !== 'production') {
      responsePayload.resetToken = rawToken;
    }
  }

  return res.json(responsePayload);
});

exports.resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
    isActive: true,
  }).select('+resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    return res.status(400).json({ message: 'Invalid or expired reset token' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  user.resetPasswordTokenHash = undefined;
  user.resetPasswordExpiresAt = undefined;
  await user.save();

  await recordAudit({
    userId: user._id,
    action: 'AUTH_RESET_PASSWORD',
    entityType: 'User',
    entityId: user._id,
  });

  return res.json({ message: 'Password reset successfully' });
});

exports.changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  const isMatch = await user.comparePassword(currentPassword);
  if (!isMatch) {
    return res.status(400).json({ message: 'Current password is incorrect' });
  }

  user.passwordHash = await bcrypt.hash(newPassword, 10);
  await user.save();

  await recordAudit({
    userId: user._id,
    action: 'AUTH_CHANGE_PASSWORD',
    entityType: 'User',
    entityId: user._id,
  });

  return res.json({ message: 'Password updated successfully' });
});
