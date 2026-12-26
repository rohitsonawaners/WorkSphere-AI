# WorkSphere AI – End-to-End QA Report

**Environment:** Local Express API (`http://127.0.0.1:5050`) + Vite React Client (`http://127.0.0.1:4174`) + Isolated Local MongoDB (`mongodb://127.0.0.1:27017/worksphere_qa`, seeded with dummy accounts only)  
**Test Date:** 26 Dec 2026  
**Code Changes Made:** None (QA discovery & reporting only)

---

## 1. Executive Summary

- **Total Defect Count:** **19** (`0` Critical, **6** High, **9** Medium, **4** Low)
- **Live API & Security Probes (`qa_api_suite.mjs` + `qa_extra_checks.mjs` + rate-limit check):** 30 checks executed — **22 Pass**, **8 Fail**
- **Browser E2E & Responsive Checks (Pass A + Pass B + Server-Down check at `1920px`, `1366px`, `768px`, `390px`):** Core authentication, RBAC route guards, CRUD workflows, PDF generation, CSV export, AI Assistant, and zero-console-error checks passed functionally; **11 UI/UX, responsive, and error-handling bugs** were identified and screenshotted.
- **Not Tested Items (with reasons):**
  - `dept_manager` full browser UI walkthrough (API RBAC/scoping/approval were tested via API; `manager@worksphere.ai` browser dashboard rendering was not separately walked through).
  - Real system-clock midnight / cross-timezone attendance transition (`getTodayDateKey` server local time vs client timezone) — requires clock mocking or multi-timezone container.
  - Public unauthenticated job-apply UI page (no public `/apply` route exists in `App.jsx`; resume upload was tested via `POST /api/recruitment/apply` API and HR `Add candidate` modal).
  - Table column sorting & multi-page UI pagination beyond single-page seeded counts (no column sort or pagination controls are rendered in `/users` or `/employees` UI).

### System Inventory Verified
- **Roles:** `super_admin`, `hr_manager`, `dept_manager`, `employee`
- **Client Pages (`client/src/App.jsx`):** `/login`, `/admin`, `/users`, `/hr`, `/manager`, `/employee`, `/employees`, `/departments`, `/attendance`, `/leaves`, `/payroll`, `/recruitment`, `/performance`, `/tasks`, `/reports`, `/assistant`, `/profile`
- **API Route Groups (`server/routes/index.js`):** `/health`, `/auth`, `/users`, `/departments`, `/employees`, `/attendance`, `/leaves`, `/notifications`, `/payroll`, `/jobs`, `/recruitment`, `/performances`, `/tasks`, `/reports`, `/ai`

---

## 2. Defect Log

