const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const escapeRegex = require('../utils/escapeRegex');

exports.listUsers = asyncHandler(async (req, res) => {
  const { role, isActive, search } = req.query;
  const filter = {};

  if (role) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }

  const users = await User.find(filter)
    .populate('employeeId', 'employeeCode name designation departmentId')
    .sort({ createdAt: -1 });

  return res.json({ users, total: users.length });
});

exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role, employeeId } = req.body;

  if (employeeId) {
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({ message: 'Linked employee not found' });
    }
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role,
    employeeId: employeeId || null,
  });

  if (employeeId) {
    await Employee.findByIdAndUpdate(employeeId, { userId: user._id });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'USER_CREATE',
    entityType: 'User',
    entityId: user._id,
    details: { role: user.role, email: user.email },
  });

  return res.status(201).json({ user: user.toJSON() });
});

exports.updateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  if (id === req.user._id.toString() && updates.isActive === false) {
    return res.status(400).json({ message: 'Cannot deactivate your own account' });
  }

  const user = await User.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).populate('employeeId', 'employeeCode name designation');

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  if (updates.employeeId) {
    await Employee.findByIdAndUpdate(updates.employeeId, { userId: user._id });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'USER_UPDATE',
    entityType: 'User',
    entityId: user._id,
    details: updates,
  });

  return res.json({ user: user.toJSON() });
});

exports.deactivateUser = asyncHandler(async (req, res) => {
  const { id } = req.params;

  if (id === req.user._id.toString()) {
    return res.status(400).json({ message: 'Cannot deactivate your own account' });
  }

  const user = await User.findByIdAndUpdate(
    id,
    { isActive: false },
    { new: true }
  );

  if (!user) {
    return res.status(404).json({ message: 'User not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'USER_DEACTIVATE',
    entityType: 'User',
    entityId: user._id,
  });

  return res.json({ message: 'User deactivated', user: user.toJSON() });
});
