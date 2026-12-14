# WorkSphere AI

Smart Employee & Human Resource Management System (MERN Stack + AI Assistant).

## Project Structure

```text
worksphere-ai/
├── client/                     # React + Vite + Tailwind CSS frontend
│   └── src/
│       ├── assets/             # Static assets (images, icons)
│       ├── components/         # Reusable UI components (Alert, Icons, StatCard)
│       ├── context/            # AuthContext (JWT session & role state)
│       ├── features/           # Feature modules (Phase 2+ attendance, leave, payroll, AI)
│       ├── hooks/              # Custom React hooks
│       ├── layouts/            # DashboardLayout (role-aware sidebar & navigation)
│       ├── pages/
│       │   ├── admin/          # AdminDashboard, UsersPage
│       │   ├── auth/           # LoginPage (login, forgot/reset password)
│       │   ├── departments/    # DepartmentsPage
│       │   ├── employee/       # EmployeeDashboard, ProfilePage
│       │   ├── employees/      # EmployeesPage (directory & onboarding)
│       │   ├── hr/             # HrDashboard
│       │   └── manager/        # ManagerDashboard
│       ├── routes/             # ProtectedRoute (auth & role guards)
│       ├── services/           # Axios API clients (api, auth, user, employee, department, report)
│       ├── utils/              # Formatting & error helpers
│       ├── App.jsx
│       └── main.jsx
├── docs/
│   ├── API.md                  # REST API contract (Phase 1 implemented + Phase 2-5 planned)
│   └── PHASES.md               # 6-Phase team roadmap & ownership
├── scripts/
│   └── dev.js                  # Runs backend & frontend concurrently
├── server/                     # Node.js + Express + MongoDB backend
│   ├── config/                 # db.js, ai.js
│   ├── controllers/            # auth, user, department, employee, report
│   ├── middleware/             # authenticate, authorize, validate, rateLimiters, errorHandler
│   ├── models/                 # User, Employee, Department, AuditLog
│   ├── routes/                 # Modular Express routers mounted under /api
│   ├── services/               # auditService (Phase 2+: payroll, notification, ai)
│   ├── tests/                  # Node test runner + Supertest API & validator tests
│   ├── uploads/                # Temporary local uploads
│   ├── utils/                  # asyncHandler, escapeRegex, seed, validators
│   ├── .env.example
│   ├── app.js
│   └── server.js
└── package.json                # Root workspace scripts
```

## Quick Start

1. **Configure Environment**
   - Ensure `server/.env` exists (copy from `server/.env.example`) and set `MONGO_URI` and `JWT_SECRET`.
2. **Install Dependencies** (first time only)
   ```powershell
   npm run install:all
   ```
3. **Seed Initial Database** (Super Admin, departments, and demo accounts)
   ```powershell
   npm run seed
   ```
4. **Run Backend + Frontend Together**
   ```powershell
   npm run dev
   ```
   - Frontend: `http://localhost:5173`
   - Backend API: `http://localhost:5000/api/health`

## Other Useful Commands
- `npm test` — Run backend unit & Supertest API tests
- `npm run build` — Build frontend production bundle (`client/dist`)
- `npm run dev:server` / `npm run dev:client` — Run backend or frontend individually

## Seeded Demo Accounts
| Role | Email | Password |
|---|---|---|
| Super Admin | `admin@worksphere.ai` | `Admin@1234` |
| HR Manager | `hr@worksphere.ai` | `Demo@1234` |
| Dept Manager | `manager@worksphere.ai` | `Demo@1234` |
| Employee | `employee@worksphere.ai` | `Demo@1234` |