| ID | Module | Severity | Steps to Reproduce | Expected Result | Actual Result | Suggested Fix |
|---|---|---|---|---|---|---|
| **QA-BUG-01** | Auth / Session / Error Handling | **High** | Log in as HR Manager on `/hr`, stop backend (`:5050`) or trigger `429` via rapid reloads, and refresh `/hr`. | Show an inline network/service error banner with a `Retry` button while preserving the local JWT until a `401` is received. | `AuthContext.jsx` catches any non-`401` error in `refreshProfile()`, wipes `localStorage.removeItem('token')`, and silently redirects to `/login` with no error notice. | Only remove `token` in `AuthContext.jsx` when `err.response?.status === 401`; otherwise keep session state and show a retryable connection error state. |
| **QA-BUG-02** | UI / Tables (`/users`, `/payroll`, `/performance`) | **High** | Go to `/users`, `/payroll`, or `/performance` at `1366x768` and click any row's `...` Actions button. | Actions dropdown menu (`Deactivate user`, `Mark as paid`, `Review & goals`) appears visibly over the table row. | Menu opens in DOM (`aria-expanded="true"`) and captures clicks, but is visually clipped/invisible inside the table's `overflow-x-auto` wrapper. (Works on `/employees` & `/departments`.) | Render the `...` row menu via a React portal (or fixed positioning outside `overflow-x-auto`) or add bottom clearance inside the table container. |
| **QA-BUG-03** | UI / Recruitment (`/recruitment`) | **High** | Open `/recruitment` with a candidate card (`Ananya Nair`) in `Screening` and view at `1920px`, `1366px`, `768px`, or `390px`. | Candidate card metadata and `Match` button fit cleanly inside the column card without wrapping dates onto 3 lines or overflowing. | Even at `1920px`, the `<main>` container caps at `1008px`, squeezing 6 Kanban columns to ~150px width; date wraps onto 3 lines and `Match` button overflows past the card border into `Interview`. | Make the Kanban board horizontally scrollable with minimum column width (`min-w-[230px]`) and wrap the card footer actions with `flex-wrap`. |
| **QA-BUG-04** | UI / Reports Responsive (`/reports`) | **High** | Resize browser to `768x1024` and open `/reports`. | Header action buttons wrap cleanly and the page fits within `768px` with zero horizontal scroll. | Fixed `220px` sidebar stays open at `md:` (`768px`) and the 5 export/AI buttons stay on one row, squeezing `"Reports & analytics"` to ~70px, clipping `Leaves CSV`, pushing `Payroll CSV` off-screen, and overflowing the page horizontally. | Add `flex-wrap` to the Reports action group and consider moving sidebar drawer breakpoint from `md:` to `lg:` (`1024px`). |
| **QA-BUG-05** | Security / NoSQL Injection (`GET` queries) | **High** | Call `GET /api/leaves?status[$ne]=approved` or `GET /api/employees?status[$ne]=exited` with an authenticated token. | Reject non-string query operators (`400`) or coerce query params strictly to strings before building Mongoose filters. | Express parses `status[$ne]` as `{ $ne: ... }` and passes it directly into `Leave.find(filter)` / `Employee.find(filter)`, returning `200 OK` with operator-filtered records. | Validate query parameters with Zod (`z.string()`) or add a middleware rejecting plain-object values on `req.query`. |
| **QA-BUG-06** | Auth / Security (`POST /api/auth/logout`) | **High** | Sign in, call `POST /api/auth/logout`, then replay the same `Authorization: Bearer <token>` on `GET /api/auth/me`. | Logged-out JWT should be invalidated server-side (`401`). | `POST /api/auth/logout` only records an audit entry; `/api/auth/me` continues returning `200 OK` until JWT expiration. | Add a `tokenVersion` counter on `User` (incremented on logout and password reset/change) and verify it in `authenticate.js`. |
| **QA-BUG-07** | Security / Validation (`Employees`) | **Medium** | Call `POST /api/employees` with `documents: [{ title: "Bad Link", url: "javascript:alert(1)" }]`. | Reject non-HTTP(S) URLs with `400`. | Returns `201 Created` and saves `javascript:alert(1)` because `documentItemSchema` uses Zod `.url()` without restricting protocol. | Refine `documentItemSchema.url` to require `http:` or `https:` protocol only (`new URL(v).protocol`). |
| **QA-BUG-08** | Auth / Security (`Forgot Password`) | **Medium** | Call `POST /api/auth/forgot-password` with `{ "email": "hr@worksphere.ai" }` while `NODE_ENV=development`. | Reset token should only be sent out-of-band (email), never exposed in public HTTP JSON. | Returns `resetToken` directly in JSON when `NODE_ENV !== 'production'`. If a staging/prod server omits `NODE_ENV=production`, anyone knowing an email can reset that account. | Gate dev reset token output behind an explicit opt-in flag (`EXPOSE_DEV_RESET_TOKEN=true` + non-production) or log to server stdout only. |
| **QA-BUG-09** | Business Logic (`Leaves`) | **Medium** | Apply for `casual` leave from `2026-12-31` to `2027-01-03` (4 days), approve it, and check `GET /api/leaves/balances?year=2026`. | Only `1` day (`2026-12-31`) should count against 2026 casual balance and `3` days against 2027. | All `4` days are deducted from 2026 (`remaining` dropped from `10` to `6`), and `computeEmployeeBalances` filters `fromDate` only instead of clipping overlapping days to `[yearStart, yearEnd]`. | Query overlapping leaves (`fromDate <= yearEnd && toDate >= yearStart`) and count only the intersected days inside each calendar year. |
| **QA-BUG-10** | Validation (`Dates`) | **Medium** | Submit `POST /api/leaves` with `fromDate: "2026-02-31", toDate: "2026-02-31"`. | Return `400` invalid calendar date error. | JavaScript `new Date("2026-02-31")` silently overflows to `2026-03-03T00:00:00.000Z` and creates the leave (`201 Created`). | Validate strict `YYYY-MM-DD` calendar dates (ensuring parsed month/day match input) before coercing to `Date`. |
| **QA-BUG-11** | Business Logic (`Payroll`) | **Medium** | Mark a `2026-12` payroll record `paid` via `PUT /api/payroll/:id/status`, then send `{ "status": "processed" }`. | Reject status downgrade once marked `paid` (`400` or `409`). | Returns `200 OK` and reverts a `paid` payroll back to `processed`, bypassing the `paid` lock in `generatePayroll`. | Block transitioning from `'paid'` back to `'processed'` in `payroll.controller.js`. |
| **QA-BUG-12** | Validation (`Max String Lengths`) | **Medium** | Call `POST /api/employees` with a 2,000-character `name` and 2,000-character `designation`. | Reject oversized strings (`400`). | Returns `201 Created` and stores 2,000-char values (missing `.max()` limits on `createEmployeeSchema`, `createUserSchema`, `createDepartmentSchema`, `createJobSchema.description`). | Add sensible `.max()` bounds (e.g. `120` on names/designations/departments, `5000` on descriptions) in `server/utils/validators.js`. |
| **QA-BUG-13** | UI / `Select` Component | **Medium** | Open `Generate payroll`, `Post a new job`, or `Performance review` modals, or view filter selects on `/attendance` and `/leaves`. | Select text and dropdown indicator sit cleanly on one centered line matching adjacent inputs' `40px` height. | Custom `▼` indicator wraps onto a second line inside modal selects, and filter selects render taller with empty bottom space. | Use a proper right-aligned `ChevronDown` Lucide icon positioned absolutely inside `Select.jsx` (`appearance-none pr-8`) instead of text/caret wrapping, and normalize `h-10` height. |
| **QA-BUG-14** | UI / Dashboard Mobile (`/hr`) | **Medium** | Open `/hr` at `390x844` mobile viewport. | `Recent onboarding` table scrolls within its card container without overflowing the page. | `Recent onboarding` table overflows horizontally past `390px`, clipping `Open directory` (`Ope...`) and causing page-level horizontal scrolling. | Wrap the dashboard table in an `overflow-x-auto` container with `min-w-0` on parent flex/grid items (`DashboardLayout` / `HrDashboard`). |
| **QA-BUG-15** | HR UX (`Exited Employees`) | **Medium** | Mark an employee as `Exited` on `/employees`, then open `Generate payroll`, `Assign task`, or `Create performance review`. | Only `active` employees should appear (or be pre-selected) in operational assignment dropdowns. | Exited employee (`WS-1004`) remains selectable and was pre-selected by default in `Create performance review`. | Filter employee dropdown options to `status !== 'exited'` / `isActive !== false` across Payroll, Tasks, and Performance pages. |
| **QA-BUG-16** | UI / Modals | **Low** | Open modals on `/recruitment`, `/tasks`, or `/performance`. | Modal overlay (`bg-slate-900/30`) covers 100% of the viewport starting at `top: 0`. | Parent `space-y-5` adds `margin-top` to the fixed `<Modal>` element, leaving an undimmed ~24px strip across the top bar. | Render `<Modal>` via `createPortal(..., document.body)` or use `mt-0!` / place `<Modal>` outside `space-y-*` flow. |
| **QA-BUG-17** | UI / Toast Positioning | **Low** | Create/update/export records across `/users`, `/departments`, `/employees`, `/payroll`, `/tasks`, or `/performance`. | Feedback toasts should not block interactive top-right controls (`Ask AI`, Bell, User menu, primary CTA button). | Top-right toast stack overlaps the header bar and primary action button while visible. | Position toasts at `bottom-4 right-4` (or offset below header `top-16 right-4`) with compact width. |
| **QA-BUG-18** | UI / Login Server-Down & Token Wrap | **Low** | Submit `/login` while backend is offline, or trigger `Forgot Password` in dev mode. | Display user-friendly `"Unable to reach server. Please try again."` message; wrap reset token cleanly (`break-all`). | Shows raw Axios `"Network Error"` text; reset token wraps mid-string cleanly only via `break-all` across 2 lines in the alert. | Map `!err.response` in `extractErrorMessage` to `"Unable to connect to the server. Please check your connection."` |
| **QA-BUG-19** | UI / Mobile Payroll (`/payroll`) | **Low** | Open `/payroll` at `390x844` with a `Processed` payroll record. | Mobile card view should provide parity actions (`PDF` + `Mark as paid` for HR/Admin). | Desktop table provides `Mark as paid` via Actions menu, whereas `390px` mobile cards only render the `PDF` button. | Add `Mark as paid` button to mobile payroll cards for `super_admin` / `hr_manager` when `status === 'processed'`. |

