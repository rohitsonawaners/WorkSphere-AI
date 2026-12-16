const Leave = require('../models/Leave');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const { notifyRoles, notifyUser } = require('../services/notificationService');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

const LEAVE_QUOTAS = {
  casual: 12,
  sick: 8,
  earned: 15,
  unpaid: null,
};

function calculateLeaveDays(fromDate, toDate) {
  const start = Date.UTC(fromDate.getUTCFullYear(), fromDate.getUTCMonth(), fromDate.getUTCDate());
  const end = Date.UTC(toDate.getUTCFullYear(), toDate.getUTCMonth(), toDate.getUTCDate());
  return Math.round((end - start) / 86400000) + 1;
}

async function computeEmployeeBalances(employeeId, year) {
  const yearStart = new Date(Date.UTC(year, 0, 1, 0, 0, 0));
  const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59));

  const leaves = await Leave.find({
    employeeId,
    approvalStatus: { $in: ['approved', 'pending'] },
    fromDate: { $gte: yearStart, $lte: yearEnd },
  })
    .select('leaveType days approvalStatus')
    .lean();

  const summary = {};
  for (const [type, total] of Object.entries(LEAVE_QUOTAS)) {
    const used = leaves
      .filter((l) => l.leaveType === type && l.approvalStatus === 'approved')
      .reduce((sum, l) => sum + (l.days || 0), 0);
    const pending = leaves
      .filter((l) => l.leaveType === type && l.approvalStatus === 'pending')
      .reduce((sum, l) => sum + (l.days || 0), 0);

    summary[type] = {
      total,
      used,
      pending,
      remaining: total === null ? null : Math.max(0, total - used - pending),
    };
  }
  return summary;
}

