const { z } = require('zod');

const ROLES = ['super_admin', 'hr_manager', 'dept_manager', 'employee'];
const EMPLOYEE_STATUSES = ['active', 'on_leave', 'exited'];
const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, 'Invalid ObjectId format');

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(10, 'Reset token is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const createUserSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters'),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(ROLES).default('employee'),
  employeeId: objectIdSchema.nullable().optional(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(2).optional(),
  role: z.enum(ROLES).optional(),
  isActive: z.boolean().optional(),
  employeeId: objectIdSchema.nullable().optional(),
});

const createDepartmentSchema = z.object({
  name: z.string().trim().min(2, 'Department name is required'),
  description: z.string().trim().max(500).optional().default(''),
  managerId: objectIdSchema.nullable().optional(),
});

const updateDepartmentSchema = z.object({
  name: z.string().trim().min(2).optional(),
  description: z.string().trim().max(500).optional(),
  managerId: objectIdSchema.nullable().optional(),
  isActive: z.boolean().optional(),
});

const documentItemSchema = z.object({
  title: z.string().trim().min(1),
  url: z.string().trim().url('Document URL must be valid'),
});

const createEmployeeSchema = z.object({
  employeeCode: z.string().trim().min(2, 'Employee code is required').toUpperCase(),
  name: z.string().trim().min(2, 'Employee name is required'),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  departmentId: objectIdSchema,
  designation: z.string().trim().min(2, 'Designation is required'),
  joiningDate: z.coerce.date(),
  baseSalaryPaise: z.number().int('Salary must be integer paise').min(0).optional().default(0),
  phone: z.string().trim().max(30).optional().default(''),
  address: z.string().trim().max(300).optional().default(''),
  status: z.enum(EMPLOYEE_STATUSES).optional().default('active'),
  documents: z.array(documentItemSchema).optional().default([]),
  createUser: z.boolean().optional().default(false),
  password: z.string().min(8).optional(),
  role: z.enum(ROLES).optional().default('employee'),
});

const updateEmployeeSchema = z.object({
  name: z.string().trim().min(2).optional(),
  email: z.string().trim().email().toLowerCase().optional(),
  departmentId: objectIdSchema.optional(),
  designation: z.string().trim().min(2).optional(),
  joiningDate: z.coerce.date().optional(),
  exitDate: z.coerce.date().nullable().optional(),
  exitReason: z.string().trim().max(300).optional(),
  baseSalaryPaise: z.number().int().min(0).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(300).optional(),
  status: z.enum(EMPLOYEE_STATUSES).optional(),
  documents: z.array(documentItemSchema).optional(),
  isActive: z.boolean().optional(),
});

const ATTENDANCE_STATUSES = ['present', 'late', 'half_day', 'absent', 'on_leave'];
const LEAVE_TYPES = ['casual', 'sick', 'earned', 'unpaid'];

const locationSchema = z
  .object({
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    label: z.string().trim().max(120).optional().default(''),
  })
  .nullable()
  .optional();

const checkInSchema = z.object({
  location: locationSchema,
  notes: z.string().trim().max(250).optional().default(''),
  verificationMethod: z.enum(['web', 'gps', 'face']).optional().default('web'),
});

const checkOutSchema = z.object({
  location: locationSchema,
  notes: z.string().trim().max(250).optional(),
});

const attendanceExceptionSchema = z.object({
  status: z.enum(ATTENDANCE_STATUSES).optional(),
  exceptionNote: z.string().trim().min(3, 'Exception note is required').max(300),
  workMinutes: z.number().int().min(0).max(1440).optional(),
});

const createLeaveSchema = z.object({
  leaveType: z.enum(LEAVE_TYPES),
  fromDate: z.coerce.date(),
  toDate: z.coerce.date(),
  reason: z.string().trim().min(5, 'Please provide a brief reason (at least 5 characters)').max(400),
});

const reviewLeaveSchema = z.object({
  action: z.enum(['approve', 'reject']),
  rejectionReason: z.string().trim().max(300).optional().default(''),
});

const REVIEW_LEAVE_ACTIONS = ['approve', 'reject'];
const APPLICATION_STAGES = ['applied', 'screening', 'interview', 'offer', 'hired', 'rejected'];
const JOB_STATUSES = ['open', 'closed', 'draft'];
const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'internship', 'contract'];

const salaryStructureSchema = z.object({
  basicPaise: z.number().int('Basic salary must be integer paise').min(0),
  hraPaise: z.number().int().min(0).optional().default(0),
  conveyancePaise: z.number().int().min(0).optional().default(0),
  specialAllowancePaise: z.number().int().min(0).optional().default(0),
  pfDeductionPaise: z.number().int().min(0).optional().default(0),
  professionalTaxPaise: z.number().int().min(0).optional().default(0),
  otherDeductionsPaise: z.number().int().min(0).optional().default(0),
});

const generatePayrollSchema = z.object({
  period: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Period must be YYYY-MM'),
  employeeId: objectIdSchema.optional(),
});

const updatePayrollStatusSchema = z.object({
  status: z.enum(['processed', 'paid']),
});

