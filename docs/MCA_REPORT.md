# WorkSphere AI – MCA Project Report

**Title:** WorkSphere AI: Smart Employee & Human Resource Management System  
**Stack:** MongoDB, Express.js, React 18 (Vite + Tailwind CSS), Node.js, Generative AI (Gemini / OpenAI-compatible)

---

## 1. Abstract
WorkSphere AI is a full-stack Human Resource Management System (HRMS) built on the MERN stack with an embedded Responsible AI Assistant. Traditional HR workflows across mid-sized organizations rely on fragmented spreadsheets for employee directories, attendance tracking, leave approvals, payroll generation, recruitment, and appraisal cycles. WorkSphere AI centralizes these operations under a single role-based web platform (`super_admin`, `hr_manager`, `dept_manager`, and `employee`) while providing assistive AI capabilities—an employee self-service HR chatbot, advisory resume-to-job matching, plain-language report summaries, and grounded performance feedback drafting—designed so human reviewers always retain final decision-making authority.

## 2. Problem Statement & Objectives
- **Eliminate fragmented HR data** across spreadsheets by storing employees, departments, attendance logs, leaves, payroll runs, jobs, tasks, and performance reviews in MongoDB with clean relational references.
- **Enforce strict data privacy & RBAC** so employees only access their own records, department managers access their team scope, and HR/Super Admin oversee organization-wide workflows.
- **Automate repetitive HR operations** including daily check-in/check-out duration tracking, leave quota deduction, integer-paise monthly payroll computation, PDF payslip generation, and analytics CSV exports.
- **Integrate Responsible AI assistance** without exposing API keys in the browser or allowing automated AI decisions on hiring, promotions, or salary changes.

## 3. System Architecture
```text
[ React + Vite + Tailwind UI ]  <-- HTTPS / JWT Bearer -->  [ Express REST API ]
                                                                   |
     +-----------------------------+-------------------------------+
     |                             |                               |
[ Mongoose ODM ]          [ PDFKit / Storage ]            [ aiService (Zod) ]
     |                             |                               |
[ MongoDB Atlas ]       [ Cloudinary / Local Disk ]   [ Gemini / OpenAI / Fallback ]
```

### Core Technologies
- **Backend**: Node.js, Express `4.19`, Mongoose `9.x`, Zod `4.x`, `bcryptjs`, `jsonwebtoken`, Helmet, CORS, `express-rate-limit`, Multer, PDFKit, Nodemailer.
- **Frontend**: React `18`, Vite `5`, React Router `6`, Tailwind CSS `3`, Axios, Recharts, Lucide React icons.
- **Testing**: Node built-in test runner + Supertest (API/RBAC/IDOR/security) and Vitest + React Testing Library (UI & route guards).

## 4. Database Design (Core Collections)
| Collection | Purpose | Key References |
|---|---|---|
| `users` | Auth credentials, role, `employeeId`, reset tokens | `Employee` |
| `employees` | Staff directory, code, designation, `baseSalaryPaise`, manager | `Department`, `User` |
| `departments` | Org units, active state, department head | `Employee` |
| `attendances` | Daily date key, check-in/out timestamps, `workMinutes`, status | `Employee` |
| `leaves` | Leave type, date range, days, `approvalStatus`, reviewer | `Employee`, `User` |
| `notifications` | In-app alerts with read tracking | `User` |
| `salarystructures` & `payrolls` | Allowances, PF/tax, unpaid leave deductions, net paise pay | `Employee` |
| `jobs` & `applications` | Open postings, candidate pipeline stage, uploaded resume ref | `Department`, `Job` |
| `performances` & `tasks` | Appraisal periods, goals, self-summary, assigned work items | `Employee`, `User` |
| `conversations` | Persistent per-user AI chat history | `User` |
| `auditlogs` | Immutable audit trail of sensitive mutations & AI usage | `User` |

## 5. Implemented Modules (Phases 1–6)
1. **Phase 1 – Foundation, Auth & Directory**: JWT login, forgot/reset password, 4-role RBAC, user management, department CRUD, and employee directory with scoped access.
2. **Phase 2 – Attendance, Leaves & Notifications**: Daily check-in/out with server-side half-day flagging (`< 240` min), exception overrides, overlapping-date leave checks, quota summary, and notification center.
3. **Phase 3 – Payroll, PDF Payslips & Recruitment**: Integer-paise salary breakdown, duplicate-run protection, PDFKit payslip streaming, public job application upload with PDF/DOCX validation, and Kanban/stage transitions.
4. **Phase 4 – Performance, Tasks & Analytics**: Goal tracking, employee self-review, manager rating flow, task assignment & progress auto-completion, Recharts analytics dashboards, and formula-safe CSV export.
5. **Phase 5 – Responsible AI Assistant**: Server-side `aiService` with Gemini (`AIza`/`AQ.`) and OpenAI-compatible support plus deterministic fallback, per-user HR chatbot, advisory resume matcher, editable report narrative summaries, and grounded feedback drafting.
6. **Phase 6 – Testing, Security & Deployment**: IDOR & magic-byte upload tests, UI Vitest suite, Render/Vercel/Netlify deployment manifests, and security audit documentation.

## 6. Testing & Verification Summary
- **Backend API & Security Suite (`npm test`)**: 41 tests across 9 suites covering Auth, RBAC, Attendance, Leaves, Payroll math/PDFs, Recruitment, Performance/Tasks/CSV safety, AI boundaries, IDOR prevention, CORS/Helmet headers, and magic-byte upload checks.
- **Frontend UI Suite (`npm run test:client`)**: Vitest + React Testing Library verifying login form validation, `ProtectedRoute` role redirection, and `AssistantPage` / `AiChatDrawer` UX behavior.
- **Production Bundle (`npm run build`)**: Clean Vite production build outputting `client/dist`.

## 7. Future Enhancements
- GPS geofenced attendance verification & webcam face-recognition check-in.
- Biometric hardware sync and automated tax-slab compliance modules.
- Automated Playwright browser E2E CI pipeline on GitHub Actions.
