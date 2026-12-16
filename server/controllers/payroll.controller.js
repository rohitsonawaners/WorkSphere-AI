const Payroll = require('../models/Payroll');
const SalaryStructure = require('../models/SalaryStructure');
const Employee = require('../models/Employee');
const Leave = require('../models/Leave');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const { notifyUser } = require('../services/notificationService');
const { isAdminOrHr } = require('../utils/scopeHelper');
const {
  buildDefaultComponents,
  calculatePayrollBreakdown,
  generatePayslipPdf,
  getDaysInMonth,
} = require('../services/payrollService');

function countUnpaidLeaveDaysInPeriod(leaves, periodStart, periodEnd) {
  let total = 0;
  for (const leave of leaves) {
    const start = leave.fromDate > periodStart ? leave.fromDate : periodStart;
    const end = leave.toDate < periodEnd ? leave.toDate : periodEnd;
    if (end >= start) {
      const sUtc = Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate());
      const eUtc = Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate());
      total += Math.round((eUtc - sUtc) / 86400000) + 1;
    }
  }
  return total;
}

exports.listStructures = asyncHandler(async (req, res) => {
  const structures = await SalaryStructure.find()
    .populate({
      path: 'employeeId',
      select: 'employeeCode name designation departmentId baseSalaryPaise status',
      populate: { path: 'departmentId', select: 'name' },
    })
    .sort({ updatedAt: -1 });

  return res.json({ structures });
});

exports.upsertStructure = asyncHandler(async (req, res) => {
  const { employeeId } = req.params;
  const employee = await Employee.findById(employeeId);
  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  const structure = await SalaryStructure.findOneAndUpdate(
    { employeeId },
    { ...req.body, employeeId },
    { new: true, upsert: true, runValidators: true }
  ).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId baseSalaryPaise status',
    populate: { path: 'departmentId', select: 'name' },
  });

  employee.salaryStructureId = structure._id;
  employee.baseSalaryPaise = req.body.basicPaise;
  await employee.save();

  await recordAudit({
    userId: req.user._id,
    action: 'SALARY_STRUCTURE_UPSERT',
    entityType: 'SalaryStructure',
    entityId: structure._id,
    details: { employeeId, basicPaise: req.body.basicPaise },
  });

  return res.json({ structure });
});

exports.generatePayroll = asyncHandler(async (req, res) => {
  const { period, employeeId } = req.body;
  const daysInMonth = getDaysInMonth(period);
  const [year, month] = period.split('-').map(Number);
  const periodStart = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0));
  const periodEnd = new Date(Date.UTC(year, month, 0, 23, 59, 59));

  const employeeFilter = employeeId
    ? { _id: employeeId, isActive: true }
    : { isActive: true, status: { $ne: 'exited' } };

  const employees = await Employee.find(employeeFilter).select(
    '_id name email userId employeeCode baseSalaryPaise'
  );

  if (employees.length === 0) {
    return res.status(404).json({ message: 'No active employees found for payroll generation.' });
  }

  const employeeIds = employees.map((e) => e._id);
  const [structures, unpaidLeaves, existingPayrolls] = await Promise.all([
    SalaryStructure.find({ employeeId: { $in: employeeIds } }).lean(),
    Leave.find({
      employeeId: { $in: employeeIds },
      leaveType: 'unpaid',
      approvalStatus: 'approved',
      fromDate: { $lte: periodEnd },
      toDate: { $gte: periodStart },
    }).lean(),
    Payroll.find({ employeeId: { $in: employeeIds }, period }).lean(),
  ]);

  const structureMap = new Map(structures.map((s) => [String(s.employeeId), s]));
  const existingMap = new Map(existingPayrolls.map((p) => [String(p.employeeId), p]));

  const generated = [];
  for (const emp of employees) {
    const existing = existingMap.get(String(emp._id));
    if (existing && existing.status === 'paid') {
      continue;
    }

    const components =
      structureMap.get(String(emp._id)) || buildDefaultComponents(emp.baseSalaryPaise);
    const empUnpaidLeaves = unpaidLeaves.filter(
      (l) => String(l.employeeId) === String(emp._id)
    );
    const unpaidLeaveDays = countUnpaidLeaveDaysInPeriod(
      empUnpaidLeaves,
      periodStart,
      periodEnd
    );

    const calc = calculatePayrollBreakdown(components, unpaidLeaveDays, daysInMonth);

    const doc = await Payroll.findOneAndUpdate(
      { employeeId: emp._id, period },
      {
        employeeId: emp._id,
        period,
        basicSalary: calc.basicSalary,
        allowances: calc.allowances,
        deductions: calc.deductions,
        netSalary: calc.netSalary,
        breakdown: calc.breakdown,
        status: 'processed',
        generatedBy: req.user._id,
      },
      { new: true, upsert: true, runValidators: true }
    ).populate({
      path: 'employeeId',
      select: 'employeeCode name designation departmentId email',
      populate: { path: 'departmentId', select: 'name' },
    });

    generated.push(doc);

    if (emp.userId) {
      await notifyUser({
        userId: emp.userId,
        email: emp.email,
        title: 'Payslip available',
        message: `Your salary payslip for ${period} has been processed.`,
        type: 'hr',
        link: '/payroll',
      });
    }
  }

  await recordAudit({
    userId: req.user._id,
    action: 'PAYROLL_GENERATE',
    entityType: 'Payroll',
    details: { period, generatedCount: generated.length },
  });

  return res.status(201).json({
    generatedCount: generated.length,
    payrolls: generated,
  });
});

