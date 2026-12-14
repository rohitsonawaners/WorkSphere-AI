const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  loginSchema,
  createUserSchema,
  createDepartmentSchema,
  createEmployeeSchema,
} = require('../utils/validators');
const authorize = require('../middleware/authorize');
const { errorHandler } = require('../middleware/errorHandler');

describe('Phase 1 Zod Validators', () => {
  it('validates and lowercases login email', () => {
    const res = loginSchema.safeParse({
      email: '  ADMIN@WorkSphere.AI ',
      password: 'Password123',
    });
    assert.equal(res.success, true);
    assert.equal(res.data.email, 'admin@worksphere.ai');
  });

  it('rejects non-integer paise in createEmployeeSchema', () => {
    const res = createEmployeeSchema.safeParse({
      employeeCode: 'ws-101',
      name: 'Test User',
      email: 'test@worksphere.ai',
      departmentId: '507f1f77bcf86cd799439011',
      designation: 'Engineer',
      joiningDate: '2026-01-01',
      baseSalaryPaise: 50000.5,
    });
    assert.equal(res.success, false);
  });

  it('uppercases employeeCode and defaults status to active', () => {
    const res = createEmployeeSchema.safeParse({
      employeeCode: 'ws-202',
      name: 'Priya Singh',
      email: 'priya@worksphere.ai',
      departmentId: '507f1f77bcf86cd799439011',
      designation: 'Analyst',
      joiningDate: '2026-02-01',
      baseSalaryPaise: 6000000,
    });
    assert.equal(res.success, true);
    assert.equal(res.data.employeeCode, 'WS-202');
    assert.equal(res.data.status, 'active');
  });

  it('rejects invalid role in createUserSchema', () => {
    const res = createUserSchema.safeParse({
      name: 'Bad Role',
      email: 'bad@worksphere.ai',
      password: 'Password123',
      role: 'ceo',
    });
    assert.equal(res.success, false);
  });

  it('validates createDepartmentSchema', () => {
    const res = createDepartmentSchema.safeParse({
      name: 'Engineering',
      description: 'Core engineering team',
    });
    assert.equal(res.success, true);
    assert.equal(res.data.name, 'Engineering');
  });
});

describe('Middleware unit checks', () => {
  it('authorize blocks disallowed roles with 403', () => {
    const mw = authorize('super_admin', 'hr_manager');
    let statusCode = null;
    let body = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    };
    mw({ user: { role: 'employee' } }, res, () => {
      assert.fail('Should not call next for unauthorized role');
    });
    assert.equal(statusCode, 403);
    assert.equal(body.message, 'Forbidden');
  });

  it('errorHandler maps Mongo duplicate key 11000 to 409', () => {
    let statusCode = null;
    let body = null;
    const res = {
      status(code) {
        statusCode = code;
        return this;
      },
      json(payload) {
        body = payload;
        return this;
      },
    };
    errorHandler({ code: 11000, keyValue: { email: 'a@b.com' } }, {}, res, () => {});
    assert.equal(statusCode, 409);
    assert.match(body.message, /Duplicate value/);
  });
});
