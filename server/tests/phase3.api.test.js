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
const Payroll = require('../models/Payroll');
const SalaryStructure = require('../models/SalaryStructure');
const Job = require('../models/Job');
const Application = require('../models/Application');
const Notification = require('../models/Notification');
const AuditLog = require('../models/AuditLog');
const {
  buildDefaultComponents,
  calculatePayrollBreakdown,
  generatePayslipPdf,
  getDaysInMonth,
} = require('../services/payrollService');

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
    lean() {
      return Promise.resolve(result);
    },
    then(resolve, reject) {
      return Promise.resolve(result).then(resolve, reject);
    },
  };
}

describe('Phase 3 Payroll Service Unit Tests', () => {
  it('calculates days in month accurately including leap years', () => {
    assert.equal(getDaysInMonth('2024-02'), 29);
    assert.equal(getDaysInMonth('2026-02'), 28);
    assert.equal(getDaysInMonth('2026-12'), 31);
  });

  it('computes integer paise payroll breakdown and unpaid leave deductions', () => {
    const components = buildDefaultComponents(5000000); // INR 50,000 basic
    assert.equal(Number.isInteger(components.hraPaise), true);
    assert.equal(components.hraPaise, 2000000); // 40% = INR 20,000

    const result = calculatePayrollBreakdown(components, 2, 30);
    assert.equal(Number.isInteger(result.netSalary), true);
    assert.equal(result.allowances, 2160000); // 20,000 + 1,600
    assert.ok(result.breakdown.unpaidLeaveDeductionPaise > 0);
    assert.equal(result.netSalary, result.grossPaise - result.deductions);
  });

  it('generates a valid PDF buffer for payslip', async () => {
    const buf = await generatePayslipPdf(
      {
        period: '2026-12',
        basicSalary: 5000000,
        allowances: 2160000,
        deductions: 620000,
        netSalary: 6540000,
        status: 'paid',
        breakdown: {
          hraPaise: 2000000,
          conveyancePaise: 160000,
          pfDeductionPaise: 600000,
          professionalTaxPaise: 20000,
        },
      },
      {
        employeeCode: 'WS-1003',
        name: 'Priya Sharma',
        designation: 'Software Engineer',
        departmentId: { name: 'Engineering' },
      }
    );
    assert.ok(Buffer.isBuffer(buf));
    assert.equal(buf.slice(0, 5).toString('utf8'), '%PDF-');
  });
});