exports.listPayrolls = asyncHandler(async (req, res) => {
  const { period, status, employeeId } = req.query;
  const filter = {};

  if (!isAdminOrHr(req.user)) {
    if (!req.user.employeeId) {
      return res.json({
        payrolls: [],
        summary: { count: 0, totalGrossPaise: 0, totalDeductionsPaise: 0, totalNetPaise: 0 },
      });
    }
    filter.employeeId = req.user.employeeId;
  } else if (employeeId) {
    filter.employeeId = employeeId;
  }

  if (period) filter.period = period;
  if (status) filter.status = status;

  const payrolls = await Payroll.find(filter)
    .populate({
      path: 'employeeId',
      select: 'employeeCode name designation departmentId',
      populate: { path: 'departmentId', select: 'name' },
    })
    .sort({ period: -1, createdAt: -1 });

  const summary = payrolls.reduce(
    (acc, p) => {
      acc.count += 1;
      acc.totalGrossPaise += (p.basicSalary || 0) + (p.allowances || 0);
      acc.totalDeductionsPaise += p.deductions || 0;
      acc.totalNetPaise += p.netSalary || 0;
      return acc;
    },
    { count: 0, totalGrossPaise: 0, totalDeductionsPaise: 0, totalNetPaise: 0 }
  );

  return res.json({ payrolls, summary });
});

function canAccessPayroll(user, payroll) {
  if (isAdminOrHr(user)) return true;
  const ownerId = payroll.employeeId?._id || payroll.employeeId;
  return Boolean(user.employeeId && String(ownerId) === String(user.employeeId));
}

exports.getPayroll = asyncHandler(async (req, res) => {
  const payroll = await Payroll.findById(req.params.id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId email',
    populate: { path: 'departmentId', select: 'name' },
  });

  if (!payroll) {
    return res.status(404).json({ message: 'Payroll record not found' });
  }

  if (!canAccessPayroll(req.user, payroll)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  return res.json({ payroll });
});

exports.updatePayrollStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const payroll = await Payroll.findById(req.params.id);
  if (!payroll) {
    return res.status(404).json({ message: 'Payroll record not found' });
  }

  payroll.status = status;
  if (status === 'paid' && !payroll.paidAt) {
    payroll.paidAt = new Date();
  }
  await payroll.save();

  await recordAudit({
    userId: req.user._id,
    action: 'PAYROLL_STATUS_UPDATE',
    entityType: 'Payroll',
    entityId: payroll._id,
    details: { period: payroll.period, status },
  });

  if (status === 'paid') {
    const emp = await Employee.findById(payroll.employeeId).select('userId email');
    if (emp?.userId) {
      await notifyUser({
        userId: emp.userId,
        email: emp.email,
        title: 'Salary marked paid',
        message: `Your salary for ${payroll.period} has been marked as paid.`,
        type: 'hr',
        link: '/payroll',
      });
    }
  }

  const populated = await Payroll.findById(payroll._id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId',
    populate: { path: 'departmentId', select: 'name' },
  });

  return res.json({ payroll: populated });
});

exports.downloadPayslip = asyncHandler(async (req, res) => {
  const payroll = await Payroll.findById(req.params.id).populate({
    path: 'employeeId',
    select: 'employeeCode name designation departmentId email',
    populate: { path: 'departmentId', select: 'name' },
  });

  if (!payroll) {
    return res.status(404).json({ message: 'Payroll record not found' });
  }

  if (!canAccessPayroll(req.user, payroll)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  const pdfBuffer = await generatePayslipPdf(payroll, payroll.employeeId);
  const code = payroll.employeeId?.employeeCode || payroll._id;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="payslip-${code}-${payroll.period}.pdf"`
  );
  return res.send(pdfBuffer);
});
