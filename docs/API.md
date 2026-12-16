# WorkSphere AI – API Contract

Frontend aur backend dono is contract ko follow karein. Naya endpoint add karne se pehle is file ko update karein.

- **Base URL:** `/api` (Vite dev proxy -> `http://localhost:5000/api`)
- **Auth Header:** `Authorization: Bearer <jwt_token>`
- **Roles:** `super_admin`, `hr_manager`, `dept_manager`, `employee`
- **Standard Error Response:** `{ "message": "...", "errors"?: [...] }`

---

## Phase 0 / System

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/health` | public | — | `{ status: "ok" }` |

---

## Phase 1 – Authentication, Users & RBAC

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| POST | `/api/auth/login` | public (rate-limited) | `{ email, password }` | `{ token, user }` |
| GET | `/api/auth/me` | authenticated | — | `{ user, employee }` |
| POST | `/api/auth/logout` | authenticated | — | `{ message }` |
| POST | `/api/auth/forgot-password` | public (rate-limited) | `{ email }` | `{ message, resetToken? }` (token only in non-prod) |
| POST | `/api/auth/reset-password` | public (rate-limited) | `{ token, newPassword }` | `{ message }` |
| POST | `/api/auth/change-password` | authenticated | `{ currentPassword, newPassword }` | `{ message }` |
| GET | `/api/users` | `super_admin` | Query: `?role=&isActive=&search=` | `{ users, total }` |
| POST | `/api/users` | `super_admin` | `{ name, email, password, role, employeeId? }` | `{ user }` |
| PUT | `/api/users/:id` | `super_admin` | `{ name?, role?, isActive?, employeeId? }` | `{ user }` |
| DELETE | `/api/users/:id` | `super_admin` | — (soft deactivate `isActive=false`) | `{ message, user }` |

---

## Phase 1 – Departments & Employees

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/departments` | authenticated | Query: `?includeInactive=true` | `{ departments }` |
| GET | `/api/departments/:id` | authenticated | — | `{ department, employeeCount }` |
| POST | `/api/departments` | `super_admin`, `hr_manager` | `{ name, description?, managerId? }` | `{ department }` |
| PUT | `/api/departments/:id` | `super_admin`, `hr_manager` | `{ name?, description?, managerId?, isActive? }` | `{ department }` |
| DELETE | `/api/departments/:id` | `super_admin`, `hr_manager` | — | `{ message, department }` |
| GET | `/api/employees` | authenticated (role-scoped) | Query: `?departmentId=&status=&search=&page=&limit=` | `{ employees, total, page, totalPages }` |
| GET | `/api/employees/:id` | `super_admin`, `hr_manager`, `dept_manager` (own dept), `employee` (self) | — | `{ employee }` |
| POST | `/api/employees` | `super_admin`, `hr_manager` | `{ employeeCode, name, email, departmentId, designation, joiningDate, phone?, address?, baseSalaryPaise?, createUser?, password?, role? }` | `{ employee, user? }` |
| PUT | `/api/employees/:id` | `super_admin`, `hr_manager`, `employee` (phone/address only) | Partial employee fields | `{ employee }` |
| DELETE | `/api/employees/:id` | `super_admin`, `hr_manager` | `{ exitDate?, exitReason? }` (deactivates employee & linked user) | `{ message, employee }` |
| GET | `/api/reports/overview` | authenticated (role-scoped) | — | `{ stats, departmentBreakdown, recentEmployees }` |

### Role Scoping Rules (Phase 1)
- `super_admin` & `hr_manager`: Full access to all employees and departments.
- `dept_manager`: Reads employees within departments they manage (or their own department), plus self.
- `employee`: Reads/updates only own contact details (`phone`, `address`) via `/api/employees/:id` and `/api/auth/me`.

---

## Phase 2 – Attendance, Leaves & Notifications

### Attendance

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| POST | `/api/attendance/check-in` | authenticated (linked employee) | `{ location?, notes?, verificationMethod? }` | `{ attendance }` |
| POST | `/api/attendance/check-out` | authenticated (linked employee) | `{ location?, notes? }` | `{ attendance }` |
| GET | `/api/attendance` | authenticated (role-scoped) | Query: `?employeeId=&departmentId=&from=&to=&status=&page=&limit=` | `{ records, todayRecord, summary, total, page, totalPages }` |
| PUT | `/api/attendance/:id/exception` | `super_admin`, `hr_manager`, `dept_manager` (own dept) | `{ status?, exceptionNote?, workMinutes? }` | `{ attendance }` |

