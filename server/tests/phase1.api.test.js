process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_for_worksphere_ai';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const mongoose = require('mongoose');

const app = require('../app');
const User = require('../models/User');
const Department = require('../models/Department');
const Employee = require('../models/Employee');
const AuditLog = require('../models/AuditLog');

function makeUserDoc(overrides = {}) {
  const doc = {
    _id: new mongoose.Types.ObjectId(),
    name: 'Test User',
    email: 'user@worksphere.ai',
    passwordHash: bcrypt.hashSync('Secret@123', 4),
    role: 'employee',
    employeeId: null,
    isActive: true,
    comparePassword(plain) {
      return bcrypt.compare(plain, this.passwordHash);
    },
    toJSON() {
      const copy = { ...this };
      delete copy.passwordHash;
      delete copy.resetPasswordTokenHash;
      delete copy.resetPasswordExpiresAt;
      delete copy.comparePassword;
      delete copy.toJSON;
      delete copy.save;
      return copy;
    },
    async save() {
      return this;
    },
    ...overrides,
  };
  return doc;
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

describe('Phase 1 Auth, RBAC & Employee/Department API', () => {
  const originals = {};

  beforeEach(() => {
    originals.AuditLogCreate = AuditLog.create;
    originals.UserFindOne = User.findOne;
    originals.UserFindById = User.findById;
    originals.UserFind = User.find;
    originals.UserCreate = User.create;
    originals.DepartmentFind = Department.find;
    originals.DepartmentFindById = Department.findById;
    originals.DepartmentCreate = Department.create;
    originals.EmployeeFind = Employee.find;
    originals.EmployeeFindById = Employee.findById;
    originals.EmployeeCountDocuments = Employee.countDocuments;
    originals.EmployeeAggregate = Employee.aggregate;

    AuditLog.create = async () => ({});
  });

  afterEach(() => {
    AuditLog.create = originals.AuditLogCreate;
    User.findOne = originals.UserFindOne;
    User.findById = originals.UserFindById;
    User.find = originals.UserFind;
    User.create = originals.UserCreate;
    Department.find = originals.DepartmentFind;
    Department.findById = originals.DepartmentFindById;
    Department.create = originals.DepartmentCreate;
    Employee.find = originals.EmployeeFind;
    Employee.findById = originals.EmployeeFindById;
    Employee.countDocuments = originals.EmployeeCountDocuments;
    Employee.aggregate = originals.EmployeeAggregate;
  });

  it('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('POST /api/auth/login returns 400 on invalid input', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'not-an-email' });
    assert.equal(res.status, 400);
    assert.equal(res.body.message, 'Validation failed');
  });

  it('POST /api/auth/login returns token and strips passwordHash for valid user', async () => {
    const admin = makeUserDoc({
      name: 'Super Admin',
      email: 'admin@worksphere.ai',
      role: 'super_admin',
    });
    User.findOne = () => makeQuery(admin);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@worksphere.ai', password: 'Secret@123' });

    assert.equal(res.status, 200);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'admin@worksphere.ai');
    assert.equal(res.body.user.role, 'super_admin');
    assert.equal(res.body.user.passwordHash, undefined);
  });

  it('POST /api/auth/login rejects inactive user with 401', async () => {
    const inactive = makeUserDoc({ isActive: false });
    User.findOne = () => makeQuery(inactive);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@worksphere.ai', password: 'Secret@123' });

    assert.equal(res.status, 401);
  });

  it('GET /api/auth/me requires valid JWT and returns user + employee', async () => {
    const empId = new mongoose.Types.ObjectId();
    const user = makeUserDoc({ role: 'employee', employeeId: empId });
    const token = jwt.sign({ id: user._id.toString(), role: user.role }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(user);
    Employee.findById = () =>
      makeQuery({ _id: empId, employeeCode: 'WS-1003', name: 'Rohan Patel' });

    const unauth = await request(app).get('/api/auth/me');
    assert.equal(unauth.status, 401);

    const ok = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.role, 'employee');
    assert.equal(ok.body.employee.employeeCode, 'WS-1003');
  });

  it('GET /api/users enforces super_admin RBAC', async () => {
    const hrUser = makeUserDoc({ role: 'hr_manager' });
    const token = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);
    User.findById = () => makeQuery(hrUser);

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);

    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Forbidden');
  });

  it('POST /api/auth/forgot-password and reset-password complete cleanly', async () => {
    const user = makeUserDoc({ email: 'reset@worksphere.ai' });
    User.findOne = (query) => {
      if (query.email) return makeQuery(user);
      if (query.resetPasswordTokenHash && user.resetPasswordTokenHash === query.resetPasswordTokenHash) {
        return makeQuery(user);
      }
      return makeQuery(null);
    };

    const forgot = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'reset@worksphere.ai' });

    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.resetToken);

    const reset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: forgot.body.resetToken, newPassword: 'NewPassword@123' });

    assert.equal(reset.status, 200);
    assert.equal(await bcrypt.compare('NewPassword@123', user.passwordHash), true);
  });

  it('PUT /api/employees/:id prevents employee from changing own salary or others records', async () => {
    const selfEmpId = new mongoose.Types.ObjectId();
    const otherEmpId = new mongoose.Types.ObjectId();
    const empUser = makeUserDoc({ role: 'employee', employeeId: selfEmpId });
    const token = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);

    const selfEmp = {
      _id: selfEmpId,
      phone: '111',
      address: 'Old',
      async save() {
        return this;
      },
    };
    User.findById = () => makeQuery(empUser);
    Employee.findById = (id) => {
      if (String(id) === String(selfEmpId)) {
        return makeQuery(selfEmp);
      }
      return makeQuery({ _id: otherEmpId });
    };

    const otherRes = await request(app)
      .put(`/api/employees/${otherEmpId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9999999999' });
    assert.equal(otherRes.status, 403);

    const salaryRes = await request(app)
      .put(`/api/employees/${selfEmpId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ baseSalaryPaise: 99999999 });
    assert.equal(salaryRes.status, 403);

    const okRes = await request(app)
      .put(`/api/employees/${selfEmpId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ phone: '9876543210', address: 'Pune, IN' });
    assert.equal(okRes.status, 200);
    assert.equal(okRes.body.employee.phone, '9876543210');
  });

  it('POST /api/departments allows hr_manager and returns 201', async () => {
    const hrUser = makeUserDoc({ role: 'hr_manager' });
    const deptId = new mongoose.Types.ObjectId();
    const token = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(hrUser);
    Department.create = async (data) => ({ _id: deptId, ...data });
    Department.findById = () => makeQuery({ _id: deptId, name: 'Product Design', isActive: true });

    const res = await request(app)
      .post('/api/departments')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Product Design', description: 'UX & UI team' });

    assert.equal(res.status, 201);
    assert.equal(res.body.department.name, 'Product Design');
  });
});
