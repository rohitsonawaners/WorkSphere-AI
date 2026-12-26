const Employee = require('../models/Employee');
const Department = require('../models/Department');
const User = require('../models/User');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Task = require('../models/Task');
const Performance = require('../models/Performance');
const Application = require('../models/Application');
const asyncHandler = require('../utils/asyncHandler');
const { getScopedEmployeeIds, isAdminOrHr } = require('../utils/scopeHelper');

function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  // Prevent CSV spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const lines = [headers.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCsvCell).join(','));
  }
  return lines.join('\r\n');
}

exports.getOverview = asyncHandler(async (req, res) => {
  const adminOrHr = isAdminOrHr(req.user);

  if (!adminOrHr) {
    let deptIds = [];
    if (req.user.role === 'dept_manager' && req.user.employeeId) {
      const managed = await Department.find({ managerId: req.user.employeeId, isActive: true }).select('_id');
      deptIds = managed.map((d) => d._id);
      const selfEmp = await Employee.findById(req.user.employeeId).select('departmentId');
      if (selfEmp?.departmentId && !deptIds.some((id) => id.equals(selfEmp.departmentId))) {
        deptIds.push(selfEmp.departmentId);
      }
    }

    const teamFilter =
      req.user.role === 'dept_manager'
        ? { departmentId: { $in: deptIds }, isActive: true }
        : req.user.employeeId
          ? { _id: req.user.employeeId }
          : { _id: null };

    const [teamCount, departmentsCount, recentEmployees] = await Promise.all([
      Employee.countDocuments(teamFilter),
      Department.countDocuments({ isActive: true }),
      Employee.find(teamFilter)
        .select('employeeCode name email designation status joiningDate departmentId')
        .populate('departmentId', 'name')
        .sort({ createdAt: -1 })
        .limit(5),
    ]);

    return res.json({
      stats: {
        totalEmployees: teamCount,
        activeEmployees: teamCount,
        exitedEmployees: 0,
        totalDepartments: departmentsCount,
      },
      departmentBreakdown: [],
      recentEmployees,
    });
  }

  const [
    totalEmployees,
    activeEmployees,
    exitedEmployees,
    totalDepartments,
    totalUsers,
    deptAgg,
    recentEmployees,
  ] = await Promise.all([
    Employee.countDocuments(),
    Employee.countDocuments({ isActive: true, status: { $ne: 'exited' } }),
    Employee.countDocuments({ status: 'exited' }),
    Department.countDocuments({ isActive: true }),
    req.user.role === 'super_admin' ? User.countDocuments() : Promise.resolve(undefined),
    Employee.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
      {
        $lookup: {
          from: 'departments',
          localField: '_id',
          foreignField: '_id',
          as: 'dept',
        },
      },
      { $unwind: { path: '$dept', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          departmentId: '$_id',
          name: { $ifNull: ['$dept.name', 'Unassigned'] },
          count: 1,
          _id: 0,
        },
      },
      { $sort: { count: -1 } },
    ]),
    Employee.find()
      .select('employeeCode name email designation status joiningDate departmentId')
      .populate('departmentId', 'name')
      .sort({ createdAt: -1 })
      .limit(5),
  ]);

  return res.json({
    stats: {
      totalEmployees,
      activeEmployees,
      exitedEmployees,
      totalDepartments,
      ...(totalUsers !== undefined ? { totalUsers } : {}),
    },
    departmentBreakdown: deptAgg,
    recentEmployees,
  });
});

