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
    skip() {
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

describe('Phase 2 Attendance, Leaves & Notifications API', () => {
  const originals = {};

  beforeEach(() => {
    originals.AuditLogCreate = AuditLog.create;
    originals.UserFindById = User.findById;
    originals.UserFind = User.find;
    originals.EmployeeFindById = Employee.findById;
    originals.EmployeeFind = Employee.find;
    originals.DepartmentFindById = Department.findById;
    originals.DepartmentFind = Department.find;
    originals.AttendanceFindOne = Attendance.findOne;
    originals.AttendanceFindById = Attendance.findById;
    originals.AttendanceCreate = Attendance.create;
    originals.AttendanceFind = Attendance.find;
    originals.AttendanceCountDocuments = Attendance.countDocuments;
    originals.LeaveFindOne = Leave.findOne;
    originals.LeaveFindById = Leave.findById;
    originals.LeaveCreate = Leave.create;
    originals.LeaveFind = Leave.find;
    originals.LeaveCountDocuments = Leave.countDocuments;
    originals.NotificationCreate = Notification.create;
    originals.NotificationFind = Notification.find;
    originals.NotificationCountDocuments = Notification.countDocuments;
    originals.NotificationFindOneAndUpdate = Notification.findOneAndUpdate;
    originals.NotificationUpdateMany = Notification.updateMany;

    AuditLog.create = async () => ({});
    Notification.create = async (data) => ({ _id: new mongoose.Types.ObjectId(), ...data });
    User.find = () => makeQuery([]);
  });

  afterEach(() => {
    AuditLog.create = originals.AuditLogCreate;
    User.findById = originals.UserFindById;
    User.find = originals.UserFind;
    Employee.findById = originals.EmployeeFindById;
    Employee.find = originals.EmployeeFind;
    Department.findById = originals.DepartmentFindById;
    Department.find = originals.DepartmentFind;
    Attendance.findOne = originals.AttendanceFindOne;
    Attendance.findById = originals.AttendanceFindById;
    Attendance.create = originals.AttendanceCreate;
    Attendance.find = originals.AttendanceFind;
    Attendance.countDocuments = originals.AttendanceCountDocuments;
    Leave.findOne = originals.LeaveFindOne;
    Leave.findById = originals.LeaveFindById;
    Leave.create = originals.LeaveCreate;
    Leave.find = originals.LeaveFind;
    Leave.countDocuments = originals.LeaveCountDocuments;
    Notification.create = originals.NotificationCreate;
    Notification.find = originals.NotificationFind;
    Notification.countDocuments = originals.NotificationCountDocuments;
    Notification.findOneAndUpdate = originals.NotificationFindOneAndUpdate;
    Notification.updateMany = originals.NotificationUpdateMany;
  });

  it('POST /api/attendance/check-in creates record and blocks duplicate check-in', async () => {
    const empUser = makeUser('employee');
    const token = jwt.sign({ id: empUser._id.toString(), role: empUser.role }, process.env.JWT_SECRET);
    const attId = new mongoose.Types.ObjectId();

    User.findById = () => makeQuery(empUser);

    let exists = false;
    Attendance.findOne = () => makeQuery(exists ? { _id: attId } : null);
    Attendance.create = async (data) => {
      exists = true;
      return { _id: attId, ...data };
    };
    Attendance.findById = () =>
      makeQuery({ _id: attId, employeeId: empUser.employeeId, status: 'present', date: '2026-12-16' });

    const first = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'At office' });
    assert.equal(first.status, 201);
    assert.equal(first.body.attendance.status, 'present');

    const dup = await request(app)
      .post('/api/attendance/check-in')
      .set('Authorization', `Bearer ${token}`)
      .send({});
    assert.equal(dup.status, 409);
  });

  it('POST /api/attendance/check-out computes workMinutes and flags half_day under 4h', async () => {
    const empUser = makeUser('employee');
    const token = jwt.sign({ id: empUser._id.toString(), role: empUser.role }, process.env.JWT_SECRET);
    const attId = new mongoose.Types.ObjectId();

    const twoHoursAgo = new Date(Date.now() - 120 * 60 * 1000);
    const record = {
      _id: attId,
      employeeId: empUser.employeeId,
      checkIn: twoHoursAgo,
      checkOut: null,
      status: 'present',
      workMinutes: 0,
      notes: '',
      async save() {
        return this;
      },
    };

    User.findById = () => makeQuery(empUser);
    Attendance.findOne = () => makeQuery(record);
    Attendance.findById = () => makeQuery(record);

    const res = await request(app)
      .post('/api/attendance/check-out')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    assert.equal(res.status, 200);
    assert.equal(res.body.attendance.status, 'half_day');
    assert.ok(res.body.attendance.workMinutes >= 119);
  });

  it('GET /api/attendance prevents employee from viewing another employee', async () => {
    const empUser = makeUser('employee');
    const otherEmpId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: empUser._id.toString(), role: empUser.role }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(empUser);

    const res = await request(app)
      .get(`/api/attendance?employeeId=${otherEmpId}`)
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 403);
  });

  it('PUT /api/attendance/:id/exception restricts employee and allows hr_manager', async () => {
    const empUser = makeUser('employee');
    const hrUser = makeUser('hr_manager');
    const attId = new mongoose.Types.ObjectId();
    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    const record = {
      _id: attId,
      employeeId: empUser.employeeId,
      date: '2026-12-16',
      status: 'late',
      exceptionNote: '',
      async save() {
        return this;
      },
    };

    User.findById = (id) => makeQuery(String(id) === String(hrUser._id) ? hrUser : empUser);
    Attendance.findById = () => makeQuery(record);
    Employee.findById = () => makeQuery({ _id: empUser.employeeId, userId: empUser._id, name: 'Priya Sharma' });

    const denied = await request(app)
      .put(`/api/attendance/${attId}/exception`)
      .set('Authorization', `Bearer ${empToken}`)
      .send({ status: 'present', exceptionNote: 'Traffic delay waived' });
    assert.equal(denied.status, 403);

    const ok = await request(app)
      .put(`/api/attendance/${attId}/exception`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ status: 'present', exceptionNote: 'Client visit approved' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.attendance.status, 'present');
    assert.equal(ok.body.attendance.exceptionNote, 'Client visit approved');
  });

  it('POST /api/leaves validates date order, prevents overlap, and creates leave', async () => {
    const empUser = makeUser('employee');
    const token = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const leaveId = new mongoose.Types.ObjectId();

    User.findById = () => makeQuery(empUser);

    const badDates = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({
        leaveType: 'casual',
        fromDate: '2026-12-20',
        toDate: '2026-12-18',
        reason: 'Family function',
      });
    assert.equal(badDates.status, 400);

    Leave.findOne = () => makeQuery({ _id: leaveId });
    const overlap = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({
        leaveType: 'casual',
        fromDate: '2026-12-20',
        toDate: '2026-12-21',
        reason: 'Family function',
      });
    assert.equal(overlap.status, 409);

    Leave.findOne = () => makeQuery(null);
    Leave.find = () => makeQuery([]);
    Leave.create = async (data) => ({ _id: leaveId, ...data });
    Leave.findById = () => makeQuery({ _id: leaveId, leaveType: 'casual', days: 2, approvalStatus: 'pending' });
    Employee.findById = () => makeQuery({ _id: empUser.employeeId, name: 'Rahul Verma', departmentId: null });

    const created = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({
        leaveType: 'casual',
        fromDate: '2026-12-20',
        toDate: '2026-12-21',
        reason: 'Family trip to Pune',
      });
    assert.equal(created.status, 201);
    assert.equal(created.body.leave.days, 2);
  });

  it('PUT /api/leaves/:id/approve enforces rejection reason and updates status', async () => {
    const hrUser = makeUser('hr_manager');
    const empUser = makeUser('employee');
    const leaveId = new mongoose.Types.ObjectId();
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    const leaveDoc = {
      _id: leaveId,
      employeeId: empUser.employeeId,
      leaveType: 'sick',
      days: 1,
      approvalStatus: 'pending',
      rejectionReason: '',
      async save() {
        return this;
      },
    };

    User.findById = () => makeQuery(hrUser);
    Leave.findById = () => makeQuery(leaveDoc);
    Employee.findById = () => makeQuery({ _id: empUser.employeeId, userId: empUser._id, email: empUser.email });

    const missingReason = await request(app)
      .put(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ action: 'reject' });
    assert.equal(missingReason.status, 400);

    const approved = await request(app)
      .put(`/api/leaves/${leaveId}/approve`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ action: 'approve' });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.leave.approvalStatus, 'approved');
  });

  it('GET and PUT /api/notifications return unread count and mark notifications read', async () => {
    const empUser = makeUser('employee');
    const notifId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(empUser);
    Notification.find = () =>
      makeQuery([{ _id: notifId, userId: empUser._id, message: 'Leave approved', isRead: false }]);
    Notification.countDocuments = async () => 1;
    Notification.findOneAndUpdate = async () => ({
      _id: notifId,
      userId: empUser._id,
      message: 'Leave approved',
      isRead: true,
    });
    Notification.updateMany = async () => ({ modifiedCount: 1 });

    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listRes.status, 200);
    assert.equal(listRes.body.unreadCount, 1);

    const readOne = await request(app)
      .put(`/api/notifications/${notifId}/read`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(readOne.status, 200);
    assert.equal(readOne.body.notification.isRead, true);

    const readAll = await request(app)
      .put('/api/notifications/read-all')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(readAll.status, 200);
    assert.equal(readAll.body.updatedCount, 1);
  });
});