describe('Phase 3 Payroll & Recruitment API', () => {
  const originals = {};

  beforeEach(() => {
    originals.AuditLogCreate = AuditLog.create;
    originals.NotificationCreate = Notification.create;
    originals.UserFindById = User.findById;
    originals.UserFind = User.find;
    originals.EmployeeFind = Employee.find;
    originals.EmployeeFindById = Employee.findById;
    originals.DepartmentFindById = Department.findById;
    originals.LeaveFind = Leave.find;
    originals.SalaryStructureFind = SalaryStructure.find;
    originals.PayrollFind = Payroll.find;
    originals.PayrollFindById = Payroll.findById;
    originals.PayrollFindOneAndUpdate = Payroll.findOneAndUpdate;
    originals.JobFindById = Job.findById;
    originals.JobCreate = Job.create;
    originals.ApplicationCreate = Application.create;
    originals.ApplicationFindById = Application.findById;

    AuditLog.create = async () => ({});
    Notification.create = async () => ({});
    User.find = () => makeQuery([]);
  });

  afterEach(() => {
    AuditLog.create = originals.AuditLogCreate;
    Notification.create = originals.NotificationCreate;
    User.findById = originals.UserFindById;
    User.find = originals.UserFind;
    Employee.find = originals.EmployeeFind;
    Employee.findById = originals.EmployeeFindById;
    Department.findById = originals.DepartmentFindById;
    Leave.find = originals.LeaveFind;
    SalaryStructure.find = originals.SalaryStructureFind;
    Payroll.find = originals.PayrollFind;
    Payroll.findById = originals.PayrollFindById;
    Payroll.findOneAndUpdate = originals.PayrollFindOneAndUpdate;
    Job.findById = originals.JobFindById;
    Job.create = originals.JobCreate;
    Application.create = originals.ApplicationCreate;
    Application.findById = originals.ApplicationFindById;
  });

  it('POST /api/payroll/generate enforces RBAC and generates integer paise payroll', async () => {
    const empUser = makeUser('employee');
    const hrUser = makeUser('hr_manager');
    const empToken = jwt.sign({ id: empUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = (id) => makeQuery(String(id) === String(hrUser._id) ? hrUser : empUser);

    const denied = await request(app)
      .post('/api/payroll/generate')
      .set('Authorization', `Bearer ${empToken}`)
      .send({ period: '2026-12' });
    assert.equal(denied.status, 403);

    Employee.find = () =>
      makeQuery([
        {
          _id: empUser.employeeId,
          name: 'Rohan Patel',
          email: 'rohan@worksphere.ai',
          userId: empUser._id,
          employeeCode: 'WS-1003',
          baseSalaryPaise: 5000000,
        },
      ]);
    SalaryStructure.find = () => makeQuery([]);
    Leave.find = () => makeQuery([]);
    Payroll.find = () => makeQuery([]);
    Payroll.findOneAndUpdate = (filter, update) =>
      makeQuery({ _id: new mongoose.Types.ObjectId(), ...update });

    const ok = await request(app)
      .post('/api/payroll/generate')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ period: '2026-12' });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.generatedCount, 1);
    assert.equal(Number.isInteger(ok.body.payrolls[0].netSalary), true);
  });

  it('GET /api/payroll/:id and /payslip enforce ownership and stream PDF', async () => {
    const ownerEmpId = new mongoose.Types.ObjectId();
    const otherEmpId = new mongoose.Types.ObjectId();
    const ownerUser = makeUser('employee', ownerEmpId);
    const otherUser = makeUser('employee', otherEmpId);
    const payrollId = new mongoose.Types.ObjectId();

    const ownerToken = jwt.sign({ id: ownerUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);
    const otherToken = jwt.sign({ id: otherUser._id.toString(), role: 'employee' }, process.env.JWT_SECRET);

    User.findById = (id) => makeQuery(String(id) === String(ownerUser._id) ? ownerUser : otherUser);
    Payroll.findById = () =>
      makeQuery({
        _id: payrollId,
        employeeId: { _id: ownerEmpId, employeeCode: 'WS-1003', name: 'Priya Sharma' },
        period: '2026-12',
        basicSalary: 5000000,
        allowances: 2000000,
        deductions: 600000,
        netSalary: 6400000,
        status: 'processed',
        breakdown: {},
      });

    const idorRes = await request(app)
      .get(`/api/payroll/${payrollId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(idorRes.status, 403);

    const okRes = await request(app)
      .get(`/api/payroll/${payrollId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(okRes.status, 200);

    const pdfRes = await request(app)
      .get(`/api/payroll/${payrollId}/payslip`)
      .set('Authorization', `Bearer ${ownerToken}`);
    assert.equal(pdfRes.status, 200);
    assert.match(pdfRes.headers['content-type'], /application\/pdf/);
  });

  it('POST /api/jobs and POST /api/recruitment/apply handle RBAC and upload validation', async () => {
    const hrUser = makeUser('hr_manager');
    const deptId = new mongoose.Types.ObjectId();
    const jobId = new mongoose.Types.ObjectId();
    const appId = new mongoose.Types.ObjectId();
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    User.findById = () => makeQuery(hrUser);
    Department.findById = () => makeQuery({ _id: deptId, name: 'Engineering', isActive: true });
    Job.create = async (data) => ({ _id: jobId, ...data });
    Job.findById = () => makeQuery({ _id: jobId, title: 'Backend Engineer', status: 'open' });

    const jobRes = await request(app)
      .post('/api/jobs')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({
        title: 'Backend Engineer',
        description: 'Build Node.js and MongoDB microservices.',
        requiredSkills: ['Node.js', 'MongoDB'],
        departmentId: deptId.toString(),
      });
    assert.equal(jobRes.status, 201);

    const badFileRes = await request(app)
      .post('/api/recruitment/apply')
      .field('jobId', jobId.toString())
      .field('candidateName', 'Ananya Nair')
      .field('candidateEmail', 'ananya@example.com')
      .attach('resume', Buffer.from('not-a-pdf'), {
        filename: 'script.sh',
        contentType: 'application/x-sh',
      });
    assert.equal(badFileRes.status, 400);

    Application.create = async (data) => ({ _id: appId, ...data });
    Application.findById = () =>
      makeQuery({ _id: appId, jobId, candidateName: 'Ananya Nair', stage: 'applied' });

    const okApply = await request(app)
      .post('/api/recruitment/apply')
      .field('jobId', jobId.toString())
      .field('candidateName', 'Ananya Nair')
      .field('candidateEmail', 'ananya@example.com')
      .attach('resume', Buffer.from('%PDF-1.4 sample resume'), {
        filename: 'ananya-resume.pdf',
        contentType: 'application/pdf',
      });
    assert.equal(okApply.status, 201);
    assert.equal(okApply.body.application.stage, 'applied');
  });

  it('PUT /api/recruitment/applications/:id/stage moves candidate stage for hr_manager', async () => {
    const hrUser = makeUser('hr_manager');
    const appId = new mongoose.Types.ObjectId();
    const hrToken = jwt.sign({ id: hrUser._id.toString(), role: 'hr_manager' }, process.env.JWT_SECRET);

    const appDoc = {
      _id: appId,
      stage: 'applied',
      notes: '',
      async save() {
        return this;
      },
    };

    User.findById = () => makeQuery(hrUser);
    Application.findById = () => makeQuery(appDoc);

    const res = await request(app)
      .put(`/api/recruitment/applications/${appId}/stage`)
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ stage: 'interview', notes: 'Technical round scheduled' });

    assert.equal(res.status, 200);
    assert.equal(res.body.application.stage, 'interview');
  });
});
