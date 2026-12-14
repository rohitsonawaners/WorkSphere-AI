const bcrypt = require('bcryptjs');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');
const escapeRegex = require('../utils/escapeRegex');

const ADMIN_OR_HR = new Set(['super_admin', 'hr_manager']);

async function getManagerScope(user) {
  const deptIds = [];
  if (user.employeeId) {
    const managedDepts = await Department.find({ managerId: user.employeeId, isActive: true }).select('_id');
    managedDepts.forEach((d) => deptIds.push(d._id));

    const selfEmp = await Employee.findById(user.employeeId).select('departmentId');
    if (selfEmp?.departmentId && !deptIds.some((id) => id.equals(selfEmp.departmentId))) {
      deptIds.push(selfEmp.departmentId);
    }
  }
  return deptIds;
}

function canViewEmployee(user, employee, managedDeptIds) {
  if (ADMIN_OR_HR.has(user.role)) return true;
  if (user.employeeId && employee._id.equals(user.employeeId)) return true;
  if (user.role === 'dept_manager' && employee.departmentId) {
    const deptId = employee.departmentId._id || employee.departmentId;
    return managedDeptIds.some((id) => id.equals(deptId));
  }
  return false;
}

exports.listEmployees = asyncHandler(async (req, res) => {
  const { departmentId, status, search } = req.query;
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
  const filter = {};

  if (!ADMIN_OR_HR.has(req.user.role)) {
    if (req.user.role === 'dept_manager') {
      const managedDeptIds = await getManagerScope(req.user);
      filter.$or = [
        ...(managedDeptIds.length ? [{ departmentId: { $in: managedDeptIds } }] : []),
        ...(req.user.employeeId ? [{ _id: req.user.employeeId }] : []),
      ];
      if (!filter.$or.length) {
        return res.json({ employees: [], total: 0, page, totalPages: 0 });
      }
    } else if (req.user.employeeId) {
      filter._id = req.user.employeeId;
    } else {
      return res.json({ employees: [], total: 0, page, totalPages: 0 });
    }
  }

  if (departmentId) filter.departmentId = departmentId;
  if (status) filter.status = status;
  if (search) {
    const regex = new RegExp(escapeRegex(search.trim()), 'i');
    const searchCondition = [{ name: regex }, { email: regex }, { employeeCode: regex }, { designation: regex }];
    if (filter.$or) {
      filter.$and = [{ $or: filter.$or }, { $or: searchCondition }];
      delete filter.$or;
    } else {
      filter.$or = searchCondition;
    }
  }

  const [employees, total] = await Promise.all([
    Employee.find(filter)
      .populate('departmentId', 'name')
      .populate('userId', 'name email role isActive')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Employee.countDocuments(filter),
  ]);

  return res.json({
    employees,
    total,
    page,
    totalPages: Math.ceil(total / limit),
  });
});

exports.getEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id)
    .populate('departmentId', 'name description')
    .populate('userId', 'name email role isActive');

  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  const managedDeptIds = req.user.role === 'dept_manager' ? await getManagerScope(req.user) : [];
  if (!canViewEmployee(req.user, employee, managedDeptIds)) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  return res.json({ employee });
});

exports.createEmployee = asyncHandler(async (req, res) => {
  const {
    employeeCode,
    name,
    email,
    departmentId,
    designation,
    joiningDate,
    baseSalaryPaise,
    phone,
    address,
    status,
    documents,
    createUser,
    password,
    role,
  } = req.body;

  const department = await Department.findById(departmentId);
  if (!department || !department.isActive) {
    return res.status(404).json({ message: 'Active department not found' });
  }

  if (createUser && !password) {
    return res.status(400).json({ message: 'Password is required when createUser is true' });
  }

  const employee = await Employee.create({
    employeeCode,
    name,
    email,
    departmentId,
    designation,
    joiningDate,
    baseSalaryPaise,
    phone,
    address,
    status,
    documents,
  });

  let createdUser = null;
  if (createUser) {
    const passwordHash = await bcrypt.hash(password, 10);
    createdUser = await User.create({
      name,
      email,
      passwordHash,
      role: role || 'employee',
      employeeId: employee._id,
    });
    employee.userId = createdUser._id;
    await employee.save();
  }

  await recordAudit({
    userId: req.user._id,
    action: 'EMPLOYEE_CREATE',
    entityType: 'Employee',
    entityId: employee._id,
    details: { employeeCode: employee.employeeCode, createUser: Boolean(createUser) },
  });

  const populated = await Employee.findById(employee._id)
    .populate('departmentId', 'name')
    .populate('userId', 'name email role isActive');

  return res.status(201).json({
    employee: populated,
    ...(createdUser ? { user: createdUser.toJSON() } : {}),
  });
});

exports.updateEmployee = asyncHandler(async (req, res) => {
  const employee = await Employee.findById(req.params.id);
  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  const isPrivileged = ADMIN_OR_HR.has(req.user.role);
  const isSelf = req.user.employeeId && employee._id.equals(req.user.employeeId);

  if (!isPrivileged && !isSelf) {
    return res.status(403).json({ message: 'Forbidden' });
  }

  let updates = req.body;
  if (!isPrivileged) {
    // Non-HR users may only update their own contact details
    const allowedKeys = new Set(['phone', 'address']);
    const incomingKeys = Object.keys(updates);
    if (incomingKeys.some((k) => !allowedKeys.has(k))) {
      return res.status(403).json({
        message: 'Employees may only update their own phone and address',
      });
    }
    updates = {
      ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
      ...(updates.address !== undefined ? { address: updates.address } : {}),
    };
  }

  if (updates.departmentId) {
    const dept = await Department.findById(updates.departmentId);
    if (!dept || !dept.isActive) {
      return res.status(404).json({ message: 'Active department not found' });
    }
  }

  Object.assign(employee, updates);
  await employee.save();

  await recordAudit({
    userId: req.user._id,
    action: 'EMPLOYEE_UPDATE',
    entityType: 'Employee',
    entityId: employee._id,
    details: updates,
  });

  const populated = await Employee.findById(employee._id)
    .populate('departmentId', 'name')
    .populate('userId', 'name email role isActive');

  return res.json({ employee: populated });
});

exports.deactivateEmployee = asyncHandler(async (req, res) => {
  const { exitDate, exitReason } = req.body || {};
  const employee = await Employee.findById(req.params.id);

  if (!employee) {
    return res.status(404).json({ message: 'Employee not found' });
  }

  employee.status = 'exited';
  employee.isActive = false;
  employee.exitDate = exitDate ? new Date(exitDate) : new Date();
  if (exitReason) employee.exitReason = exitReason;
  await employee.save();

  if (employee.userId) {
    await User.findByIdAndUpdate(employee.userId, { isActive: false });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'EMPLOYEE_DEACTIVATE',
    entityType: 'Employee',
    entityId: employee._id,
    details: { exitDate: employee.exitDate, exitReason: employee.exitReason },
  });

  return res.json({ message: 'Employee deactivated', employee });
});
