const fs = require('node:fs/promises');
const Conversation = require('../models/Conversation');
const Employee = require('../models/Employee');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Task = require('../models/Task');
const Performance = require('../models/Performance');
const Application = require('../models/Application');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const aiService = require('../services/aiService');
const { resolveLocalResumePath } = require('../services/storageService');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

const LEAVE_QUOTAS = { casual: 12, sick: 8, earned: 15, unpaid: null };

function getTodayDateKey(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

async function buildOwnHrContext(user) {
  const year = new Date().getFullYear();
  if (!user.employeeId) {
    return { year, employee: null, leaveBalances: {}, todayAttendance: null, latestPayroll: null, openTasks: [] };
  }

  const yearStart = new Date(Date.UTC(year, 0, 1));
  const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59));
  const todayKey = getTodayDateKey();

  const [emp, leaves, attendanceList, latestPayroll, openTasks] = await Promise.all([
    Employee.findById(user.employeeId)
      .select('employeeCode name designation departmentId')
      .populate('departmentId', 'name')
      .lean(),
    Leave.find({
      employeeId: user.employeeId,
      approvalStatus: { $in: ['approved', 'pending'] },
      fromDate: { $gte: yearStart, $lte: yearEnd },
    })
      .select('leaveType days approvalStatus')
      .lean(),
    Attendance.find({ employeeId: user.employeeId })
      .sort({ date: -1 })
      .limit(30)
      .select('date status workMinutes checkIn checkOut')
      .lean(),
    Payroll.findOne({ employeeId: user.employeeId })
      .sort({ period: -1 })
      .select('period status netSalary')
      .lean(),
    Task.find({
      assignedTo: user.employeeId,
      status: { $ne: 'completed' },
    })
      .sort({ deadline: 1 })
      .limit(10)
      .select('title status deadline priority')
      .lean(),
  ]);

  const leaveBalances = {};
  for (const [type, total] of Object.entries(LEAVE_QUOTAS)) {
    const used = leaves
      .filter((l) => l.leaveType === type && l.approvalStatus === 'approved')
      .reduce((s, l) => s + (l.days || 0), 0);
    const pending = leaves
      .filter((l) => l.leaveType === type && l.approvalStatus === 'pending')
      .reduce((s, l) => s + (l.days || 0), 0);
    leaveBalances[type] = {
      total,
      used,
      pending,
      remaining: total === null ? null : Math.max(0, total - used - pending),
    };
  }

  const todayAttendance = attendanceList.find((a) => a.date === todayKey) || null;
  const attendanceCounts = attendanceList.reduce(
    (acc, a) => {
      acc.total += 1;
      if (a.status === 'present') acc.present += 1;
      if (a.status === 'late') acc.late += 1;
      if (a.status === 'half_day') acc.halfDay += 1;
      return acc;
    },
    { total: 0, present: 0, late: 0, halfDay: 0 }
  );

  return {
    year,
    employee: emp
      ? {
          employeeCode: emp.employeeCode,
          name: emp.name,
          designation: emp.designation,
          departmentName: emp.departmentId?.name || '',
        }
      : null,
    leaveBalances,
    todayAttendance,
    attendanceCounts,
    latestPayroll,
    openTasks,
  };
}

exports.getConversations = asyncHandler(async (req, res) => {
  const conv = await Conversation.findOne({ userId: req.user._id }).lean();
  return res.json({ messages: conv?.messages || [] });
});

exports.clearConversations = asyncHandler(async (req, res) => {
  await Conversation.findOneAndUpdate(
    { userId: req.user._id },
    { $set: { messages: [] } },
    { upsert: true }
  );
  return res.json({ message: 'Conversation history cleared.' });
});

exports.chat = asyncHandler(async (req, res) => {
  const { message } = req.body;
  const context = await buildOwnHrContext(req.user);
  const result = await aiService.answerHrQuestion({
    user: req.user,
    context,
    message,
  });

  await Conversation.findOneAndUpdate(
    { userId: req.user._id },
    {
      $push: {
        messages: {
          $each: [
            { role: 'user', content: message, createdAt: new Date() },
            {
              role: 'assistant',
              content: result.reply,
              sources: result.sources || [],
              createdAt: new Date(),
            },
          ],
          $slice: -50,
        },
      },
    },
    { upsert: true, new: true }
  );

  await recordAudit({
    userId: req.user._id,
    action: 'AI_CHAT',
    entityType: 'Conversation',
    details: { sources: result.sources, mode: result.mode },
  });

  return res.json(result);
});

