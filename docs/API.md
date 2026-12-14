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

## Planned Endpoints (Phase 2 – Phase 5)

| Phase | Method | Endpoint | Role | Purpose |
|---|---|---|---|---|
| P2 | POST | `/api/attendance/check-in` | authenticated | Record daily check-in |
| P2 | POST | `/api/attendance/check-out` | authenticated | Record daily check-out |
| P2 | GET | `/api/attendance` | authenticated (scoped) | Attendance history & report |
| P2 | POST | `/api/leaves` | authenticated | Submit leave request |
| P2 | PUT | `/api/leaves/:id/approve` | `super_admin`, `hr_manager`, `dept_manager` | Approve / reject leave |
| P3 | POST | `/api/payroll/generate` | `super_admin`, `hr_manager` | Generate payroll (paise integers) |
| P3 | GET | `/api/payroll/:id` | authenticated (ownership check) | View permitted payslip |
| P3 | POST | `/api/recruitment/apply` | public / authenticated | Submit candidate application |
| P5 | POST | `/api/ai/chat` | authenticated (own data only) | AI HR assistant |
| P5 | POST | `/api/ai/resume-analyze` | `super_admin`, `hr_manager` | Analyze uploaded resume (advisory only) |
