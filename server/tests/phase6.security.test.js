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
const Leave = require('../models/Leave');
const Job = require('../models/Job');
const Notification = require('../models/Notification');
const { resolveLocalResumePath } = require('../services/storageService');
const { errorHandler } = require('../middleware/errorHandler');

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

describe('Phase 6 Security Review, IDOR & Hardening Tests', () => {
  const originals = {};

  beforeEach(() => {
    originals.UserFindById = User.findById;
    originals.EmployeeFindById = Employee.findById;
    originals.DepartmentFind = Department.find;
    originals.LeaveFind = Leave.find;
    originals.JobFindById = Job.findById;
    originals.NotificationFindOneAndUpdate = Notification.findOneAndUpdate;
  });

  afterEach(() => {
    User.findById = originals.UserFindById;
    Employee.findById = originals.EmployeeFindById;
    Department.find = originals.DepartmentFind;
    Leave.find = originals.LeaveFind;
    Job.findById = originals.JobFindById;
    Notification.findOneAndUpdate = originals.NotificationFindOneAndUpdate;
  });

  it('prevents IDOR across employee profiles, leave balances, and notifications', async () => {
    const deptEng = new mongoose.Types.ObjectId();
    const deptSales = new mongoose.Types.ObjectId();
    const empAUser = makeUser('employee');
    const empBId = new mongoose.Types.ObjectId();
    const managerUser = makeUser('dept_manager');

    const empAToken = jwt.sign(
      { id: empAUser._id.toString(), role: 'employee' },
      process.env.JWT_SECRET
    );
    const mgrToken = jwt.sign(
      { id: managerUser._id.toString(), role: 'dept_manager' },
      process.env.JWT_SECRET
    );

    User.findById = (id) =>
      makeQuery(String(id) === String(managerUser._id) ? managerUser : empAUser);

    Employee.findById = (id) => {
      if (String(id) === String(managerUser.employeeId)) {
        return makeQuery({ _id: managerUser.employeeId, departmentId: deptEng });
      }
      return makeQuery({
        _id: empBId,
        name: 'Vikram Rao',
        departmentId: deptSales,
      });
    };
    Department.find = () => makeQuery([{ _id: deptEng }]);
    Leave.find = () => makeQuery([]);

    const empIdor = await request(app)
      .get(`/api/employees/${empBId}`)
      .set('Authorization', `Bearer ${empAToken}`);
    assert.equal(empIdor.status, 403);

    const mgrCrossDept = await request(app)
      .get(`/api/employees/${empBId}`)
      .set('Authorization', `Bearer ${mgrToken}`);
    assert.equal(mgrCrossDept.status, 403);

    const leaveBalanceIdor = await request(app)
      .get(`/api/leaves/balances?employeeId=${empBId}`)
      .set('Authorization', `Bearer ${empAToken}`);
    assert.equal(leaveBalanceIdor.status, 403);

    Notification.findOneAndUpdate = async (filter) => {
      assert.equal(String(filter.userId), String(empAUser._id));
      return null;
    };
    const notifIdor = await request(app)
      .put(`/api/notifications/${new mongoose.Types.ObjectId()}/read`)
      .set('Authorization', `Bearer ${empAToken}`);
    assert.equal(notifIdor.status, 404);
  });

  it('sets Helmet security headers, enforces CORS allowlist, and handles bad JSON safely', async () => {
    const allowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:5173');
    assert.equal(allowedRes.status, 200);
    assert.equal(allowedRes.headers['x-content-type-options'], 'nosniff');
    assert.equal(allowedRes.headers['x-powered-by'], undefined);
    assert.equal(allowedRes.headers['access-control-allow-origin'], 'http://localhost:5173');

    const disallowedRes = await request(app)
      .get('/api/health')
      .set('Origin', 'https://untrusted.example.com');
    assert.equal(disallowedRes.headers['access-control-allow-origin'], undefined);

    const badJson = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": broken');
    assert.equal(badJson.status, 400);
    assert.equal(badJson.body.message, 'Invalid JSON payload');
    assert.equal(badJson.body.stack, undefined);
  });

  it('blocks spoofed MIME resume uploads and path traversal attempts', async () => {
    const jobId = new mongoose.Types.ObjectId();
    Job.findById = () => makeQuery({ _id: jobId, title: 'QA Engineer', status: 'open' });

    const spoofedRes = await request(app)
      .post('/api/recruitment/apply')
      .field('jobId', jobId.toString())
      .field('candidateName', 'Meera Joshi')
      .field('candidateEmail', 'meera@example.com')
      .attach('resume', Buffer.from('MZ\x90\x00fake-executable-bytes'), {
        filename: 'resume.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(spoofedRes.status, 400);
    assert.match(spoofedRes.body.message, /does not match/i);

    assert.equal(resolveLocalResumePath('../server.js'), null);
    assert.equal(resolveLocalResumePath('..\\package.json'), null);
    assert.equal(resolveLocalResumePath('/etc/passwd'), null);
    assert.ok(resolveLocalResumePath('abc-123.pdf')?.endsWith('abc-123.pdf'));
  });

  it('masks internal 500 error messages in production mode', () => {
    const prevEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let capturedStatus = null;
    let capturedBody = null;
    const mockRes = {
      status(code) {
        capturedStatus = code;
        return this;
      },
      json(body) {
        capturedBody = body;
        return this;
      },
    };
    errorHandler(new Error('mongodb+srv://internal-secret'), {}, mockRes, () => {});
    process.env.NODE_ENV = prevEnv;

    assert.equal(capturedStatus, 500);
    assert.equal(capturedBody.message, 'Server error');
  });
});