exports.getBalances = asyncHandler(async (req, res) => {
  const year = parseInt(req.query.year, 10) || new Date().getFullYear();
  const targetEmployeeId = req.query.employeeId || req.user.employeeId;

  if (!targetEmployeeId) {
    return res.json({
      year,
      balances: Object.fromEntries(
        Object.entries(LEAVE_QUOTAS).map(([type, total]) => [
          type,
          { total, used: 0, pending: 0, remaining: total },
        ])
      ),
    });
  }

  if (
    req.query.employeeId &&
    String(req.query.employeeId) !== String(req.user.employeeId) &&
    !isAdminOrHr(req.user)
  ) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    if (!scopedIds.some((id) => String(id) === String(targetEmployeeId))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const balances = await computeEmployeeBalances(targetEmployeeId, year);
  return res.json({ year, balances });
});

exports.listLeaves = asyncHandler(async (req, res) => {
  const { status, leaveType, employeeId, departmentId } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

  const scopedIds = await getScopedEmployeeIds(req.user, departmentId);
  const filter = {};

  if (scopedIds !== null) {
    if (scopedIds.length === 0) {
      return res.json({ leaves: [], total: 0, page, totalPages: 0 });
    }
    if (employeeId) {
      if (!scopedIds.some((id) => String(id) === String(employeeId))) {
        return res.status(403).json({ message: 'Forbidden' });
      }
      filter.employeeId = employeeId;
    } else {
      filter.employeeId = { $in: scopedIds };
    }
  } else if (employeeId) {
    filter.employeeId = employeeId;
  }

  if (status) filter.approvalStatus = status;
  if (leaveType) filter.leaveType = leaveType;

  const [leaves, total] = await Promise.all([
    Leave.find(filter)
      .populate({
        path: 'employeeId',
        select: 'employeeCode name designation departmentId',
        populate: { path: 'departmentId', select: 'name' },
      })
      .populate('reviewedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Leave.countDocuments(filter),
  ]);

  return res.json({
    leaves,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

exports.createLeave = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) {
    return res.status(400).json({ message: 'No employee profile is linked to this account.' });
  }

  const { leaveType, fromDate, toDate, reason } = req.body;
  if (toDate < fromDate) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: [{ field: 'toDate', message: 'End date cannot be earlier than start date.' }],
    });
  }

  const days = calculateLeaveDays(fromDate, toDate);

  // Prevent overlapping pending or approved leave requests
  const overlapping = await Leave.findOne({
    employeeId: req.user.employeeId,
    approvalStatus: { $in: ['pending', 'approved'] },
    fromDate: { $lte: toDate },
    toDate: { $gte: fromDate },
  });

  if (overlapping) {
    return res.status(409).json({
      message: 'You already have an overlapping leave request for the selected dates.',
    });
  }

  const year = fromDate.getUTCFullYear();
  const balances = await computeEmployeeBalances(req.user.employeeId, year);
  const typeBalance = balances[leaveType];
  if (typeBalance && typeBalance.remaining !== null && days > typeBalance.remaining) {
    return res.status(400).json({
      message: `Insufficient ${leaveType} leave balance (${typeBalance.remaining} day(s) remaining).`,
    });
  }

  const leave = await Leave.create({
    employeeId: req.user.employeeId,
    leaveType,
    fromDate,
    toDate,
    days,
    reason,
    approvalStatus: 'pending',
  });

  await recordAudit({
    userId: req.user._id,
    action: 'LEAVE_APPLY',
    entityType: 'Leave',
    entityId: leave._id,
    details: { leaveType, days, fromDate, toDate },
  });

  // Notify HR managers + department manager
  const employee = await Employee.findById(req.user.employeeId).select('name departmentId');
  await notifyRoles({
    roles: ['hr_manager'],
    title: 'New leave request',
    message: `${employee?.name || req.user.name} requested ${days} day(s) of ${leaveType} leave.`,
    type: 'leave',
    link: '/leaves',
    excludeUserId: req.user._id,
  });

  if (employee?.departmentId) {
    const dept = await Department.findById(employee.departmentId).select('managerId');
    if (dept?.managerId && String(dept.managerId) !== String(req.user.employeeId)) {
      const mgr = await Employee.findById(dept.managerId).select('userId email');
      if (mgr?.userId) {
        await notifyUser({
          userId: mgr.userId,
          email: mgr.email,
          title: 'Team leave request',
          message: `${employee.name} applied for ${days} day(s) of ${leaveType} leave.`,
          type: 'leave',
          link: '/leaves',
        });
      }
    }
  }

  const populated = await Leave.findById(leave._id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.status(201).json({ leave: populated });
});

exports.reviewLeave = asyncHandler(async (req, res) => {
  const { action, rejectionReason } = req.body;
  const leave = await Leave.findById(req.params.id);
  if (!leave) {
    return res.status(404).json({ message: 'Leave request not found' });
  }

  if (leave.approvalStatus !== 'pending') {
    return res.status(400).json({ message: `Leave request is already ${leave.approvalStatus}.` });
  }

  if (!isAdminOrHr(req.user)) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    if (!scopedIds.some((id) => String(id) === String(leave.employeeId))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (req.user.employeeId && String(req.user.employeeId) === String(leave.employeeId)) {
      return res.status(403).json({ message: 'You cannot approve your own leave request.' });
    }
  }

  if (action === 'reject' && (!rejectionReason || rejectionReason.trim().length < 3)) {
    return res.status(400).json({
      message: 'Validation failed',
      errors: [{ field: 'rejectionReason', message: 'Please provide a rejection reason.' }],
    });
  }

  leave.approvalStatus = action === 'approve' ? 'approved' : 'rejected';
  leave.reviewedBy = req.user._id;
  leave.reviewedAt = new Date();
  leave.rejectionReason = action === 'reject' ? rejectionReason.trim() : '';
  await leave.save();

  await recordAudit({
    userId: req.user._id,
    action: action === 'approve' ? 'LEAVE_APPROVE' : 'LEAVE_REJECT',
    entityType: 'Leave',
    entityId: leave._id,
    details: { approvalStatus: leave.approvalStatus, rejectionReason: leave.rejectionReason },
  });

  const employee = await Employee.findById(leave.employeeId).select('userId email name');
  if (employee?.userId) {
    await notifyUser({
      userId: employee.userId,
      email: employee.email,
      title: `Leave ${leave.approvalStatus}`,
      message:
        leave.approvalStatus === 'approved'
          ? `Your ${leave.leaveType} leave (${leave.days} day(s)) has been approved.`
          : `Your ${leave.leaveType} leave (${leave.days} day(s)) was rejected: ${leave.rejectionReason}`,
      type: 'leave',
      link: '/leaves',
    });
  }

  const populated = await Leave.findById(leave._id)
    .populate({
      path: 'employeeId',
      select: 'employeeCode name designation departmentId',
      populate: { path: 'departmentId', select: 'name' },
    })
    .populate('reviewedBy', 'name role');

  return res.json({ leave: populated });
});

exports.cancelLeave = asyncHandler(async (req, res) => {
  const leave = await Leave.findById(req.params.id);
  if (!leave) {
    return res.status(404).json({ message: 'Leave request not found' });
  }

  if (!req.user.employeeId || String(leave.employeeId) !== String(req.user.employeeId)) {
    return res.status(403).json({ message: 'You can only cancel your own leave requests.' });
  }

  if (leave.approvalStatus !== 'pending') {
    return res.status(400).json({ message: 'Only pending leave requests can be cancelled.' });
  }

  leave.approvalStatus = 'cancelled';
  await leave.save();

  await recordAudit({
    userId: req.user._id,
    action: 'LEAVE_CANCEL',
    entityType: 'Leave',
    entityId: leave._id,
  });

  return res.json({ leave });
});
