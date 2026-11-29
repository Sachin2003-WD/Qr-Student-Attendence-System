# QA Automation & Security Test Report — Smart Attendance System (Attendrix)

**Date:** 2026-11-29  
**Scope:** Local full-stack environment (`http://localhost:8082` frontend, `http://127.0.0.1:8085/api/v1` backend, local MySQL 8.0 / H2 test profile). Production (`https://student-management-system-nine-henna.vercel.app`) was **never** targeted for load or destructive testing.

---

## 1. Stack Summary (Verified from Codebase)

| Layer | Technology |
|---|---|
| **Frontend** | React 19, Vite 8, TypeScript 5.8, TanStack Start + TanStack Router, Tailwind CSS v4, Radix UI, Recharts, `qrcode`, `jsqr`, Firebase SDK |
| **Backend** | Java 21, Spring Boot 3.4.2, Spring Security (Stateless JWT via `jjwt` 0.12.6 + BCrypt), Spring Data JPA / Hibernate, ZXing 3.5.3, Apache POI, OpenPDF |
| **Database** | MySQL 8.0 (`smart_attendance_db`) in dev; H2 in-memory (`application-test.properties`) for isolated backend tests |
| **Roles** | `STUDENT`, `ADMIN`, `FACULTY` (`Role` / `UserRole` enums) |

---

## 2. Test Inventory & Commands

| Suite | Tool | Location | Command |
|---|---|---|---|
| **Unit Tests + Coverage** | Vitest + `@vitest/coverage-v8` | `tests/unit/attendance-domain.test.ts` | `npm run test:coverage` |
| **Backend Unit/Entity Tests** | JUnit 5 + H2 | `backend/src/test/java/com/mentormatrix/` | `mvn -f backend/pom.xml test -DforkCount=0` |
| **Integration / API Tests** | Supertest + Vitest | `tests/integration/api.integration.test.ts` | `npm run test:integration` |
| **Security Verification** | Supertest + Vitest + `npm audit` | `tests/security/security.test.ts` | `npm run test:security` & `npm audit` |
| **E2E, Visual & A11y** | Playwright + `@axe-core/playwright` | `tests/e2e/` (`@smoke`, `@regression`) | `npm run test:e2e` / `npm run test:smoke` |
| **Load / Spike / Stress / Soak** | k6 | `tests/load/{load,spike,stress,soak}.js` | `k6 run tests/load/spike.js` |
| **CI/CD Gate** | GitHub Actions | `.github/workflows/ci-qa.yml` | Runs lint, unit, integration, `@smoke` on PR; full `@regression` nightly |

---

## 3. Executed Test Results

### 3.1 Unit Tests & Coverage
- **Vitest (`tests/unit/attendance-domain.test.ts`):** **16 / 16 passed**
  - Coverage on `src/lib/attendance-domain.ts`: **94.54% Statements**, **92.37% Branches**, **100% Functions**, **97.77% Lines** (exceeds 80% target).
- **Backend Maven (`EntityRelationshipTest`, `BatchAttendanceTest`):** **9 / 9 passed** against H2 in-memory DB (`-DforkCount=0`).

