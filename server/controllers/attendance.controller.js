const Attendance = require('../models/Attendance');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

function getTodayDateKey(now = new Date()) {
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isLateCheckIn(now) {
  const mins = now.getHours() * 60 + now.getMinutes();
  // Shift starts at 9:30 AM with 15 min grace (9:45 AM = 585 mins)
  return mins > 9 * 60 + 45;
}

exports.checkIn = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) {
    return res.status(400).json({ message: 'No employee profile is linked to this account.' });
  }

  const now = new Date();
  const dateKey = getTodayDateKey(now);

  const existing = await Attendance.findOne({
    employeeId: req.user.employeeId,
    date: dateKey,
  });

  if (existing) {
    return res.status(409).json({ message: 'You have already checked in today.' });
  }

  const { location, notes, verificationMethod } = req.body;
  const status = isLateCheckIn(now) ? 'late' : 'present';

  const attendance = await Attendance.create({
    employeeId: req.user.employeeId,
    date: dateKey,
    checkIn: now,
    status,
    verificationMethod: verificationMethod || 'web',
    location: location || null,
    notes: notes || '',
  });

  await recordAudit({
    userId: req.user._id,
    action: 'ATTENDANCE_CHECK_IN',
    entityType: 'Attendance',
    entityId: attendance._id,
    details: { date: dateKey, status },
  });

  const populated = await Attendance.findById(attendance._id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.status(201).json({ attendance: populated });
});

exports.checkOut = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) {
    return res.status(400).json({ message: 'No employee profile is linked to this account.' });
  }

  const now = new Date();
  const dateKey = getTodayDateKey(now);

  const attendance = await Attendance.findOne({
    employeeId: req.user.employeeId,
    date: dateKey,
  });

  if (!attendance || !attendance.checkIn) {
    return res.status(404).json({ message: 'No check-in record found for today.' });
  }

  if (attendance.checkOut) {
    return res.status(400).json({ message: 'You have already checked out today.' });
  }

  const workMinutes = Math.max(0, Math.round((now - new Date(attendance.checkIn)) / 60000));
  attendance.checkOut = now;
  attendance.workMinutes = workMinutes;
  if (workMinutes < 240) {
    attendance.status = 'half_day';
  }
  if (req.body.notes) {
    attendance.notes = attendance.notes
      ? `${attendance.notes} | ${req.body.notes}`
      : req.body.notes;
  }

  await attendance.save();

  await recordAudit({
    userId: req.user._id,
    action: 'ATTENDANCE_CHECK_OUT',
    entityType: 'Attendance',
    entityId: attendance._id,
    details: { date: dateKey, workMinutes, status: attendance.status },
  });

  const populated = await Attendance.findById(attendance._id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.json({ attendance: populated });
});

exports.listAttendance = asyncHandler(async (req, res) => {
  const { employeeId, departmentId, from, to, status } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 30, 1), 100);

  const scopedIds = await getScopedEmployeeIds(req.user, departmentId);
  const filter = {};

  if (scopedIds !== null) {
    if (scopedIds.length === 0) {
      return res.json({
        records: [],
        todayRecord: null,
        summary: { totalRecords: 0, present: 0, late: 0, halfDay: 0, totalWorkMinutes: 0 },
        total: 0,
        page,
        totalPages: 0,
      });
    }
    if (employeeId) {
      const allowed = scopedIds.some((id) => String(id) === String(employeeId));
      if (!allowed) return res.status(403).json({ message: 'Forbidden' });
      filter.employeeId = employeeId;
    } else {
      filter.employeeId = { $in: scopedIds };
    }
  } else if (employeeId) {
    filter.employeeId = employeeId;
  }

  if (status) filter.status = status;
  if (from || to) {
    filter.date = {};
    if (from) filter.date.$gte = from;
    if (to) filter.date.$lte = to;
  }

  const todayKey = getTodayDateKey();
  const [records, total, allForSummary, todayRecord] = await Promise.all([
    Attendance.find(filter)
      .populate({
        path: 'employeeId',
        select: 'employeeCode name designation departmentId',
        populate: { path: 'departmentId', select: 'name' },
      })
      .sort({ date: -1, checkIn: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Attendance.countDocuments(filter),
    Attendance.find(filter).select('status workMinutes').lean(),
    req.user.employeeId
      ? Attendance.findOne({ employeeId: req.user.employeeId, date: todayKey }).lean()
      : Promise.resolve(null),
  ]);

  const summary = allForSummary.reduce(
    (acc, item) => {
      acc.totalRecords += 1;
      if (item.status === 'present') acc.present += 1;
      if (item.status === 'late') acc.late += 1;
      if (item.status === 'half_day') acc.halfDay += 1;
      acc.totalWorkMinutes += item.workMinutes || 0;
      return acc;
    },
    { totalRecords: 0, present: 0, late: 0, halfDay: 0, totalWorkMinutes: 0 }
  );

  return res.json({
    records,
    todayRecord,
    summary,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

exports.reviewException = asyncHandler(async (req, res) => {
  const attendance = await Attendance.findById(req.params.id);
  if (!attendance) {
    return res.status(404).json({ message: 'Attendance record not found' });
  }

  if (!isAdminOrHr(req.user)) {
    const scopedIds = await getScopedEmployeeIds(req.user);
    const allowed = scopedIds.some((id) => String(id) === String(attendance.employeeId));
    if (!allowed) {
      return res.status(403).json({ message: 'Forbidden' });
    }
  }

  const { status, exceptionNote, workMinutes } = req.body;
  if (status) attendance.status = status;
  if (workMinutes !== undefined) attendance.workMinutes = workMinutes;
  attendance.exceptionNote = exceptionNote;
  attendance.reviewedBy = req.user._id;
  await attendance.save();

  await recordAudit({
    userId: req.user._id,
    action: 'ATTENDANCE_EXCEPTION_REVIEW',
    entityType: 'Attendance',
    entityId: attendance._id,
    details: { status: attendance.status, exceptionNote },
  });

  const emp = await Employee.findById(attendance.employeeId).select('userId name');
  if (emp?.userId) {
    await notifyUser({
      userId: emp.userId,
      title: 'Attendance updated',
      message: `Your attendance for ${attendance.date} was updated (${attendance.status.replace('_', ' ')}): ${exceptionNote}`,
      type: 'attendance',
      link: '/attendance',
    });
  }

  const populated = await Attendance.findById(attendance._id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.json({ attendance: populated });
});
