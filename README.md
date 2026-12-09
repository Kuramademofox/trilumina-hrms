# Trilumina PeopleOS — HRMS Portal (Turso / libSQL + React)

Full-stack HRMS portal built for **Trilumina IT Labs Solutions Pvt. Ltd.**, powered by **React + Vite + Tailwind CSS**, **Express**, and **Turso (`@libsql/client`)**.

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure Turso / Environment (`.env`)**
   - By default, `.env` uses local libSQL (`file:./server/trilumina_hrms.db`).
   - To connect to **Turso Cloud**, edit `.env`:
     ```env
     TURSO_DATABASE_URL="libsql://your-db-name.turso.io"
     TURSO_AUTH_TOKEN="your-turso-auth-token"
     JWT_SECRET="change-this-secret"
     PORT=4000
     ```

3. **Start Backend API & Frontend**
   ```bash
   # Terminal 1 — API & Database
   npm run server

   # Terminal 2 — Frontend (http://localhost:5173)
   npm run dev
   ```

## Default Demo Logins (Password: `Trilumina@2026`)
- **Owner**: `vikram@trilumina.in`
- **HR**: `pooja@trilumina.in`
- **Manager**: `arjun@trilumina.in`
- **Employee**: `karthik@trilumina.in`, `divya@trilumina.in`

## Key Features
- **Per-Employee Login & RBAC**: JWT + bcrypt auth; Owner & HR see all private info; Managers accept/deny requests & set tax without seeing others' private PII; Employees see only their own profile & records.
- **10 HRMS Modules**: Overview, People & Profiles (with Profile, PAN & Aadhaar image uploads), Attendance & Leave (15-min grace period, Absent tracking, Declared Holidays), Daily Work Tracking, Payslips & Tax, Statutory & Bank, Document Vault, HR Ticketing, Performance & OKRs, and Security & RBAC.
- **Admin Controls**: Reset employee passwords, Force Logout active sessions, Kick Out / Offboard / Restore team members.
