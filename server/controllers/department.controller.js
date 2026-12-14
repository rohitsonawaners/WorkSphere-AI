const Department = require('../models/Department');
const Employee = require('../models/Employee');
const asyncHandler = require('../utils/asyncHandler');
const { recordAudit } = require('../services/auditService');

exports.listDepartments = asyncHandler(async (req, res) => {
  const includeInactive = req.query.includeInactive === 'true';
  const filter = includeInactive ? {} : { isActive: true };

  const [departments, counts] = await Promise.all([
    Department.find(filter)
      .populate('managerId', 'employeeCode name designation email')
      .sort({ name: 1 })
      .lean(),
    Employee.aggregate([
      { $match: { isActive: true } },
      { $group: { _id: '$departmentId', count: { $sum: 1 } } },
    ]),
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.count]));
  const enriched = departments.map((dept) => ({
    ...dept,
    employeeCount: countMap.get(String(dept._id)) || 0,
  }));

  return res.json({ departments: enriched });
});

exports.getDepartment = asyncHandler(async (req, res) => {
  const department = await Department.findById(req.params.id)
    .populate('managerId', 'employeeCode name designation email')
    .lean();

  if (!department) {
    return res.status(404).json({ message: 'Department not found' });
  }

  const employeeCount = await Employee.countDocuments({
    departmentId: department._id,
    isActive: true,
  });

  return res.json({ department: { ...department, employeeCount }, employeeCount });
});

exports.createDepartment = asyncHandler(async (req, res) => {
  const { name, description, managerId } = req.body;

  if (managerId) {
    const manager = await Employee.findById(managerId);
    if (!manager) {
      return res.status(404).json({ message: 'Manager employee not found' });
    }
  }

  const department = await Department.create({
    name,
    description,
    managerId: managerId || null,
  });

  await recordAudit({
    userId: req.user._id,
    action: 'DEPARTMENT_CREATE',
    entityType: 'Department',
    entityId: department._id,
    details: { name: department.name },
  });

  const populated = await Department.findById(department._id).populate(
    'managerId',
    'employeeCode name designation email'
  );
  return res.status(201).json({ department: populated });
});

exports.updateDepartment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  if (updates.managerId) {
    const manager = await Employee.findById(updates.managerId);
    if (!manager) {
      return res.status(404).json({ message: 'Manager employee not found' });
    }
  }

  const department = await Department.findByIdAndUpdate(id, updates, {
    new: true,
    runValidators: true,
  }).populate('managerId', 'employeeCode name designation email');

  if (!department) {
    return res.status(404).json({ message: 'Department not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'DEPARTMENT_UPDATE',
    entityType: 'Department',
    entityId: department._id,
    details: updates,
  });

  return res.json({ department });
});

exports.deleteDepartment = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const activeEmployees = await Employee.countDocuments({
    departmentId: id,
    isActive: true,
  });

  if (activeEmployees > 0) {
    return res.status(400).json({
      message: 'Cannot deactivate department with active employees. Reassign employees first.',
    });
  }

  const department = await Department.findByIdAndUpdate(
    id,
    { isActive: false },
    { new: true }
  );

  if (!department) {
    return res.status(404).json({ message: 'Department not found' });
  }

  await recordAudit({
    userId: req.user._id,
    action: 'DEPARTMENT_DEACTIVATE',
    entityType: 'Department',
    entityId: department._id,
  });

  return res.json({ message: 'Department deactivated', department });
});