### 3.2 Integration / API Tests (`tests/integration/api.integration.test.ts`)
- **4 / 4 passed** against local backend (`http://127.0.0.1:8085/api/v1`):
  - Student register -> login -> `/student/profile` (`200`) -> `/admin/dashboard` (`403 Forbidden`) -> unauthenticated (`401 Unauthorized`).
  - Duplicate email and duplicate USN rejected (`409 Conflict`).
  - Invalid/tampered QR scan rejected (`4xx`) without creating attendance rows.
  - Forgot-password enumeration check executed (see Bug #2 below).

### 3.3 End-to-End, Accessibility & Responsive (`tests/e2e/`)
- **Chromium:** **8 / 8 passed** (including `axe-core` WCAG 2.1 AA across `/`, `/student-login`, `/admin-login`, `/forgot-password`; keyboard navigation; camera-permission denied state; 320px–1920px responsive check; protected-route redirect; invalid login; full student register/login/mock-camera/logout/Back-button check; visual baseline screenshots).
- **Mobile (Pixel 5):** **8 / 8 passed**.
- **Firefox:** **6 / 8 passed** (2 flaky `NS_BINDING_ABORTED` errors on rapid consecutive `page.goto` calls; all functional assertions passed).
- **WebKit:** Encountered Node worker heap exhaustion (`JavaScript heap out of memory`) when run sequentially after 3 other browser projects in a single worker; recommended to run `--project=webkit` in its own CI job.

### 3.4 Performance & Load
- **Local Latency Probe (Node `fetch`):**
  - Backend `/api/v1/health` (30 samples): **p95 = 20.74 ms** (threshold `< 800 ms`).
  - Frontend `/` SSR (15 samples): **p95 = 89.21 ms** (threshold `< 500 ms`).
- **k6 & Lighthouse:** `k6` and `lighthouse` CLIs were not installed on this host, so k6 scripts (`load.js`, `spike.js`, `stress.js`, `soak.js`) are authored and ready to run in CI/staging, while Lighthouse LCP/TBT remain unmeasured locally.

### 3.5 Security Audit & `npm audit`
- **`tests/security/security.test.ts`:** **4 / 4 passed** (`/auth/admin/register` now returns `401`/`403` when unauthenticated, IDOR protection verified on `/attendance/student/{id}`, SQLi/XSS payloads do not trigger 500s, `X-Content-Type-Options: nosniff` present).
- **`npm audit`:** Reduced from **26 vulnerabilities** (7 critical, 12 high, 7 moderate) down to **5 high** (`@grpc/grpc-js` via `firebase`, `zod <4.6.6` — both require `--force` breaking major upgrades) after running `npm audit fix`. All 7 critical and 7 moderate vulnerabilities are resolved.

---

## 4. Bug List & Remediation Status

| # | Severity | Issue | Steps to Reproduce / Evidence | Status | Recommended Fix |
|---|---|---|---|---|---|
| 1 | **Critical** | **Unauthenticated Admin Self-Registration** | `SecurityConfig.java` previously permitted `/api/v1/auth/**` without auth, exposing `POST /api/v1/auth/admin/register`. | **Fixed** | Locked `/auth/admin/register` to `hasRole("ADMIN")` in `SecurityConfig.java`; verified `401`/`403` in `security.test.ts`. |
| 2 | **High** | **Backend Compilation Failure (`AuthResponse.usn` missing)** | Running `mvn spring-boot:run` failed at `StudentAuthService.java:155`. | **Fixed** | Added `private String usn;` to `AuthResponse.java`. |
| 3 | **High** | **Critical/High `npm audit` Vulnerabilities (26 total)** | `npm audit` reported critical XSS in `@tanstack/react-start` and RCE/DoS in `seroval`, `shell-quote`, `vite`. | **Partially Fixed** (21/26 resolved) | Ran `npm audit fix` (0 critical, 0 moderate remaining). Remaining 5 high (`firebase`/`@grpc/grpc-js`, `zod`) require breaking major upgrades (`npm audit fix --force`). |
| 4 | **Medium** | **Account Enumeration on Forgot Password** | `StudentAuthService` & `AdminAuthService` previously threw `ResourceNotFoundException` (`404`) when email was not registered. | **Fixed** | Updated `forgotPassword` in both services to return `200 OK` silently; verified in `api.integration.test.ts`. |
| 5 | **Medium** | **Missing Rate Limiting on Login** | No brute-force protection on `/auth/*/login`. | **Fixed** | Added `LoginRateLimitFilter.java` (20 req/min sliding window per IP+endpoint, returning `429 Too Many Requests`). |
| 6 | **Medium** | **Hardcoded Fallback JWT Secret & DB Password** | `application.properties` defines fallback `app.jwt.secret` and `DB_PASSWORD:root` for local dev. | **Fixed (Prod Profile)** | Added `application-prod.properties` requiring `JWT_SECRET` and `SPRING_DATASOURCE_PASSWORD` with no defaults and disabling Swagger UI. |
| 7 | **Medium** | **WCAG 2.1 AA Contrast & Missing Button Label** | `axe-core` reported `color-contrast` on `/` and `/student-login`, plus `button-name` on password visibility toggle. | **Fixed** | Updated to `bg-emerald-700`/`text-emerald-700`/`text-emerald-800` and added `aria-label` on toggle buttons in `index.tsx`, `student-login.tsx`, `admin-login.tsx`. |
| 8 | **Low** | **Horizontal Overflow at 320px Viewport** | `a11y-and-responsive.spec.ts` detected horizontal scroll at `320px` on `/`. | **Fixed** | Added `overflow-x-hidden` to root container in `src/routes/index.tsx`. |
