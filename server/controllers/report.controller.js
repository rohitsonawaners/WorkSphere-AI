const Employee = require('../models/Employee');
const Department = require('../models/Department');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

exports.getOverview = asyncHandler(async (req, res) => {
  const isAdminOrHr = ['super_admin', 'hr_manager'].includes(req.user.role);

  if (!isAdminOrHr) {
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
