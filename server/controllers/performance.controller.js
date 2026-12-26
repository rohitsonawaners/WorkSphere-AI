const Performance = require('../models/Performance');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

const POPULATE_EMPLOYEE = {
  path: 'employeeId',
  select: 'employeeCode name designation departmentId',
  populate: { path: 'departmentId', select: 'name' },
};

exports.listPerformances = asyncHandler(async (req, res) => {
  const { employeeId, reviewPeriod, status, departmentId } = req.query;
  const scopedIds = await getScopedEmployeeIds(req.user, departmentId);
  const filter = {};

  if (scopedIds !== null) {
    if (scopedIds.length === 0) {
      return res.json({ performances: [] });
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

  if (reviewPeriod) filter.reviewPeriod = reviewPeriod;
  if (status) filter.status = status;

  const performances = await Performance.find(filter)
    .populate(POPULATE_EMPLOYEE)
    .populate('reviewerId', 'name role')
    .sort({ updatedAt: -1 });

  return res.json({ performances });
});

exports.createPerformance = asyncHandler(async (req, res) => {
  const { employeeId, reviewPeriod, goals, rating, feedback, selfSummary, status } = req.body;

  const employee = await Employee.findById(employeeId).select('userId email name departmentId');
  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  if (!isAdminOrHr(req.user)) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    if (!scopedIds.some((id) => String(id) === String(employeeId))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (req.user.employeeId && String(req.user.employeeId) === String(employeeId)) {
      return res.status(403).json({ message: 'You cannot create a performance rating for yourself.' });
    }
  }

  const performance = await Performance.create({
    employeeId,
    reviewPeriod,
    goals: goals || [],
    rating: rating ?? null,
    feedback: feedback || '',
    selfSummary: selfSummary || '',
    reviewerId: req.user._id,
    status: status || 'draft',
  });

  await recordAudit({
    userId: req.user._id,
    action: 'PERFORMANCE_CREATE',
    entityType: 'Performance',
    entityId: performance._id,
    details: { employeeId, reviewPeriod },
  });

  if (employee.userId) {
    await notifyUser({
      userId: employee.userId,
      email: employee.email,
      title: 'Performance review opened',
      message: `A performance review for ${reviewPeriod} has been created for you.`,
      type: 'hr',
      link: '/performance',
    });
  }

  const populated = await Performance.findById(performance._id)
    .populate(POPULATE_EMPLOYEE)
    .populate('reviewerId', 'name role');

  return res.status(201).json({ performance: populated });
});

exports.updatePerformance = asyncHandler(async (req, res) => {
  const performance = await Performance.findById(req.params.id);
  if (!performance) {
    return res.status(404).json({ message: 'Performance review not found' });
  }

  const isPrivileged = isAdminOrHr(req.user);
  const isOwner =
    req.user.employeeId && String(performance.employeeId) === String(req.user.employeeId);

  let isManagerOfEmployee = false;
  if (req.user.role === 'dept_manager' && !isOwner) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    isManagerOfEmployee = scopedIds.some((id) => String(id) === String(performance.employeeId));
  }

  if (!isPrivileged && !isManagerOfEmployee && !isOwner) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const incoming = req.body;
  if (!isPrivileged && !isManagerOfEmployee) {
    // Employee updating own review: allow only selfSummary and goals progress
    const allowed = new Set(['selfSummary', 'goals']);
    if (Object.keys(incoming).some((k) => !allowed.has(k))) {
      return res.status(403).json({
        message: 'Employees may only update their self-summary and goal status.',
      });
    }
    if (incoming.selfSummary !== undefined) performance.selfSummary = incoming.selfSummary;
    if (incoming.goals !== undefined) performance.goals = incoming.goals;
  } else {
    Object.assign(performance, incoming);
    performance.reviewerId = req.user._id;
  }

  await performance.save();

  await recordAudit({
    userId: req.user._id,
    action: 'PERFORMANCE_UPDATE',
    entityType: 'Performance',
    entityId: performance._id,
    details: { status: performance.status, rating: performance.rating },
  });

  if ((isPrivileged || isManagerOfEmployee) && performance.status === 'completed') {
    const emp = await Employee.findById(performance.employeeId).select('userId email');
    if (emp?.userId) {
      await notifyUser({
        userId: emp.userId,
        email: emp.email,
        title: 'Performance review completed',
        message: `Your ${performance.reviewPeriod} performance review has been finalized.`,
        type: 'hr',
        link: '/performance',
      });
    }
  }

  const populated = await Performance.findById(performance._id)
    .populate(POPULATE_EMPLOYEE)
    .populate('reviewerId', 'name role');

  return res.json({ performance: populated });
});

exports.deletePerformance = asyncHandler(async (req, res) => {
  const deleted = await Performance.findByIdAndDelete(req.params.id);
  if (!deleted) {
    return res.status(404).json({ message: 'Performance review not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'PERFORMANCE_DELETE',
    entityType: 'Performance',
    entityId: deleted._id,
  });

  return res.json({ message: 'Performance review deleted' });
});
