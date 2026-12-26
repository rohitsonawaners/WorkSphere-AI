# WorkSphere AI – Phase 6 Security Review

This document summarizes the security controls verified and hardened during Phase 6.

## 1. Authentication & Password Security
- Passwords hashed with `bcryptjs` (`User` model) and `passwordHash` / `resetPasswordToken` stripped from API outputs.
- JWT authentication enforced via `authenticate` middleware (`server/middleware/authenticate.js`) on protected routes; expired or tampered tokens return `401`.
- Auth endpoints protected by `authLimiter` (`15` failed requests per `15` minutes per IP in `server/middleware/rateLimiters.js`).

## 2. Authorization & IDOR Prevention
- Role-based access control (`authorize`) enforces least privilege across `super_admin`, `hr_manager`, `dept_manager`, and `employee`.
- Record-level ownership and department scoping (`server/utils/scopeHelper.js`, controller ownership checks):
  - Employees can only inspect their own attendance, leave balances, payroll/payslip PDFs, tasks, notifications, and AI chat history.
  - `dept_manager` access is bounded to managed/assigned department IDs.
  - Payroll updates/PDFs, employee salary edits, and AI resume analysis reject unauthorized callers with `403`.
- Verified in automated IDOR tests (`server/tests/phase6.security.test.js`).

## 3. HTTP Hardening, CORS & Error Handling
- `app.set('trust proxy', 1)` enabled in `server/app.js` for accurate client IP tracking behind Render/Railway reverse proxies.
- `helmet()` enabled (`X-Content-Type-Options: nosniff`, `X-Frame-Options`, `X-Powered-By` disabled).
- Strict CORS origin allowlist parsed from `CLIENT_URL` (comma-separated origins supported); unknown origins receive no `Access-Control-Allow-Origin` header.
- Global `/api` rate limit (`300` req / `15` min) plus dedicated `aiLimiter` (`40` req / `15` min).
- JSON parser limited to `1mb`; malformed JSON returns `400 Invalid JSON payload`; `500` error details are masked as `"Server error"` when `NODE_ENV=production`.

## 4. File Upload & Export Safety
- Resume uploads (`server/middleware/uploadResume.js`):
  - Enforces `5 MB` max size via Multer `memoryStorage`.
  - Validates `.pdf`, `.doc`, and `.docx` extensions AND matching MIME types AND binary magic-byte headers (`%PDF-`, `PK`, OLE `\xD0\xCF\x11\xE0`) to block disguised executables.
- Local storage helper (`resolveLocalResumePath` in `server/services/storageService.js`) blocks `..` traversal and absolute paths.
- CSV exports (`server/controllers/report.controller.js`) prefix formula characters (`=`, `+`, `-`, `@`, tab, CR) to prevent spreadsheet formula injection.

## 5. Payroll & Responsible AI Guardrails
- Salary and payroll math uses integer **paise** (`Math.round`), avoiding floating-point drift.
- `AI_API_KEY` stays strictly in `server/.env`; never exposed to `client/`.
- AI JSON responses are schema-validated via `zod` in `server/services/aiService.js` before returning to the UI.
- AI chatbot context is restricted to the signed-in user's own HR records; resume matching and review feedback remain strictly advisory (no automated candidate rejection or rating updates).