exports.getAnalytics = asyncHandler(async (req, res) => {
  const adminOrHr = isAdminOrHr(req.user);
  const scopedIds = await getScopedEmployeeIds(req.user);

  const empMatch =
    scopedIds === null ? {} : { employeeId: { $in: scopedIds } };
  const taskMatch =
    scopedIds === null
      ? {}
      : { $or: [{ assignedTo: { $in: scopedIds } }, { assignedBy: req.user._id }] };

  const [
    attendanceAgg,
    leaveAgg,
    payrollAgg,
    taskAgg,
    perfAgg,
    recruitmentAgg,
  ] = await Promise.all([
    Attendance.aggregate([
      { $match: empMatch },
      { $group: { _id: '$status', count: { $sum: 1 }, totalMinutes: { $sum: '$workMinutes' } } },
    ]),
    Leave.aggregate([
      { $match: empMatch },
      {
        $group: {
          _id: { leaveType: '$leaveType', approvalStatus: '$approvalStatus' },
          count: { $sum: 1 },
          days: { $sum: '$days' },
        },
      },
    ]),
    adminOrHr
      ? Payroll.aggregate([
          {
            $group: {
              _id: '$period',
              grossPaise: { $sum: { $add: ['$basicSalary', '$allowances'] } },
              deductionsPaise: { $sum: '$deductions' },
              netPaise: { $sum: '$netSalary' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $limit: 12 },
        ])
      : Promise.resolve([]),
    Task.aggregate([
      { $match: taskMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Performance.aggregate([
      { $match: empMatch },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgRating: { $avg: '$rating' },
        },
      },
    ]),
    adminOrHr
      ? Application.aggregate([
          { $group: { _id: '$stage', count: { $sum: 1 } } },
        ])
      : Promise.resolve([]),
  ]);

  const attendanceSummary = attendanceAgg.map((item) => ({
    status: item._id || 'unknown',
    count: item.count,
    hours: Math.round((item.totalMinutes || 0) / 60),
  }));

  const leaveByTypeMap = new Map();
  for (const row of leaveAgg) {
    const type = row._id?.leaveType || 'other';
    if (!leaveByTypeMap.has(type)) {
      leaveByTypeMap.set(type, { leaveType: type, pending: 0, approved: 0, rejected: 0, days: 0 });
    }
    const entry = leaveByTypeMap.get(type);
    const st = row._id?.approvalStatus;
    if (st === 'pending') entry.pending += row.count;
    if (st === 'approved') {
      entry.approved += row.count;
      entry.days += row.days || 0;
    }
    if (st === 'rejected') entry.rejected += row.count;
  }

  const payrollTrend = payrollAgg.map((p) => ({
    period: p._id,
    grossRupees: Math.round((p.grossPaise || 0) / 100),
    netRupees: Math.round((p.netPaise || 0) / 100),
    deductionsRupees: Math.round((p.deductionsPaise || 0) / 100),
    count: p.count,
  }));

  const taskSummary = { todo: 0, in_progress: 0, review: 0, completed: 0 };
  for (const row of taskAgg) {
    if (taskSummary[row._id] !== undefined) {
      taskSummary[row._id] = row.count;
    }
  }

  const totalPerfCount = perfAgg.reduce((sum, r) => sum + r.count, 0);
  const completedPerf = perfAgg.find((r) => r._id === 'completed');
  const performanceSummary = {
    totalReviews: totalPerfCount,
    completedReviews: completedPerf?.count || 0,
    averageRating: completedPerf?.avgRating ? Number(completedPerf.avgRating.toFixed(2)) : null,
  };

  const recruitmentFunnel = recruitmentAgg.map((r) => ({
    stage: r._id,
    count: r.count,
  }));

  return res.json({
    attendanceSummary,
    leaveByType: Array.from(leaveByTypeMap.values()),
    payrollTrend,
    taskSummary,
    performanceSummary,
    recruitmentFunnel,
  });
});

exports.exportReportCsv = asyncHandler(async (req, res) => {
  const { type = 'employees' } = req.query;
  const adminOrHr = isAdminOrHr(req.user);
  const scopedIds = await getScopedEmployeeIds(req.user);

  let csv = '';
  let filename = `worksphere-${type}.csv`;

  if (type === 'employees') {
    const filter = scopedIds === null ? {} : { _id: { $in: scopedIds } };
    const rows = await Employee.find(filter)
      .populate('departmentId', 'name')
      .sort({ employeeCode: 1 })
      .lean();
    csv = toCsv(
      ['Employee Code', 'Name', 'Email', 'Department', 'Designation', 'Status', 'Joining Date'],
      rows.map((e) => [
        e.employeeCode,
        e.name,
        e.email,
        e.departmentId?.name || '',
        e.designation,
        e.status,
        e.joiningDate ? new Date(e.joiningDate).toISOString().slice(0, 10) : '',
      ])
    );
  } else if (type === 'attendance') {
    const filter = scopedIds === null ? {} : { employeeId: { $in: scopedIds } };
    const rows = await Attendance.find(filter)
      .populate('employeeId', 'employeeCode name')
      .sort({ date: -1 })
      .limit(1000)
      .lean();
    csv = toCsv(
      ['Date', 'Employee Code', 'Name', 'Status', 'Work Minutes', 'Method'],
      rows.map((a) => [
        a.date,
        a.employeeId?.employeeCode || '',
        a.employeeId?.name || '',
        a.status,
        a.workMinutes || 0,
        a.verificationMethod || 'web',
      ])
    );
  } else if (type === 'leaves') {
    const filter = scopedIds === null ? {} : { employeeId: { $in: scopedIds } };
    const rows = await Leave.find(filter)
      .populate('employeeId', 'employeeCode name')
      .sort({ createdAt: -1 })
      .limit(1000)
      .lean();
    csv = toCsv(
      ['Employee Code', 'Name', 'Type', 'From Date', 'To Date', 'Days', 'Status'],
      rows.map((l) => [
        l.employeeId?.employeeCode || '',
        l.employeeId?.name || '',
        l.leaveType,
        l.fromDate ? new Date(l.fromDate).toISOString().slice(0, 10) : '',
        l.toDate ? new Date(l.toDate).toISOString().slice(0, 10) : '',
        l.days,
        l.approvalStatus,
      ])
    );
  } else if (type === 'payroll') {
    if (!adminOrHr) {
      return res.status(403).json({ message: 'Forbidden' });
    }
    const rows = await Payroll.find()
      .populate('employeeId', 'employeeCode name')
      .sort({ period: -1 })
      .limit(1000)
      .lean();
    csv = toCsv(
      ['Period', 'Employee Code', 'Name', 'Basic (INR)', 'Allowances (INR)', 'Deductions (INR)', 'Net Salary (INR)', 'Status'],
      rows.map((p) => [
        p.period,
        p.employeeId?.employeeCode || '',
        p.employeeId?.name || '',
        ((p.basicSalary || 0) / 100).toFixed(2),
        ((p.allowances || 0) / 100).toFixed(2),
        ((p.deductions || 0) / 100).toFixed(2),
        ((p.netSalary || 0) / 100).toFixed(2),
        p.status,
      ])
    );
  } else {
    return res.status(400).json({ message: 'Invalid export type. Use employees, attendance, leaves, or payroll.' });
  }

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
});