---

## 3. Attached UI Bug Screenshots

### `QA-BUG-02`: Clipped/Invisible Row `...` Actions Menu on `/users`
![Users Actions Menu Clipped](qa-screenshots/bug-users-actions-menu-clipped.png)

### `QA-BUG-03`: Recruitment Kanban Card `Match` Overflow & 3-Line Date at `1920x1080`
![Recruitment Kanban Overflow](qa-screenshots/bug-recruitment-kanban-card-overflow.png)

### `QA-BUG-04`: Reports Page Horizontal Overflow & Clipped CSV Buttons at `768x1024`
![Reports 768px Overflow](qa-screenshots/bug-reports-768px-overflow.png)

### `QA-BUG-13` & `QA-BUG-16`: Wrapped `▼` Select Caret & Undimmed Modal Top Gap
![Modal Gap and Select Caret](qa-screenshots/bug-modal-backdrop-gap-and-select-arrow.png)

### `QA-BUG-13`: Filter `<Select>` Height & Vertical Alignment on `/attendance`
![Attendance Select Height](qa-screenshots/bug-attendance-select-height.png)

### `QA-BUG-14`: HR Dashboard `Recent onboarding` Overflow at `390x844`
![HR Dashboard 390px Overflow](qa-screenshots/bug-hr-dashboard-390px-overflow.png)

