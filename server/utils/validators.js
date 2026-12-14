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

module.exports = {
  ROLES,
  EMPLOYEE_STATUSES,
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
};
