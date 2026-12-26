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
const Attendance = require('../models/Attendance');
const Leave = require('../models/Leave');
const Payroll = require('../models/Payroll');
const Task = require('../models/Task');
const Performance = require('../models/Performance');
const Application = require('../models/Application');
const Conversation = require('../models/Conversation');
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

describe('Phase 5 AI Features & Responsible AI Controls', () => {
  const originals = {};

  beforeEach(() => {
    originals.AuditLogCreate = AuditLog.create;
    originals.UserFindById = User.findById;
    originals.EmployeeFindById = Employee.findById;
    originals.LeaveFind = Leave.find;
    originals.AttendanceFind = Attendance.find;
    originals.PayrollFindOne = Payroll.findOne;
    originals.TaskFind = Task.find;
    originals.ConversationFindOneAndUpdate = Conversation.findOneAndUpdate;
    originals.ApplicationFindById = Application.findById;
    originals.AttendanceAggregate = Attendance.aggregate;
    originals.LeaveAggregate = Leave.aggregate;
    originals.PayrollAggregate = Payroll.aggregate;
    originals.TaskAggregate = Task.aggregate;
    originals.PerformanceAggregate = Performance.aggregate;
    originals.PerformanceFindById = Performance.findById;

    AuditLog.create = async () => ({});
  });

  afterEach(() => {
    AuditLog.create = originals.AuditLogCreate;
    User.findById = originals.UserFindById;
    Employee.findById = originals.EmployeeFindById;
    Leave.find = originals.LeaveFind;
    Attendance.find = originals.AttendanceFind;
    Payroll.findOne = originals.PayrollFindOne;
    Task.find = originals.TaskFind;
    Conversation.findOneAndUpdate = originals.ConversationFindOneAndUpdate;
    Application.findById = originals.ApplicationFindById;
    Attendance.aggregate = originals.AttendanceAggregate;
    Leave.aggregate = originals.LeaveAggregate;
    Payroll.aggregate = originals.PayrollAggregate;
    Task.aggregate = originals.TaskAggregate;
    Performance.aggregate = originals.PerformanceAggregate;
    Performance.findById = originals.PerformanceFindById;
  });

  it('POST /api/ai/chat answers own leave balance and blocks cross-employee data queries', async () => {
    const empUser = makeUser('employee');
    const token = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(empUser);
    Employee.findById = () =>
      makeQuery({
        employeeCode: 'WS-1003',
        name: 'Priya Sharma',
        designation: 'Engineer',
        departmentId: { name: 'Engineering' },
      });
    Leave.find = () =>
      makeQuery([{ leaveType: 'casual', days: 2, approvalStatus: 'approved' }]);
    Attendance.find = () => makeQuery([]);
    Payroll.findOne = () => makeQuery({ period: '2026-12', status: 'paid', netSalary: 6400000 });
    Task.find = () => makeQuery([]);
    Conversation.findOneAndUpdate = async () => ({});

    const leaveRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'What is my remaining casual leave balance?' });
    assert.equal(leaveRes.status, 200);
    assert.match(leaveRes.body.reply, /Casual 10\/12 remaining/i);

    const boundaryRes = await request(app)
      .post('/api/ai/chat')
      .set('Authorization', `Bearer ${token}`)
      .send({ message: 'Tell me another colleague salary' });
    assert.equal(boundaryRes.status, 200);
    assert.match(boundaryRes.body.reply, /only retrieve your own authorized HR records/i);
  });

  it('POST /api/ai/resume-analyze enforces HR/Admin RBAC and never auto-rejects', async () => {
    const empUser = makeUser('employee');
    const hrUser = makeUser('hr_manager');
    const appId = new mongoose.Types.ObjectId();

    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = (id) => makeQuery(String(id) === String(hrUser._id) ? hrUser : empUser);

    const denied = await request(app)
      .post('/api/ai/resume-analyze')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ applicationId: appId.toString() });
    assert.equal(denied.status, 403);

    const appDoc = {
      _id: appId,
      candidateName: 'Ananya Nair',
      coverNote: 'Built React and Node.js dashboards with MongoDB.',
      stage: 'applied',
      extractedSkills: [],
      matchSummary: '',
      jobId: {
        title: 'Full Stack Engineer',
        description: 'MERN developer',
        requiredSkills: ['React', 'Node.js', 'Docker'],
      },
      async save() {
        return this;
      },
    };
    Application.findById = () => makeQuery(appDoc);

    const res = await request(app)
      .post('/api/ai/resume-analyze')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        applicationId: appId.toString(),
        resumeText: '3 years experience with React, Node.js, Express and MongoDB.',
      });

    assert.equal(res.status, 200);
    assert.equal(res.body.analysis.advisoryOnly, true);
    assert.deepEqual(res.body.analysis.matchedSkills, ['React', 'Node.js']);
    assert.deepEqual(res.body.analysis.missingSkills, ['Docker']);
    assert.equal(appDoc.stage, 'applied'); // AI never mutates stage
  });

  it('POST /api/ai/report-summary returns plain-language draft for HR/Manager', async () => {
    const hrUser = makeUser('hr_manager');
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(hrUser);
    Attendance.aggregate = async () => [{ _id: 'present', count: 15 }];
    Leave.aggregate = async () => [{ _id: { leaveType: 'casual', approvalStatus: 'pending' }, count: 2, days: 3 }];
    Payroll.aggregate = async () => [];
    Task.aggregate = async () => [{ _id: 'completed', count: 5 }];
    Performance.aggregate = async () => [];

    const res = await request(app)
      .post('/api/ai/report-summary')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ focus: 'overview' });

    assert.equal(res.status, 200);
    assert.match(res.body.summary, /15 of 15 attendance entries/i);
    assert.match(res.body.disclaimer, /Review before exporting/i);
  });

  it('POST /api/ai/feedback-draft generates grounded draft without mutating review', async () => {
    const hrUser = makeUser('hr_manager');
    const perfId = new mongoose.Types.ObjectId();
    const empId = new mongoose.Types.ObjectId();
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(hrUser);
    Performance.findById = () =>
      makeQuery({
        _id: perfId,
        employeeId: { _id: empId, name: 'Rahul Verma' },
        reviewPeriod: 'Q4 2026',
        goals: [{ title: 'Automate monthly payroll', status: 'completed' }],
        selfSummary: 'Delivered integer paise payroll.',
        feedback: '',
      });
    Task.find = () =>
      makeQuery([{ title: 'Verify PF rules', status: 'completed', progress: 100 }]);

    const res = await request(app)
      .post('/api/ai/feedback-draft')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ performanceId: perfId.toString(), tone: 'balanced' });

    assert.equal(res.status, 200);
    assert.equal(res.body.groundedFacts.completedGoals, 1);
    assert.equal(res.body.groundedFacts.completedTasks, 1);
    assert.match(res.body.draftFeedback, /Rahul Verma/);
    assert.match(res.body.disclaimer, /Manager review/i);
  });
});