### `QA-BUG-18`: Server-Down Raw `"Network Error"` Alert on `/login`
![Login Server Down Network Error](qa-screenshots/bug-login-server-down-raw-network-error.png)

---

## 4. Complete Test Execution Matrix

| Area | Test Case | Status | Evidence / Reason |
|---|---|---|---|
| **1. Login** | Valid credentials (`admin`, `hr`, `manager`, `employee`) | **Pass** | Verified via live API (`200`) and browser sign-in (`employee`, `admin`, `hr`). |
| **1. Login** | Invalid credentials (`WrongPass123`) | **Pass** | Returns `401` and displays `"Invalid email or password"`. |
| **1. Login** | Empty fields & wrong email format | **Pass** | Client inline errors (`Work email is required.`, `Enter a valid work email address.`) + server `400`. |
| **1. Login** | Show/hide password toggle | **Pass** | Toggles input `type` (`password` <-> `text`) and `aria-label`. |
| **1. Login** | Remember Email (`localStorage`) | **Pass** | Persists email when checked across logout; clears when unchecked. |
| **1. Login** | Forgot Password -> Reset Password flow | **Pass** *(w/ `QA-BUG-08`)* | UI flow & login with new password pass; dev mode returns `resetToken` in JSON (`QA-BUG-08`). |
| **1. Login** | Enter key submit & double-click Sign In | **Pass** | Enter submits cleanly; double-click disables button (`Signing in...`), zero duplicate calls. |
| **1. Login** | Logout | **Fail** *(Security `QA-BUG-06`)* | UI clears client token and redirects to `/login`, but server does not revoke JWT (`GET /api/auth/me` stays `200`). |
| **1. Login** | Session expiry (`exp < now`) | **Pass** | Expired JWT returns `401` on `/api/auth/me`. |
| **2. Roles & Access** | `employee` UI & direct URL guards (`/admin`, `/users`, `/employees`, `/recruitment`, `/reports`) | **Pass** | All 5 restricted routes redirect back to `/employee`. |
| **2. Roles & Access** | Cross-role API RBAC & IDOR (`emp` -> `users`, `emp` -> `hrEmp`, `mgr` -> `hrEmp`, `mgr` -> `payrollGen`) | **Pass** | All return `403 Forbidden`. |
| **2. Roles & Access** | `dept_manager` full browser UI walkthrough | **Not Tested** | API scope & approval tested; browser login session as `dept_manager` not separately traversed. |
| **3. Every Module** | Users CRUD, search, role/status filter | **Fail** *(UI `QA-BUG-02`)* | Create/search/filter/inline role edit work; `...` row menu is visually clipped; no sort/pagination UI. |
| **3. Every Module** | Departments create, view, edit, deactivate | **Pass** | Tested cleanly via API and HR browser UI (`QA Engineering`). |
| **3. Every Module** | Employees create, view, edit, search, filter, deactivate | **Pass** | Tested via API and HR browser UI (`WS-1004`, `WS-9001`). Note: no column sort/pagination UI visible for 4 rows. |
| **3. Every Module** | Payroll salary structures, generate, status update, PDF download | **Fail** *(UI/Logic `QA-BUG-02`, `11`, `15`, `19`)* | Generation & PDF (`2.5 kB`) pass; row menu clipped, `paid` revert allowed, exited staff listed. |
| **3. Every Module** | Recruitment job post, candidate upload, stage move, AI Match | **Fail** *(UI `QA-BUG-03`)* | PDF upload, spoof check, stage transition & AI Match work; Kanban card `Match` overflows horizontally. |
| **3. Every Module** | Tasks & Performance CRUD + AI Feedback Draft | **Fail** *(UI `QA-BUG-02`, `15`, `16`)* | Create/edit/auto-progress/AI draft pass; `/performance` row menu clipped & modal gap visible. |
| **3. Every Module** | Reports charts, AI Summary & CSV exports | **Fail** *(UI `QA-BUG-04`)* | Desktop charts, AI summary & CSV downloads pass; `768px` overflows horizontally. |
| **4. Business Logic** | Attendance check-in, duplicate block, check-out, duplicate block | **Pass** | Returns `201`, `409`, `200`, `400`; `workMinutes` & `Late` status calculated accurately. |
| **4. Business Logic** | Leave overlap block, date order, manager approval, balance deduction | **Pass** | Overlap returns `409`, reversed dates `400`, self-approve `403`, balance updates accurately. |
| **4. Business Logic** | Cross-year leave balance (`Dec 31` – `Jan 3`) | **Fail** *(`QA-BUG-09`)* | Charged all 4 days to 2026 balance instead of splitting by year. |
| **4. Business Logic** | Midnight / cross-timezone attendance boundary | **Not Tested** | Requires system clock mocking or non-IST timezone container. |
| **5. Validation** | Blank fields, negative salary, special chars (`[` regex search) | **Pass** | Blank/negative rejected (`400`); regex `[` safely escaped (`200`). |
| **5. Validation** | Oversized text (`2000` chars) & impossible date (`2026-02-31`) | **Fail** *(`QA-BUG-10`, `12`)* | Both returned `201 Created` instead of `400`. |
| **6. Security** | Missing/malformed JWT, bcrypt password hash, zero secrets in `dist/`, login rate limit (`429`) | **Pass** | Missing/bad JWT -> `401`; bcrypt `$2b$10$` confirmed in DB; `0` secrets in `dist/`; 16th failed login -> `429`. |
| **6. Security** | NoSQL operator injection (`?status[$ne]=...`) & `javascript:` document URL | **Fail** *(`QA-BUG-05`, `07`)* | Both accepted without rejection. |
| **7. UI & Responsive** | `1920px`, `1366px`, `768px`, `390px` layouts, `Tab`/`Escape` keyboard nav | **Fail** *(`QA-BUG-03`, `04`, `13`, `14`, `16`, `17`)* | `Tab`/`Escape` & zero console errors pass; overflow at `768px` (`/reports`), `390px` (`/hr`), and Kanban (`all widths`). |
| **8. Errors & Perf** | Console errors & server-down recovery | **Fail** *(`QA-BUG-01`, `18`)* | `0` console errors; however, server down on reload wipes JWT to `/login`, and login shows raw `"Network Error"`. |
