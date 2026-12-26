# WorkSphere AI – Phase Plan (Team Collaboration)

Team assumption: 4 developers. Roles ko apne hisaab se rename/adjust kar lo.

| Code | Track | Focus |
|------|-------|-------|
| **A** | Backend Lead | Auth, security, payroll, DB design |
| **B** | Backend | Attendance, leave, recruitment, reports |
| **C** | Frontend Lead | Layouts, routing, dashboards, charts |
| **D** | Frontend + AI | Forms, module UIs, AI service & chat UI |

Rule: har phase ke andar backend aur frontend **parallel** chalte hain. Frontend dev API contract (docs/API.md) dekh ke mock data se kaam shuru kar sakta hai.

---
## Phase 0 – Setup & Design (Week 1-2)  ✅ skeleton ready
- [x] Project skeleton, Git, branch strategy
- [ ] SRS, ER diagram, DFD, use-case diagram (**all**, A lead)
- [ ] Figma screens – login, dashboards (**C, D**)
- [x] API contract draft docs/API.md (**A, B**)
- [ ] MongoDB Atlas cluster + shared .env process (**A**)

## Phase 1 – Auth & Core Employee (Week 3-6) ✅ implemented
Branch: `feature/p1-*`
| Task | Owner | Status |
|------|-------|--------|
| Login, JWT, password hash, seed Super Admin, password reset | A | Done |
| User management API + RBAC | A | Done |
| Employee CRUD + Department CRUD APIs | B | Done |
| Login page, protected routes, role-based layouts/sidebar | C | Done |
| Employee list/form pages, Department pages | D | Done |
| Admin dashboard (basic counts) | C | Done |
**Done when:** 4 roles login kar ke apne-apne dashboard dekh sakte hain.

## Phase 2 – HR Operations (Week 7-10) ✅ implemented
Branch: `feature/p2-*`
| Task | Owner | Status |
|------|-------|--------|
| Attendance model + check-in/out APIs (unique employeeId+date) | B | Done |
| Leave types, apply, approve/reject, balances APIs | B | Done |
| Notifications service (in-app + Nodemailer) | A | Done |
| Attendance UI, calendar/history | D | Done |
| Leave apply/approve UI, balance cards | D | Done |
| Notification bell + dropdown | C | Done |

## Phase 3 – Payroll & Recruitment (Week 11-14) ✅ implemented
Branch: `feature/p3-*`
| Task | Owner | Status |
|------|-------|--------|
| Salary structure, payroll run, calculation (paise integers) + unit tests | A | Done |
| Payslip PDF generation | A | Done |
| Jobs, applications, resume upload (Cloudinary), hiring stages APIs | B | Done |
| Payroll UI + payslip download | C | Done |
| Job postings, candidate pipeline (kanban) UI | D | Done |

## Phase 4 – Performance, Tasks & Reports (Week 15-18) ✅ implemented
Branch: `feature/p4-*`
| Task | Owner | Status |
|------|-------|--------|
| Performance goals/reviews APIs | B | Done |
| Task management APIs | B | Done |
| Reports/analytics aggregation APIs (`/api/reports/overview`) | A | Done |
| Performance + Task UI | D | Done |
| Dashboards with Recharts, report export | C | Done |

## Phase 5 – AI Features (Week 19-22) ✅ implemented
Branch: `feature/p5-*`
| Task | Owner | Status |
|------|-------|--------|
| aiService (backend-only key, minimized permission-checked context, output validation) | A | Done |
| HR chatbot API (own data only) + conversations collection | D | Done |
| Resume analysis API (evidence + rationale, human decision) | B | Done |
| Chat widget UI, resume match UI | D | Done |
| AI report summary + performance feedback draft UI (review before export) | C | Done |
**Rule:** AI kabhi candidate reject / promotion decide nahi karega.

## Phase 6 – Testing, Security, Deploy, Report (Week 23-26) ✅ implemented
Branch: `release/*`
| Task | Owner | Status |
|------|-------|--------|
| Supertest API tests, IDOR & permission tests (`phase6.security.test.js`) | A, B | Done |
| React Testing Library + UI route guard tests (`Phase6.ui.test.jsx`) | C, D | Done |
| Security review (rate limit, magic-byte upload validation, CORS, proxy trust) | A | Done |
| Deploy configs: Render (`render.yaml`), Vercel (`vercel.json`), Netlify (`_redirects`), Atlas (`docs/DEPLOYMENT.md`) | A | Done |
| Security review, MCA report (`docs/MCA_REPORT.md`), PPT outline (`docs/PPT_OUTLINE.md`) | **all** | Done |

---
## Dependencies (kaun kiska wait karega)
Phase 1 (Auth) -> baaki sab phases. Isliye Phase 1 ka auth + employee API sabse pehle merge karo.
Phase 2,3 parallel chal sakte hain Phase 1 ke baad. Phase 5 Phase 2-4 ke data par depend karta hai.