async function extractReadableResumeText(fileKey) {
  const localPath = resolveLocalResumePath(fileKey);
  if (!localPath) return '';
  try {
    const buf = await fs.readFile(localPath);
    const matches = buf.toString('latin1').match(/[A-Za-z0-9.+/#-]{2,}/g) || [];
    return matches.slice(0, 1200).join(' ');
  } catch {
    return '';
  }
}

exports.analyzeResume = asyncHandler(async (req, res) => {
  const { applicationId, resumeText } = req.body;
  const application = await Application.findById(applicationId).populate({
    path: 'jobId',
    select: 'title description requiredSkills departmentId',
  });

  if (!application || !application.jobId) {
    return res.status(404).json({ message: 'Candidate application or job not found' });
  }

  let resolvedText = resumeText || '';
  if (!resolvedText && application.resumeFileKey) {
    resolvedText = await extractReadableResumeText(application.resumeFileKey);
  }

  const analysis = await aiService.analyzeResume({
    job: application.jobId,
    candidateName: application.candidateName,
    resumeText: resolvedText,
    coverNote: application.coverNote || '',
  });

  application.extractedSkills = analysis.extractedSkills;
  application.matchSummary = `${analysis.rationale} (${analysis.advisoryNote})`;
  await application.save();

  await recordAudit({
    userId: req.user._id,
    action: 'AI_RESUME_ANALYZE',
    entityType: 'Application',
    entityId: application._id,
    details: { matchedCount: analysis.matchedSkills.length, mode: analysis.mode },
  });

  return res.json({
    analysis,
    application,
    mode: analysis.mode,
  });
});

exports.reportSummary = asyncHandler(async (req, res) => {
  const { focus } = req.body;
  const adminOrHr = isAdminOrHr(req.user);
  const scopedIds = await getScopedEmployeeIds(req.user);

  const empMatch = scopedIds === null ? {} : { employeeId: { $in: scopedIds } };
  const taskMatch =
    scopedIds === null
      ? {}
      : { $or: [{ assignedTo: { $in: scopedIds } }, { assignedBy: req.user._id }] };

  const [attendanceAgg, leaveAgg, payrollAgg, taskAgg, perfAgg] = await Promise.all([
    Attendance.aggregate([
      { $match: empMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Leave.aggregate([
      { $match: empMatch },
      { $group: { _id: { leaveType: '$leaveType', approvalStatus: '$approvalStatus' }, count: { $sum: 1 }, days: { $sum: '$days' } } },
    ]),
    adminOrHr
      ? Payroll.aggregate([
          {
            $group: {
              _id: '$period',
              netPaise: { $sum: '$netSalary' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 6 },
        ])
      : Promise.resolve([]),
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Performance.aggregate([
      { $match: empMatch },
      { $group: { _id: '$status', count: { $sum: 1 }, avgRating: { $avg: '$rating' } } },
    ]),
  ]);

  const leaveMap = new Map();
  for (const row of leaveAgg) {
    const t = row._id?.leaveType || 'other';
    if (!leaveMap.has(t)) leaveMap.set(t, { leaveType: t, approved: 0, pending: 0, rejected: 0 });
    const entry = leaveMap.get(t);
    if (row._id?.approvalStatus === 'approved') entry.approved += row.count;
    if (row._id?.approvalStatus === 'pending') entry.pending += row.count;
    if (row._id?.approvalStatus === 'rejected') entry.rejected += row.count;
  }

  const taskSummary = { todo: 0, in_progress: 0, review: 0, completed: 0 };
  for (const row of taskAgg) {
    if (taskSummary[row._id] !== undefined) taskSummary[row._id] = row.count;
  }

  const completedPerf = perfAgg.find((r) => r._id === 'completed');
  const analytics = {
    attendanceSummary: attendanceAgg.map((a) => ({ status: a._id, count: a.count })),
    leaveByType: Array.from(leaveMap.values()),
    payrollTrend: payrollAgg.map((p) => ({
      period: p._id,
      netRupees: Math.round((p.netPaise || 0) / 100),
      count: p.count,
    })),
    taskSummary,
    performanceSummary: {
      completedReviews: completedPerf?.count || 0,
      averageRating: completedPerf?.avgRating ? Number(completedPerf.avgRating.toFixed(2)) : null,
    },
  };

  const result = await aiService.summarizeReport({ analytics, focus });

  await recordAudit({
    userId: req.user._id,
    action: 'AI_REPORT_SUMMARY',
    entityType: 'Report',
    details: { focus, mode: result.mode },
  });

  return res.json(result);
});

exports.feedbackDraft = asyncHandler(async (req, res) => {
  const { performanceId, tone } = req.body;
  const performance = await Performance.findById(performanceId).populate('employeeId', 'name');
  if (!performance) {
    return res.status(404).json({ message: 'Performance review not found' });
  }

  const empId = performance.employeeId?._id || performance.employeeId;
  if (!isAdminOrHr(req.user)) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    if (!scopedIds.some((id) => String(id) === String(empId))) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    if (req.user.employeeId && String(req.user.employeeId) === String(empId)) {
      return res.status(403).json({ message: 'You cannot generate manager feedback for yourself.' });
    }
  }

  const tasks = await Task.find({ assignedTo: empId })
    .select('title status progress')
    .sort({ updatedAt: -1 })
    .limit(20)
    .lean();

  const result = await aiService.draftPerformanceFeedback({
    employeeName: performance.employeeId?.name || 'Employee',
    reviewPeriod: performance.reviewPeriod,
    goals: performance.goals || [],
    selfSummary: performance.selfSummary || '',
    tasks,
    tone,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'AI_FEEDBACK_DRAFT',
    entityType: 'Performance',
    entityId: performance._id,
    details: { tone, mode: result.mode },
  });

  return res.json(result);
});