const createJobSchema = z.object({
  title: z.string().trim().min(2, 'Job title is required').max(120),
  description: z.string().trim().min(10, 'Job description must be at least 10 characters'),
  requiredSkills: z.array(z.string().trim().min(1)).optional().default([]),
  departmentId: objectIdSchema,
  location: z.string().trim().max(100).optional().default('Mumbai / Hybrid'),
  employmentType: z.enum(EMPLOYMENT_TYPES).optional().default('full_time'),
  openings: z.number().int().min(1).max(100).optional().default(1),
  status: z.enum(JOB_STATUSES).optional().default('open'),
});

const updateJobSchema = createJobSchema.partial();

const applyJobSchema = z.object({
  jobId: objectIdSchema,
  candidateName: z.string().trim().min(2, 'Candidate name is required').max(120),
  candidateEmail: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().max(30).optional().default(''),
  coverNote: z.string().trim().max(1000).optional().default(''),
});

const updateStageSchema = z.object({
  stage: z.enum(APPLICATION_STAGES),
  notes: z.string().trim().max(500).optional(),
});

const GOAL_STATUSES = ['not_started', 'in_progress', 'completed'];
const REVIEW_STATUSES = ['draft', 'submitted', 'completed'];
const TASK_PRIORITIES = ['low', 'medium', 'high'];
const TASK_STATUSES = ['todo', 'in_progress', 'review', 'completed'];

const goalItemSchema = z.object({
  title: z.string().trim().min(2, 'Goal title is required').max(150),
  description: z.string().trim().max(400).optional().default(''),
  targetDate: z.coerce.date().nullable().optional(),
  status: z.enum(GOAL_STATUSES).optional().default('not_started'),
});

const createPerformanceSchema = z.object({
  employeeId: objectIdSchema,
  reviewPeriod: z.string().trim().min(2, 'Review period is required').max(40),
  goals: z.array(goalItemSchema).optional().default([]),
  rating: z.number().min(1).max(5).nullable().optional(),
  feedback: z.string().trim().max(1500).optional().default(''),
  selfSummary: z.string().trim().max(1500).optional().default(''),
  status: z.enum(REVIEW_STATUSES).optional().default('draft'),
});

const updatePerformanceSchema = z.object({
  reviewPeriod: z.string().trim().min(2).max(40).optional(),
  goals: z.array(goalItemSchema).optional(),
  rating: z.number().min(1).max(5).nullable().optional(),
  feedback: z.string().trim().max(1500).optional(),
  selfSummary: z.string().trim().max(1500).optional(),
  status: z.enum(REVIEW_STATUSES).optional(),
});

const createTaskSchema = z.object({
  title: z.string().trim().min(2, 'Task title is required').max(160),
  description: z.string().trim().max(1000).optional().default(''),
  assignedTo: objectIdSchema,
  deadline: z.coerce.date(),
  priority: z.enum(TASK_PRIORITIES).optional().default('medium'),
  status: z.enum(TASK_STATUSES).optional().default('todo'),
  progress: z.number().int().min(0).max(100).optional().default(0),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(160).optional(),
  description: z.string().trim().max(1000).optional(),
  assignedTo: objectIdSchema.optional(),
  deadline: z.coerce.date().optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  progress: z.number().int().min(0).max(100).optional(),
});

const aiChatSchema = z.object({
  message: z.string().trim().min(2, 'Please enter a question').max(600),
});

const aiResumeAnalyzeSchema = z.object({
  applicationId: objectIdSchema,
  resumeText: z.string().trim().max(15000).optional().default(''),
});

const aiReportSummarySchema = z.object({
  focus: z
    .enum(['overview', 'attendance', 'leaves', 'payroll', 'tasks'])
    .optional()
    .default('overview'),
});

const aiFeedbackDraftSchema = z.object({
  performanceId: objectIdSchema,
  tone: z.enum(['constructive', 'balanced', 'appreciative']).optional().default('balanced'),
});

module.exports = {
  ROLES,
  EMPLOYEE_STATUSES,
  ATTENDANCE_STATUSES,
  LEAVE_TYPES,
  REVIEW_LEAVE_ACTIONS,
  APPLICATION_STAGES,
  JOB_STATUSES,
  EMPLOYMENT_TYPES,
  GOAL_STATUSES,
  REVIEW_STATUSES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  createUserSchema,
  updateUserSchema,
  createDepartmentSchema,
  updateDepartmentSchema,
  createEmployeeSchema,
  updateEmployeeSchema,
  checkInSchema,
  checkOutSchema,
  attendanceExceptionSchema,
  createLeaveSchema,
  reviewLeaveSchema,
  salaryStructureSchema,
  generatePayrollSchema,
  updatePayrollStatusSchema,
  createJobSchema,
  updateJobSchema,
  applyJobSchema,
  updateStageSchema,
  createPerformanceSchema,
  updatePerformanceSchema,
  createTaskSchema,
  updateTaskSchema,
  aiChatSchema,
  aiResumeAnalyzeSchema,
  aiReportSummarySchema,
  aiFeedbackDraftSchema,
};
