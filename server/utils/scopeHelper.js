const Department = require('../models/Department');
const Employee = require('../models/Employee');

const ADMIN_OR_HR = new Set(['super_admin', 'hr_manager']);

function isAdminOrHr(user) {
  return Boolean(user && ADMIN_OR_HR.has(user.role));
}

/**
 * Returns department ObjectIds managed by or containing a dept_manager user.
 */
async function getManagedDepartmentIds(user) {
  if (!user?.employeeId) return [];
  const deptIds = [];
  const managedDepts = await Department.find({
    managerId: user.employeeId,
    isActive: true,
  }).select('_id');

  managedDepts.forEach((d) => deptIds.push(d._id));

  const selfEmp = await Employee.findById(user.employeeId).select('departmentId');
  if (selfEmp?.departmentId && !deptIds.some((id) => id.equals(selfEmp.departmentId))) {
    deptIds.push(selfEmp.departmentId);
  }
  return deptIds;
}

/**
 * Resolves the list of employee ObjectIds a user is allowed to view/manage.
 * Returns null when unrestricted (super_admin / hr_manager).
 */
async function getScopedEmployeeIds(user, departmentFilter = null) {
  if (isAdminOrHr(user)) {
    if (!departmentFilter) return null;
    const emps = await Employee.find({ departmentId: departmentFilter }).select('_id');
    return emps.map((e) => e._id);
  }

  if (user.role === 'dept_manager') {
    const deptIds = await getManagedDepartmentIds(user);
    if (departmentFilter) {
      const allowed = deptIds.some((id) => String(id) === String(departmentFilter));
      if (!allowed) return [];
    }
    const query = departmentFilter
      ? { departmentId: departmentFilter }
      : {
          $or: [
            ...(deptIds.length ? [{ departmentId: { $in: deptIds } }] : []),
            ...(user.employeeId ? [{ _id: user.employeeId }] : []),
          ],
        };
    if (query.$or && query.$or.length === 0) return [];
    const emps = await Employee.find(query).select('_id');
    return emps.map((e) => e._id);
  }

  return user.employeeId ? [user.employeeId] : [];
}

module.exports = {
  isAdminOrHr,
  getManagedDepartmentIds,
  getScopedEmployeeIds,
};
