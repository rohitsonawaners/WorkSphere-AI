process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_worksphere_ai';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const mongoose = require('mongoose');

const app = require('../app');
const User = require('../models/User');
const Employee = require('../models/Employee');
const Department = require('../models/Department');
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Task = require('../models/Task');
const Performance = require('../models/Performance');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');

function makeUser(role, employeeId = new mongoose.Types.ObjectId()) {
  return {
    _id: new mongoose.Types.ObjectId(),
    name: `${role} user`,
    email: `${role}@worksphere.ai`,
    role,
    employeeId,
    isActive: true,
    toJSON() {
      return {
        _id: this._id,
        name: this.name,
        email: this.email,
        role: this.role,
        employeeId: this.employeeId,
        isActive: this.isActive,
      };
    },
  };
}

function makeQuery(result) {
  return {
    select() {
      return this;
    },
    populate() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return this;
    },
    lean() {
      return Promise.resolve(result);
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

describe('Phase 4 Performance, Tasks & Reports API', () => {
  const originals = {};

  beforeEach(() => {
    originals.AuditLogCreate = AuditLog.create;
    originals.NotificationCreate = Notification.create;
    originals.UserFindById = User.findById;
    originals.EmployeeFind = Employee.find;
    originals.EmployeeFindById = Employee.findById;
    originals.DepartmentFind = Department.find;
    originals.PerformanceCreate = Performance.create;
    originals.PerformanceFindById = Performance.findById;
    originals.PerformanceAggregate = Performance.aggregate;
    originals.TaskCreate = Task.create;
    originals.TaskFindById = Task.findById;
    originals.TaskAggregate = Task.aggregate;
    originals.AttendanceAggregate = Attendance.aggregate;
    originals.LeaveAggregate = Leave.aggregate;
    originals.PayrollAggregate = Payroll.aggregate;
    originals.PayrollFind = Payroll.find;
    originals.ApplicationAggregate = Application.aggregate;

    AuditLog.create = async () => ({});
    Notification.create = async () => ({});
  });

  afterEach(() => {
    AuditLog.create = originals.AuditLogCreate;
    Notification.create = originals.NotificationCreate;
    User.findById = originals.UserFindById;
    Employee.find = originals.EmployeeFind;
    Employee.findById = originals.EmployeeFindById;
    Department.find = originals.DepartmentFind;
    Performance.create = originals.PerformanceCreate;
    Performance.findById = originals.PerformanceFindById;
    Performance.aggregate = originals.PerformanceAggregate;
    Task.create = originals.TaskCreate;
    Task.findById = originals.TaskFindById;
    Task.aggregate = originals.TaskAggregate;
    Attendance.aggregate = originals.AttendanceAggregate;
    Leave.aggregate = originals.LeaveAggregate;
    Payroll.aggregate = originals.PayrollAggregate;
    Payroll.find = originals.PayrollFind;
    Application.aggregate = originals.ApplicationAggregate;
  });

  it('POST and PUT /api/performances enforce RBAC and allow employee self-summary only', async () => {
    const empUser = makeUser('employee');
    const hrUser = makeUser('hr_manager');
    const perfId = new mongoose.Types.ObjectId();

    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = (id) => makeQuery(String(id) === String(hrUser._id) ? hrUser : empUser);

    const deniedCreate = await request(app)
      .post('/api/performances')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ employeeId: empUser.employeeId.toString(), reviewPeriod: 'Q4 2026' });
    assert.equal(deniedCreate.status, 403);

    const perfDoc = {
      _id: perfId,
      employeeId: empUser.employeeId,
      reviewPeriod: 'Q4 2026',
      goals: [{ title: 'Ship Phase 4', status: 'in_progress' }],
      rating: null,
      feedback: '',
      selfSummary: '',
      status: 'draft',
      async save() {
        return this;
      },
    };

    Employee.findById = () => makeQuery({ _id: empUser.employeeId, userId: empUser._id, name: 'Priya Sharma' });
    Performance.create = async (data) => ({ _id: perfId, ...data });
    Performance.findById = () => makeQuery(perfDoc);

    const okCreate = await request(app)
      .post('/api/performances')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        employeeId: empUser.employeeId.toString(),
        reviewPeriod: 'Q4 2026',
        goals: [{ title: 'Ship Phase 4', status: 'in_progress' }],
      });
    assert.equal(okCreate.status, 201);

    const deniedRating = await request(app)
      .put(`/api/performances/${perfId}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ rating: 5 });
    assert.equal(deniedRating.status, 403);

    const okSelf = await request(app)
      .put(`/api/performances/${perfId}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ selfSummary: 'Delivered all APIs on schedule.' });
    assert.equal(okSelf.status, 200);
    assert.equal(okSelf.body.performance.selfSummary, 'Delivered all APIs on schedule.');
  });

  it('POST and PUT /api/tasks enforce assignee restrictions and auto-complete progress', async () => {
    const empUser = makeUser('employee');
    const hrUser = makeUser('hr_manager');
    const taskId = new mongoose.Types.ObjectId();

    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = (id) => makeQuery(String(id) === String(hrUser._id) ? hrUser : empUser);

    const deniedCreate = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${empToken}`)
      .send({
        title: 'Prepare audit sheet',
        assignedTo: empUser.employeeId.toString(),
        deadline: '2026-12-30',
      });
    assert.equal(deniedCreate.status, 403);

    const taskDoc = {
      _id: taskId,
      title: 'Prepare audit sheet',
      assignedTo: empUser.employeeId,
      assignedBy: hrUser._id,
      status: 'todo',
      progress: 0,
      async save() {
        return this;
      },
    };

    Employee.findById = () => makeQuery({ _id: empUser.employeeId, userId: empUser._id, name: 'Rahul Verma' });
    Task.create = async (data) => ({ _id: taskId, ...data });
    Task.findById = () => makeQuery(taskDoc);

    const okCreate = await request(app)
      .post('/api/tasks')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        title: 'Prepare audit sheet',
        assignedTo: empUser.employeeId.toString(),
        deadline: '2026-12-30',
        priority: 'high',
      });
    assert.equal(okCreate.status, 201);

    const deniedTitle = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ title: 'Changed by employee' });
    assert.equal(deniedTitle.status, 403);

    const okStatus = await request(app)
      .put(`/api/tasks/${taskId}`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ status: 'completed' });
    assert.equal(okStatus.status, 200);
    assert.equal(okStatus.body.task.progress, 100);
  });

  it('GET /api/reports/analytics and /export enforce roles and escape CSV formula injection', async () => {
    const empUser = makeUser('employee');
    const mgrUser = makeUser('dept_manager');
    const hrUser = makeUser('hr_manager');

    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const mgrToken = jwt.sign({ id: mgrUser._id.toString(), role: 'dept_manager' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = (id) => {
      if (String(id) === String(hrUser._id)) return makeQuery(hrUser);
      if (String(id) === String(mgrUser._id)) return makeQuery(mgrUser);
      return makeQuery(empUser);
    };

    const empDenied = await request(app)
      .get('/api/reports/analytics')
      .set('Authorization', `Bearer ${empToken}`);
    assert.equal(empDenied.status, 403);

    Attendance.aggregate = async () => [{ _id: 'present', count: 12, totalMinutes: 5760 }];
    Leave.aggregate = async () => [{ _id: { leaveType: 'casual', approvalStatus: 'approved' }, count: 2, days: 3 }];
    Payroll.aggregate = async () => [{ _id: '2026-12', grossPaise: 7000000, deductionsPaise: 600000, netPaise: 6400000, count: 1 }];
    Task.aggregate = async () => [{ _id: 'completed', count: 4 }];
    Performance.aggregate = async () => [{ _id: 'completed', count: 2, avgRating: 4.5 }];
    Application.aggregate = async () => [{ _id: 'applied', count: 3 }];

    const analyticsRes = await request(app)
      .get('/api/reports/analytics')
      .set('Authorization', `Bearer ${hrToken}`);
    assert.equal(analyticsRes.status, 200);
    assert.equal(analyticsRes.body.taskSummary.completed, 4);
    assert.equal(analyticsRes.body.performanceSummary.averageRating, 4.5);

    Department.find = () => makeQuery([]);
    Employee.findById = () => makeQuery({ departmentId: null });
    Employee.find = () => makeQuery([]);

    const mgrPayrollDenied = await request(app)
      .get('/api/reports/export?type=payroll')
      .set('Authorization', `Bearer ${mgrToken}`);
    assert.equal(mgrPayrollDenied.status, 403);

    Payroll.find = () =>
      makeQuery([
        {
          period: '2026-12',
          employeeId: { employeeCode: 'WS-1001', name: '=CMD()' },
          basicSalary: 5000000,
          allowances: 2000000,
          deductions: 600000,
          netSalary: 6400000,
          status: 'paid',
        },
      ]);

    const csvRes = await request(app)
      .get('/api/reports/export?type=payroll')
      .set('Authorization', `Bearer ${hrToken}`);
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers['content-type'], /text\/csv/);
    assert.match(csvRes.text, /'=CMD\(\)/);
  });
});