### Leaves

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/leaves/balances` | authenticated (`?employeeId=` scoped) | Query: `?employeeId=&year=` | `{ year, balances }` |
| GET | `/api/leaves` | authenticated (role-scoped) | Query: `?status=&leaveType=&employeeId=&departmentId=&page=&limit=` | `{ leaves, total, page, totalPages }` |
| POST | `/api/leaves` | authenticated (linked employee) | `{ leaveType, fromDate, toDate, reason }` | `{ leave }` |
| PUT | `/api/leaves/:id/approve` | `super_admin`, `hr_manager`, `dept_manager` (own dept) | `{ action: "approve" \| "reject", rejectionReason? }` | `{ leave }` |
| PUT | `/api/leaves/:id/cancel` | authenticated (owner only, pending only) | — | `{ leave }` |

### Notifications

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/notifications` | authenticated (own only) | Query: `?unreadOnly=true&limit=20` | `{ notifications, unreadCount }` |
| PUT | `/api/notifications/:id/read` | authenticated (owner only) | — | `{ notification }` |
| PUT | `/api/notifications/read-all` | authenticated | — | `{ updatedCount }` |

---

## Phase 3 – Payroll & Recruitment

### Payroll

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/payroll/structures` | `super_admin`, `hr_manager` | — | `{ structures }` |
| PUT | `/api/payroll/structures/:employeeId` | `super_admin`, `hr_manager` | `{ basicPaise, hraPaise?, conveyancePaise?, specialAllowancePaise?, pfDeductionPaise?, professionalTaxPaise?, otherDeductionsPaise? }` | `{ structure }` |
| POST | `/api/payroll/generate` | `super_admin`, `hr_manager` | `{ period: "YYYY-MM", employeeId? }` | `{ generatedCount, payrolls }` |
| GET | `/api/payroll` | authenticated (scoped to self for non-HR) | Query: `?period=&status=&employeeId=` | `{ payrolls, summary }` |
| GET | `/api/payroll/:id` | `super_admin`, `hr_manager`, owner employee | — | `{ payroll }` |
| PUT | `/api/payroll/:id/status` | `super_admin`, `hr_manager` | `{ status: "processed" \| "paid" }` | `{ payroll }` |
| GET | `/api/payroll/:id/payslip` | `super_admin`, `hr_manager`, owner employee | — | Binary `application/pdf` payslip |

### Recruitment

| Method | Endpoint | Role | Request | Response |
|---|---|---|---|---|
| GET | `/api/jobs` | authenticated | Query: `?status=&departmentId=` | `{ jobs }` |
| POST | `/api/jobs` | `super_admin`, `hr_manager` | `{ title, description, requiredSkills?, departmentId, location?, employmentType?, openings?, status? }` | `{ job }` |
| PUT | `/api/jobs/:id` | `super_admin`, `hr_manager` | Partial job fields | `{ job }` |
| DELETE | `/api/jobs/:id` | `super_admin`, `hr_manager` | — (closes job) | `{ job }` |
| GET | `/api/recruitment/applications` | `super_admin`, `hr_manager`, `dept_manager` (own dept) | Query: `?jobId=&stage=&search=` | `{ applications }` |
| POST | `/api/recruitment/apply` | public / authenticated (`multipart/form-data`) | `jobId`, `candidateName`, `candidateEmail`, `phone?`, `coverNote?`, `resume` (PDF/DOC/DOCX <= 5MB) | `{ application }` |
| PUT | `/api/recruitment/applications/:id/stage` | `super_admin`, `hr_manager` | `{ stage, notes? }` | `{ application }` |
| GET | `/api/recruitment/applications/:id/resume` | `super_admin`, `hr_manager`, `dept_manager` (own dept) | — | File download or Cloudinary redirect |

---

## Planned Endpoints (Phase 4 – Phase 5)

| Phase | Method | Endpoint | Role | Purpose |
|---|---|---|---|---|
| P5 | POST | `/api/ai/chat` | authenticated (own data only) | AI HR assistant |
| P5 | POST | `/api/ai/resume-analyze` | `super_admin`, `hr_manager` | Analyze uploaded resume (advisory only) |
