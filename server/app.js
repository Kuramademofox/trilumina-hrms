import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { DB_TARGET, db, initSchema, queryAll, queryOne, execSql } from './db.js';
import { seedDatabase, backfillMissingAttendance } from './seed.js';
import { buildWindowsTrackerPs1, buildWindowsInstallerPs1 } from './windowsAgent.js';

export { DB_TARGET };

const ENV_JWT_SECRET = process.env.JWT_SECRET || process.env.TRILUMINA_JWT_SECRET || '';
let cachedJwtSecret = ENV_JWT_SECRET;
const PRIVILEGED_ROLES = new Set(['Owner', 'HR', 'Manager']);
const ADMIN_HR_ROLES = new Set(['Owner', 'HR']);

async function getJwtSecret() {
  if (cachedJwtSecret) return cachedJwtSecret;
  const row = await queryOne("SELECT value FROM app_config WHERE key = 'jwt_secret'");
  if (row?.value) {
    cachedJwtSecret = row.value;
    return cachedJwtSecret;
  }
  const generated = crypto.randomBytes(48).toString('hex');
  await execSql("INSERT OR IGNORE INTO app_config (key, value) VALUES ('jwt_secret', ?)", [generated]);
  const stored = await queryOne("SELECT value FROM app_config WHERE key = 'jwt_secret'");
  cachedJwtSecret = stored?.value || generated;
  return cachedJwtSecret;
}

const loginAttempts = new Map();
const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const MAX_LOGIN_FAILS = 10;

function checkLoginRateLimit(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) return false;
  return entry.count >= MAX_LOGIN_FAILS;
}

function recordLoginFailure(key) {
  const now = Date.now();
  const entry = loginAttempts.get(key);
  if (!entry || now - entry.firstAt > LOGIN_WINDOW_MS) {
    loginAttempts.set(key, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

export const DEFAULT_MANAGER_POLICY = {
  rosterScope: 'employees_only', // 'employees_only' | 'department_only' | 'all_non_owners'
  allowedSpaces: {
    overview: true,
    people: true,
    todos: true,
    attdashboard: true,
    tasksheet: true,
    leads: true,
    itadmin: true,
    holidays: true,
    attendance: true,
    tracking: true,
    screentime: true,
    payroll: true,
    vault: true,
    performance: true,
    tickets: true,
  },
  canViewPersonalDetails: false,
  canEditPersonalDetails: false,
  canViewSalaries: false,
  canEditSalariesAndPayroll: false,
  canChangeWorkMode: false,
  canMarkAttendance: true,
  canApproveEarlyLogout: true,
  canApproveLeaves: false,
  canManagePerformance: true,
};

function normalizeManagerPolicy(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const allowedSpaces = {
    ...DEFAULT_MANAGER_POLICY.allowedSpaces,
    ...(src.allowedSpaces && typeof src.allowedSpaces === 'object' ? src.allowedSpaces : {}),
  };
  for (const k of Object.keys(allowedSpaces)) {
    allowedSpaces[k] = allowedSpaces[k] !== false;
  }
  const rosterScope = ['employees_only', 'department_only', 'all_non_owners'].includes(src.rosterScope)
    ? src.rosterScope
    : DEFAULT_MANAGER_POLICY.rosterScope;
  return {
    rosterScope,
    allowedSpaces,
    canViewPersonalDetails: Boolean(src.canViewPersonalDetails),
    canEditPersonalDetails: Boolean(src.canEditPersonalDetails),
    canViewSalaries: Boolean(src.canViewSalaries),
    canEditSalariesAndPayroll: Boolean(src.canEditSalariesAndPayroll),
    canChangeWorkMode: Boolean(src.canChangeWorkMode),
    canMarkAttendance: src.canMarkAttendance !== undefined ? Boolean(src.canMarkAttendance) : true,
    canApproveEarlyLogout: src.canApproveEarlyLogout !== undefined ? Boolean(src.canApproveEarlyLogout) : true,
    canApproveLeaves: Boolean(src.canApproveLeaves),
    canManagePerformance: src.canManagePerformance !== undefined ? Boolean(src.canManagePerformance) : true,
  };
}

async function getManagerPolicy() {
  const secRow = await queryOne('SELECT settings_json FROM security_settings WHERE id = 1');
  const parsed = JSON.parse(secRow?.settings_json || '{}');
  return normalizeManagerPolicy(parsed.managerPolicy);
}

function managerCanSeeEmployee(managerUser, emp, policy) {
  if (!emp || emp.rbacRole === 'Owner') return false;
  if (emp.id === managerUser.id) return true;
  if (policy.rosterScope === 'department_only') {
    return emp.rbacRole === 'Employee' && emp.department === managerUser.department;
  }
  if (policy.rosterScope === 'all_non_owners') {
    return emp.rbacRole !== 'Owner';
  }
  return emp.rbacRole === 'Employee';
}

let readyPromise = null;
export function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await initSchema();
      await seedDatabase(false);
      await backfillMissingAttendance();

      // One-time default lockdown migration so Owners retain full control over later RBAC changes in Turso
      const migrated = await queryOne("SELECT value FROM app_config WHERE key = 'rbac_strict_defaults_v1'");
      if (!migrated) {
        const mgrRoleRow = await queryOne("SELECT permissions_json FROM rbac_roles WHERE role_name = 'Manager'");
        if (mgrRoleRow) {
          const perms = JSON.parse(mgrRoleRow.permissions_json);
          for (const k of Object.keys(perms)) perms[k].viewPII = false;
          await execSql('UPDATE rbac_roles SET permissions_json = ?, description = ? WHERE role_name = ?', [
            JSON.stringify(perms),
            'Views employees list (redacted) and approves team workflows. Personal, salary, and work-mode changes are restricted by Owners.',
            'Manager',
          ]);
        }
        const hrRoleRow = await queryOne("SELECT permissions_json FROM rbac_roles WHERE role_name = 'HR'");
        if (hrRoleRow) {
          const perms = JSON.parse(hrRoleRow.permissions_json);
          for (const k of Object.keys(perms)) perms[k].viewPII = false;
          if (perms.directory) { perms.directory.create = false; perms.directory.edit = false; }
          if (perms.payroll) { perms.payroll.create = false; perms.payroll.edit = false; perms.payroll.approve = false; }
          if (perms.statutory) { perms.statutory.edit = false; perms.statutory.approve = false; }
          await execSql('UPDATE rbac_roles SET permissions_json = ?, description = ? WHERE role_name = ?', [
            JSON.stringify(perms),
            'Operations & holidays admin. Personal details, KYC checks, salaried details, payroll runs, and work mode are Owner-only.',
            'HR',
          ]);
        }
        await execSql("INSERT OR REPLACE INTO app_config (key, value) VALUES ('rbac_strict_defaults_v1', '1')");
      }
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export const ready = ensureReady();

const app = express();
app.disable('x-powered-by');
app.use(cors());
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=()');
  next();
});
app.use(express.json({ limit: '15mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await ensureReady();
    await queryOne('SELECT 1 AS ok');
    return res.json({ ok: true, dbTarget: DB_TARGET, timestamp: new Date().toISOString() });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
});

function mapEmployee(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    rbacRole: row.rbac_role,
    role: row.job_role,
    department: row.department,
    practice: row.practice,
    phone: row.phone,
    location: row.location,
    workMode: row.work_mode,
    employmentType: row.employment_type,
    status: row.status,
    joinDate: row.join_date,
    managerId: row.manager_id,
    avatarColor: row.avatar_color,
    profileImage: row.profile_image || null,
    hasPanImage: Boolean(row.has_pan_image || row.pan_image),
    hasAadhaarImage: Boolean(row.has_aadhaar_image || row.aadhaar_image),
    skills: JSON.parse(row.skills_json || '[]'),
    bio: row.bio,
    emergencyContact: JSON.parse(row.emergency_contact_json || '{}'),
    ctcAnnual: Number(row.ctc_annual || 0),
    leaveBalance: JSON.parse(row.leave_balance_json || '{}'),
    statutory: JSON.parse(row.statutory_json || '{}'),
    isActive: Number(row.is_active ?? 1) !== 0,
    tokenVersion: Number(row.token_version || 1),
  };
}

function redactPrivateInfo(emp, { showPersonal = false, showSalary = false } = {}) {
  if (showPersonal && showSalary) return emp;
  return {
    ...emp,
    ...(showPersonal
      ? {}
      : {
          phone: 'Restricted (Owner only)',
          emergencyContact: { name: 'Restricted (Owner only)', relation: '—', phone: 'Restricted' },
          hasPanImage: false,
          hasAadhaarImage: false,
          statutory: {
            pan: '•••••',
            aadhaarMasked: 'XXXX-XXXX-••••',
            uan: 'Restricted',
            pfNumber: 'Restricted',
            esicNumber: 'Restricted',
            ptState: emp.statutory?.ptState || 'Telangana',
            kycVerified: emp.statutory?.kycVerified || false,
            taxRegime: emp.statutory?.taxRegime || 'New',
            taxDeclaration: emp.statutory?.taxDeclaration || { sec80c: 150000, sec80d: 25000, hraExempt: 180000 },
            bank: {
              bankName: 'Restricted',
              accountFull: 'Restricted',
              accountMasked: '••••••••',
              ifsc: '—',
              branch: '—',
              verified: emp.statutory?.bank?.verified || false,
            },
          },
        }),
    ctcAnnual: showSalary ? emp.ctcAnnual : null,
  };
}

const EST_OFFSET_MS = 5 * 60 * 60 * 1000; // Fixed US Eastern Standard Time (UTC-5) — matches 7:30 PM – 4:30 AM IST

function toEstDateObj(dt = new Date()) {
  return new Date(dt.getTime() - EST_OFFSET_MS);
}

function getIstDate(dt = new Date()) {
  return toEstDateObj(dt).toISOString().slice(0, 10);
}

function getIstTime(dt = new Date()) {
  const est = toEstDateObj(dt);
  return `${String(est.getUTCHours()).padStart(2, '0')}:${String(est.getUTCMinutes()).padStart(2, '0')}`;
}

function getIstSecTime(dt = new Date()) {
  const est = toEstDateObj(dt);
  return `${String(est.getUTCHours()).padStart(2, '0')}:${String(est.getUTCMinutes()).padStart(2, '0')}:${String(est.getUTCSeconds()).padStart(2, '0')}`;
}

function getIstDateTime(dt = new Date()) {
  return `${getIstDate(dt)} ${getIstTime(dt)}`;
}

function addDaysIst(days) {
  const dt = new Date(Date.now() + days * 86400000);
  return getIstDate(dt);
}

function getIstMonthLabel(dt = new Date()) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(toEstDateObj(dt));
}

function isWeekendIso(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const dow = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return dow === 0 || dow === 6;
}

async function getHolidaySet() {
  const holidayRows = await queryAll('SELECT date FROM holidays');
  return new Set(holidayRows.map((h) => h.date));
}

function getWorkingDatesBetween(fromStr, toStr, holidaySet) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromStr || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toStr || '')) {
    return [];
  }
  const start = new Date(`${fromStr}T00:00:00Z`);
  const end = new Date(`${toStr}T00:00:00Z`);
  if (end < start) return [];
  const dates = [];
  for (const cur = new Date(start); cur <= end; cur.setUTCDate(cur.getUTCDate() + 1)) {
    const iso = cur.toISOString().slice(0, 10);
    if (!isWeekendIso(iso) && !holidaySet.has(iso)) dates.push(iso);
  }
  return dates;
}

function toMins(hhmm) {
  if (!hhmm || !hhmm.includes(':')) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

const SHIFT_START_REL_MINS = 9 * 60; // 09:00 AM EST (= 07:30 PM IST)
const SHIFT_GRACE_END_REL_MINS = SHIFT_START_REL_MINS + 15; // 09:15 AM EST (= 07:45 PM IST)
const SHIFT_END_REL_MINS = 18 * 60; // 06:00 PM EST (= 04:30 AM IST next day)
const SHIFT_SPAN_MINS = 540; // 9h gross (8h net ex-1h lunch)
const AUTO_LEAVE_POLICY_START = '2026-12-15';
const SCREEN_TRACKING_START = '2026-12-14';
let lastMissedSyncAt = 0;

function getLastCompletedShiftDateIst() {
  const nowMins = toMins(getIstTime()) ?? 0;
  // Day shift in EST closes at 06:00 PM EST (1080m)
  return nowMins >= SHIFT_END_REL_MINS ? getIstDate() : addDaysIst(-1);
}

function getActiveShiftDateIst() {
  return getIstDate();
}

async function syncMissedCheckinsAsLeave(force = false, customEndIso = null) {
  const now = Date.now();
  if (!force && !customEndIso && now - lastMissedSyncAt < 600000) return { added: 0 };
  if (!customEndIso) lastMissedSyncAt = now;

  const defaultEnd = getLastCompletedShiftDateIst();
  const todayMax = getIstDate();
  const endIso =
    customEndIso && /^\d{4}-\d{2}-\d{2}$/.test(customEndIso) && customEndIso <= todayMax
      ? customEndIso
      : defaultEnd;
  if (endIso < AUTO_LEAVE_POLICY_START) return { added: 0, throughDate: endIso };

  const activeStaff = await queryAll(
    "SELECT id, join_date FROM employees WHERE is_active = 1 AND rbac_role != 'Owner'"
  );
  const holidaySet = await getHolidaySet();
  const attRows = await queryAll(
    'SELECT employee_id, date FROM attendance_logs WHERE date >= ? AND date <= ?',
    [AUTO_LEAVE_POLICY_START, endIso]
  );
  const existingKeys = new Set(attRows.map((r) => `${r.employee_id}_${r.date}`));

  let added = 0;
  const endDt = new Date(`${endIso}T00:00:00Z`);
  for (const emp of activeStaff) {
    const empStart =
      emp.join_date && /^\d{4}-\d{2}-\d{2}$/.test(emp.join_date) && emp.join_date > AUTO_LEAVE_POLICY_START
        ? emp.join_date
        : AUTO_LEAVE_POLICY_START;
    if (empStart > endIso) continue;

    for (const cur = new Date(`${empStart}T00:00:00Z`); cur <= endDt; cur.setUTCDate(cur.getUTCDate() + 1)) {
      const iso = cur.toISOString().slice(0, 10);
      if (isWeekendIso(iso) || holidaySet.has(iso)) continue;
      if (existingKeys.has(`${emp.id}_${iso}`)) continue;

      const id = `ATT-AUTO-${iso.replace(/-/g, '')}-${emp.id.replace(/[^a-zA-Z0-9]/g, '')}`;
      await execSql(
        `INSERT OR IGNORE INTO attendance_logs (id, employee_id, date, clock_in, clock_out, hours, mode, status, note, break_started_at, break_minutes)
         VALUES (?, ?, ?, '—', '—', '0h 00m', 'No Check-In', 'Leave', ?, '', 0)`,
        [id, emp.id, iso, 'Missed Check-In for shift (Auto Leave • Owner decides PL vs L)']
      );
      existingKeys.add(`${emp.id}_${iso}`);
      added++;
    }
  }
  return { added, throughDate: endIso };
}

function toShiftRelMins(hhmm) {
  return toMins(hhmm);
}

function diffOvernightMins(startStr, endStr) {
  const s = toMins(startStr);
  const e = toMins(endStr);
  if (s === null || e === null) return 0;
  let diff = e - s;
  if (diff < 0) diff += 1440;
  return Math.max(0, diff);
}

function isEarlyLogoutTime(clockIn, clockOut) {
  const relOut = toShiftRelMins(clockOut);
  if (relOut === null) return false;
  const gross = diffOvernightMins(clockIn, clockOut);
  return relOut < SHIFT_END_REL_MINS && gross < SHIFT_SPAN_MINS;
}

function computeAttendanceStatus(clockIn) {
  const rel = toShiftRelMins(clockIn);
  if (rel === null) return 'Present';
  if (rel <= SHIFT_START_REL_MINS) return 'Present';
  if (rel <= SHIFT_GRACE_END_REL_MINS) return 'Present (Grace)';
  return 'Late';
}

function computeWorkedDuration(clockIn, clockOut, exemptLunch = true, breakMinutes = 0) {
  if (!clockIn || !clockOut || clockIn === '—' || clockOut === '—') return '0h 00m';
  let diff = diffOvernightMins(clockIn, clockOut);
  if (diff === 0 && clockIn !== clockOut) return '0h 00m';
  const loggedBreak = Math.max(0, Number(breakMinutes || 0));
  // 1-hour (60m) lunch break exempted automatically on shifts > 5 hours (300m); if logged break exceeds 60m, deduct full break
  const deductMins =
    exemptLunch && diff > 300 ? Math.max(60, loggedBreak) : Math.min(diff, loggedBreak);
  diff = Math.max(0, diff - deductMins);
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

async function assertPaidLeaveQuota(employeeId, dateStr) {
  const monthPrefix = String(dateStr || '').slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(monthPrefix)) return;
  const existingPl = await queryAll(
    "SELECT date FROM attendance_logs WHERE employee_id = ? AND status = 'Paid Leave' AND date LIKE ?",
    [employeeId, `${monthPrefix}%`]
  );
  const otherMonthPl = existingPl.filter((r) => r.date !== dateStr);
  if (otherMonthPl.length >= 1) {
    const err = new Error(
      `Only 1 Paid Leave (PL) is allowed per employee per month (${monthPrefix} already used on ${otherMonthPl[0].date}). Mark this as Normal Leave (L).`
    );
    err.status = 400;
    throw err;
  }
}

async function upsertAttendanceEntry({
  employeeId,
  date,
  status,
  clockIn,
  clockOut,
  note,
  actorName,
  actorId,
  ip,
}) {
  if (['Absent', 'Leave', 'Normal Leave', 'Unpaid Leave', 'Paid Leave', 'On Leave'].includes(status)) {
    if (isWeekendIso(date)) {
      const err = new Error('Weekends (Saturday & Sunday) are exempted and cannot be marked Absent or Leave');
      err.status = 400;
      throw err;
    }
    const holidaySet = await getHolidaySet();
    if (holidaySet.has(date)) {
      const err = new Error('Public & declared holidays are exempted and cannot be marked Absent or Leave');
      err.status = 400;
      throw err;
    }
  }
  if (status === 'Paid Leave') {
    await assertPaidLeaveQuota(employeeId, date);
  }
  const isNonWorkingStatus = ['Absent', 'On Leave', 'Paid Leave', 'Leave', 'Normal Leave', 'Unpaid Leave'].includes(status);
  const cIn = isNonWorkingStatus
    ? '—'
    : clockIn || (status === 'Late' ? '09:35' : status === 'Present (Grace)' ? '09:08' : '09:00');
  const cOut = isNonWorkingStatus ? '—' : clockOut || '18:00';
  const hrs = isNonWorkingStatus ? '0h 00m' : computeWorkedDuration(cIn, cOut, true);
  const modeVal =
    status === 'Absent'
      ? 'Unplanned'
      : ['On Leave', 'Paid Leave', 'Leave', 'Normal Leave', 'Unpaid Leave'].includes(status)
      ? 'Leave'
      : status === 'WFH'
      ? 'Remote'
      : 'Studio';
  const finalNote = note || `Updated to ${status} by ${actorName}`;

  const existing = await queryOne(
    'SELECT id FROM attendance_logs WHERE employee_id = ? AND date = ? LIMIT 1',
    [employeeId, date]
  );
  if (existing) {
    await execSql(
      'UPDATE attendance_logs SET clock_in = ?, clock_out = ?, hours = ?, mode = ?, status = ?, note = ? WHERE id = ?',
      [cIn, cOut, hrs, modeVal, status, finalNote, existing.id]
    );
    await addAudit(`${actorName} (${actorId})`, `Updated ${date} to ${status} for ${employeeId}`, employeeId, 'Info', ip);
    return { id: existing.id, updated: true, hours: hrs };
  }

  const id = `ATT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
  await execSql(
    'INSERT INTO attendance_logs (id, employee_id, date, clock_in, clock_out, hours, mode, status, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, employeeId, date, cIn, cOut, hrs, modeVal, status, finalNote]
  );
  await addAudit(`${actorName} (${actorId})`, `Marked ${status} on ${date} for ${employeeId}`, employeeId, 'Info', ip);
  return { id, updated: false, hours: hrs };
}

async function addAudit(actor, action, target, severity = 'Info', ip = '127.0.0.1') {
  const stamp = `${getIstDateTime()} EST`;
  const id = `AUD-${Date.now().toString(36)}-${Math.floor(1000 + Math.random() * 8999)}`;
  await execSql(
    'INSERT INTO audit_logs (id, timestamp, actor, action, target, severity, ip) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [id, stamp, actor, action, target, severity, ip]
  );
}

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const secret = await getJwtSecret();
    const payload = jwt.verify(token, secret);
    const row = await queryOne('SELECT * FROM employees WHERE id = ?', [payload.sub]);
    if (!row) return res.status(401).json({ error: 'Account no longer exists' });
    if (Number(row.is_active ?? 1) === 0) {
      return res.status(403).json({ error: 'Your account has been deactivated by Owner/HR' });
    }
    if (Number(payload.tv || 1) !== Number(row.token_version || 1)) {
      return res.status(401).json({ error: 'Session revoked. Please sign in again.' });
    }
    req.user = mapEmployee(row);
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session token' });
  }
}

// --- AUTH ---
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  const cleanEmail = String(email).trim().toLowerCase();
  const limitKey = `${req.ip || 'ip'}:${cleanEmail}`;
  if (checkLoginRateLimit(limitKey)) {
    return res.status(429).json({ error: 'Too many failed login attempts. Try again in 10 minutes.' });
  }
  const row = await queryOne('SELECT * FROM employees WHERE lower(email) = lower(?)', [cleanEmail]);
  if (!row || !bcrypt.compareSync(String(password), row.password_hash)) {
    recordLoginFailure(limitKey);
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  if (Number(row.is_active ?? 1) === 0) {
    return res.status(403).json({ error: 'Account is deactivated / offboarded. Contact Owner or HR.' });
  }
  loginAttempts.delete(limitKey);
  const user = mapEmployee(row);
  const secret = await getJwtSecret();
  const token = jwt.sign({ sub: user.id, role: user.rbacRole, tv: user.tokenVersion }, secret, {
    expiresIn: '7d',
  });
  await addAudit(`${user.name} (${user.id})`, 'Signed In via Login Page', user.rbacRole, 'Security', req.ip);
  return res.json({ token, user });
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  return res.json({ user: req.user });
});

app.post('/api/auth/change-password', authMiddleware, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters' });
  }
  const row = await queryOne('SELECT password_hash FROM employees WHERE id = ?', [req.user.id]);
  if (!bcrypt.compareSync(String(currentPassword), row.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' });
  }
  const nextHash = bcrypt.hashSync(String(newPassword), 10);
  await execSql('UPDATE employees SET password_hash = ? WHERE id = ?', [nextHash, req.user.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, 'Changed Account Password', req.user.id, 'Security', req.ip);
  return res.json({ ok: true });
});

// --- BOOTSTRAP ---
app.get('/api/bootstrap', authMiddleware, async (req, res) => {
  await syncMissedCheckinsAsLeave();
  const user = req.user;
  const isOwnerHr = ADMIN_HR_ROLES.has(user.rbacRole);
  const isTeamLead = PRIVILEGED_ROLES.has(user.rbacRole);

  const empCols = `id, name, email, rbac_role, job_role, department, practice, phone, location, work_mode, employment_type, status, join_date, manager_id, avatar_color, profile_image,
    CASE WHEN pan_image IS NOT NULL AND length(pan_image) > 0 THEN 1 ELSE 0 END AS has_pan_image,
    CASE WHEN aadhaar_image IS NOT NULL AND length(aadhaar_image) > 0 THEN 1 ELSE 0 END AS has_aadhaar_image,
    skills_json, bio, emergency_contact_json, ctc_annual, leave_balance_json, statutory_json, is_active, token_version`;

  const [
    secRow,
    allEmployeesRows,
    rawAttRows,
    rawLeaveRows,
    rawTicketRows,
    rawObjRows,
    rawReviewRows,
    rawTsRows,
    rolesRows,
    auditLogs,
    rawHolidayRows,
    rawTodoRows,
    rawEarlyRows,
  ] = await Promise.all([
    queryOne('SELECT settings_json FROM security_settings WHERE id = 1'),
    queryAll(`SELECT ${empCols} FROM employees ORDER BY id ASC`),
    isTeamLead
      ? queryAll('SELECT * FROM attendance_logs ORDER BY date DESC, id DESC')
      : queryAll('SELECT * FROM attendance_logs WHERE employee_id = ? ORDER BY date DESC, id DESC', [user.id]),
    isTeamLead
      ? queryAll('SELECT * FROM leave_requests ORDER BY applied_on DESC, id DESC')
      : queryAll('SELECT * FROM leave_requests WHERE employee_id = ? ORDER BY applied_on DESC, id DESC', [user.id]),
    isOwnerHr
      ? queryAll('SELECT * FROM tickets ORDER BY created_at DESC')
      : queryAll('SELECT * FROM tickets WHERE requester_id = ? ORDER BY created_at DESC', [user.id]),
    isTeamLead
      ? queryAll('SELECT * FROM objectives')
      : queryAll('SELECT * FROM objectives WHERE owner_id = ? OR department = ?', [user.id, user.department]),
    isTeamLead
      ? queryAll('SELECT * FROM reviews')
      : queryAll('SELECT * FROM reviews WHERE employee_id = ?', [user.id]),
    isTeamLead
      ? queryAll('SELECT * FROM timesheets ORDER BY date DESC')
      : queryAll('SELECT * FROM timesheets WHERE employee_id = ? ORDER BY date DESC', [user.id]),
    queryAll('SELECT * FROM rbac_roles'),
    user.rbacRole === 'Owner'
      ? queryAll('SELECT * FROM audit_logs ORDER BY timestamp DESC LIMIT 50')
      : Promise.resolve([]),
    queryAll('SELECT * FROM holidays ORDER BY date ASC'),
    user.rbacRole === 'Owner'
      ? Promise.resolve([])
      : queryAll('SELECT * FROM todos WHERE employee_id = ? ORDER BY done ASC, created_at DESC', [user.id]),
    isTeamLead
      ? queryAll('SELECT * FROM early_logout_requests ORDER BY created_at DESC, id DESC')
      : queryAll('SELECT * FROM early_logout_requests WHERE employee_id = ? ORDER BY created_at DESC, id DESC', [user.id]),
  ]);

  const rawSettings = JSON.parse(secRow?.settings_json || '{}');
  const mgrPolicy = normalizeManagerPolicy(rawSettings.managerPolicy);
  const securitySettings = { ...rawSettings, managerPolicy: mgrPolicy };

  const allEmployees = allEmployeesRows.map(mapEmployee);
  const employees =
    user.rbacRole === 'Owner'
      ? allEmployees
      : user.rbacRole === 'HR'
      ? allEmployees.filter((e) => e.rbacRole !== 'Owner').map((e) => (e.id === user.id ? e : redactPrivateInfo(e)))
      : user.rbacRole === 'Manager'
      ? allEmployees
          .filter((e) => managerCanSeeEmployee(user, e, mgrPolicy))
          .map((e) =>
            e.id === user.id
              ? e
              : redactPrivateInfo(e, {
                  showPersonal: mgrPolicy.canViewPersonalDetails,
                  showSalary: mgrPolicy.canViewSalaries,
                })
          )
      : allEmployees.filter((e) => e.id === user.id);

  const visibleEmpIds = new Set(employees.map((e) => e.id));
  const filterTeamRows = (rows, idField = 'employeeId') =>
    user.rbacRole === 'Manager' ? rows.filter((r) => visibleEmpIds.has(r[idField])) : rows;

  const docCols = `id, title, category, owner_id, uploaded_by, uploaded_at, size, format, status, access_level, expiry_date, summary, file_name, mime_type,
    CASE WHEN file_data IS NOT NULL AND length(file_data) > 0 THEN 1 ELSE 0 END AS has_file`;

  const [
    rawDocRows,
    rawPayslipRows,
    rawOnboardingRows,
    rawAssetRows,
    rawWfhRows,
    rawLeadRows,
    rawTaskSheetRows,
  ] = await Promise.all([
    user.rbacRole === 'Owner' || (user.rbacRole === 'Manager' && mgrPolicy.canViewPersonalDetails) || isOwnerHr
      ? queryAll(`SELECT ${docCols} FROM documents ORDER BY uploaded_at DESC`)
      : queryAll(`SELECT ${docCols} FROM documents WHERE owner_id = ? OR owner_id = 'All Employees' ORDER BY uploaded_at DESC`, [user.id]),
    user.rbacRole === 'Owner' || (user.rbacRole === 'Manager' && mgrPolicy.canViewSalaries)
      ? queryAll('SELECT * FROM payslips ORDER BY pay_date DESC')
      : queryAll('SELECT * FROM payslips WHERE employee_id = ? ORDER BY pay_date DESC', [user.id]),
    isOwnerHr || (user.rbacRole === 'Manager' && mgrPolicy.allowedSpaces.itadmin)
      ? queryAll('SELECT * FROM onboarding')
      : queryAll('SELECT * FROM onboarding WHERE employee_id = ?', [user.id]),
    isOwnerHr || (user.rbacRole === 'Manager' && mgrPolicy.allowedSpaces.itadmin)
      ? queryAll('SELECT * FROM assets')
      : queryAll('SELECT * FROM assets WHERE assigned_to = ?', [user.id]),
    user.rbacRole === 'Owner' || user.rbacRole === 'HR' || (user.rbacRole === 'Manager' && mgrPolicy.allowedSpaces.screentime)
      ? queryAll('SELECT * FROM wfh_activity ORDER BY date DESC, active_seconds DESC')
      : queryAll('SELECT * FROM wfh_activity WHERE employee_id = ? ORDER BY date DESC', [user.id]),
    user.rbacRole === 'Manager' && !mgrPolicy.allowedSpaces.leads
      ? Promise.resolve([])
      : isTeamLead
      ? queryAll('SELECT * FROM leads ORDER BY created_at DESC, id DESC')
      : queryAll('SELECT * FROM leads WHERE owner_id = ? ORDER BY created_at DESC', [user.id]),
    user.rbacRole === 'Manager' && !mgrPolicy.allowedSpaces.tasksheet
      ? Promise.resolve([])
      : isTeamLead
      ? queryAll('SELECT * FROM task_sheet ORDER BY due_date ASC, created_at DESC, id DESC')
      : queryAll(
          `SELECT * FROM task_sheet
           WHERE assignee_id = ? OR created_by = ? OR lead_id IN (SELECT id FROM leads WHERE owner_id = ?)
           ORDER BY due_date ASC, created_at DESC, id DESC`,
          [user.id, user.id, user.id]
        ),
  ]);

  const attendanceLogs = filterTeamRows(
    rawAttRows.map((a) => ({
      id: a.id,
      employeeId: a.employee_id,
      date: a.date,
      clockIn: a.clock_in,
      clockOut: a.clock_out,
      hours: a.hours,
      mode: a.mode,
      status: a.status,
      note: a.note,
      breakStartedAt: a.break_started_at || '',
      breakMinutes: Number(a.break_minutes || 0),
    }))
  );

  const leaveRequests = filterTeamRows(
    rawLeaveRows.map((l) => ({
      id: l.id,
      employeeId: l.employee_id,
      type: l.type,
      from: l.from_date,
      to: l.to_date,
      days: Number(l.days),
      reason: l.reason,
      status: l.status,
      appliedOn: l.applied_on,
      approverId: l.approver_id,
    }))
  );

  const rawDocs = rawDocRows.map((d) => ({
    id: d.id,
    title: d.title,
    category: d.category,
    ownerId: d.owner_id,
    uploadedBy: d.uploaded_by,
    uploadedAt: d.uploaded_at,
    size: d.size,
    format: d.format,
    status: d.status,
    accessLevel: d.access_level,
    expiryDate: d.expiry_date,
    summary: d.summary,
    fileName: d.file_name || '',
    mimeType: d.mime_type || '',
    hasAttachment: Boolean(d.has_file),
  }));
  const documents =
    user.rbacRole === 'Manager' && mgrPolicy.canViewPersonalDetails
      ? rawDocs.filter((d) => d.ownerId === 'All Employees' || visibleEmpIds.has(d.ownerId))
      : rawDocs;

  const payslips = filterTeamRows(
    rawPayslipRows.map((p) => ({
      id: p.id,
      employeeId: p.employee_id,
      month: p.month,
      payDate: p.pay_date,
      paidDays: Number(p.paid_days),
      lopDays: Number(p.lop_days),
      bankRef: p.bank_ref,
      earnings: JSON.parse(p.earnings_json),
      deductions: JSON.parse(p.deductions_json),
    }))
  );

  const tickets = rawTicketRows.map((t) => ({
    id: t.id,
    title: t.title,
    category: t.category,
    priority: t.priority,
    status: t.status,
    requesterId: t.requester_id,
    assigneeId: t.assignee_id,
    createdAt: t.created_at,
    slaDue: t.sla_due,
    description: t.description,
    comments: JSON.parse(t.comments_json || '[]'),
  }));

  const objectives = rawObjRows.map((o) => ({
    id: o.id,
    title: o.title,
    ownerId: o.owner_id,
    department: o.department,
    cycle: o.cycle,
    progress: Number(o.progress),
    confidence: o.confidence,
    keyResults: JSON.parse(o.key_results_json || '[]'),
  }));

  const reviews = rawReviewRows.map((r) => ({
    id: r.id,
    employeeId: r.employee_id,
    reviewerId: r.reviewer_id,
    cycle: r.cycle,
    status: r.status,
    overallRating: Number(r.overall_rating),
    competencies: JSON.parse(r.competencies_json || '{}'),
    selfSummary: r.self_summary,
    managerNotes: r.manager_notes,
  }));

  const timesheets = rawTsRows.map((ts) => ({
    id: ts.id,
    employeeId: ts.employee_id,
    date: ts.date,
    project: ts.project,
    task: ts.task,
    hours: Number(ts.hours),
    billable: Boolean(ts.billable),
    status: ts.status,
  }));

  const onboarding = filterTeamRows(
    rawOnboardingRows.map((ob) => ({
      id: ob.id,
      employeeId: ob.employee_id,
      trackName: ob.track_name,
      targetDate: ob.target_date,
      steps: JSON.parse(ob.steps_json || '[]'),
    }))
  );

  const assets = filterTeamRows(
    rawAssetRows.map((a) => ({
      id: a.id,
      name: a.name,
      category: a.category,
      serial: a.serial,
      assignedTo: a.assigned_to,
      assignedDate: a.assigned_date,
      condition: a.condition,
      warrantyEnd: a.warranty_end,
    })),
    'assignedTo'
  );

  const rolesConfig = {};
  for (const r of rolesRows) {
    rolesConfig[r.role_name] = {
      label: r.role_name,
      badge: r.badge,
      description: r.description,
      permissions: JSON.parse(r.permissions_json),
    };
  }

  const holidays = rawHolidayRows.map((h) => ({
    id: h.id,
    date: h.date,
    name: h.name,
    type: h.type,
    declaredBy: h.declared_by,
    isDeclared: Boolean(h.is_declared),
  }));

  const wfhActivity = filterTeamRows(
    rawWfhRows.map((w) => ({
      id: w.id,
      employeeId: w.employee_id,
      date: w.date,
      workMode: w.work_mode,
      activeSeconds: Number(w.active_seconds || 0),
      idleSeconds: Number(w.idle_seconds || 0),
      mouseEvents: Number(w.mouse_events || 0),
      keyEvents: Number(w.key_events || 0),
      lastActiveAt: w.last_active_at || '—',
      status: w.status || 'Active',
      activeApp: w.active_app || '',
      windowTitle: w.window_title || '',
      screenInfo: w.screen_info || '',
      deviceHost: w.device_host || '',
      trackerSource: w.tracker_source || 'Web Tab',
      updatedAtMs: Number(w.updated_at_ms || 0),
    }))
  );

  const todos = rawTodoRows.map((td) => ({
    id: td.id,
    employeeId: td.employee_id,
    title: td.title,
    priority: td.priority,
    dueDate: td.due_date || '',
    done: Boolean(td.done),
    createdAt: td.created_at,
  }));

  const leads = rawLeadRows.map((ld) => ({
    id: ld.id,
    name: ld.name,
    company: ld.company,
    email: ld.email || '',
    phone: ld.phone || '',
    source: ld.source,
    stage: ld.stage,
    valueInr: Number(ld.value_inr || 0),
    ownerId: ld.owner_id,
    followUp: ld.follow_up || '',
    notes: ld.notes || '',
    createdAt: ld.created_at,
  }));

  const taskSheet = rawTaskSheetRows.map((ts) => ({
    id: ts.id,
    title: ts.title,
    leadId: ts.lead_id || '',
    assigneeId: ts.assignee_id || '',
    category: ts.category || 'CRM Follow-Up',
    priority: ts.priority || 'Medium',
    status: ts.status || 'Pending',
    dueDate: ts.due_date || '',
    hoursSpent: Number(ts.hours_spent || 0),
    notes: ts.notes || '',
    createdBy: ts.created_by || '',
    createdAt: ts.created_at,
  }));

  const earlyLogoutRequests = filterTeamRows(
    rawEarlyRows.map((er) => ({
      id: er.id,
      employeeId: er.employee_id,
      attendanceId: er.attendance_id || '',
      shiftDate: er.shift_date,
      requestedTime: er.requested_time,
      reason: er.reason,
      status: er.status,
      deductionPct: Number(er.deduction_pct ?? 4.55),
      reviewedBy: er.reviewed_by || '',
      reviewedAt: er.reviewed_at || '',
      createdAt: er.created_at,
    }))
  );

  return res.json({
    dbTarget: DB_TARGET,
    user,
    employees,
    attendanceLogs,
    leaveRequests,
    earlyLogoutRequests,
    holidays,
    wfhActivity,
    todos,
    leads,
    taskSheet,
    documents,
    payslips,
    tickets,
    objectives,
    reviews,
    timesheets,
    onboarding,
    assets,
    rolesConfig,
    securitySettings,
    auditLogs,
  });
});

// Lightweight high-frequency live sync endpoint (screen time, mouse/keys, clock-in state)
app.get('/api/live-pulse', authMiddleware, async (req, res) => {
  const user = req.user;
  const isTeamLead = PRIVILEGED_ROLES.has(user.rbacRole);
  const today = getActiveShiftDateIst();

  const [secRow, empScopeRows, rawWfhRows, rawAttRows] = await Promise.all([
    user.rbacRole === 'Manager'
      ? queryOne('SELECT settings_json FROM security_settings WHERE id = 1')
      : Promise.resolve(null),
    user.rbacRole === 'Manager'
      ? queryAll('SELECT id, rbac_role, department FROM employees')
      : Promise.resolve([]),
    user.rbacRole === 'Owner' || user.rbacRole === 'HR' || user.rbacRole === 'Manager'
      ? queryAll('SELECT * FROM wfh_activity WHERE date = ? ORDER BY active_seconds DESC', [today])
      : queryAll('SELECT * FROM wfh_activity WHERE employee_id = ? AND date = ?', [user.id, today]),
    isTeamLead
      ? queryAll('SELECT * FROM attendance_logs WHERE date = ? OR clock_out = ? ORDER BY date DESC, id DESC', [today, '—'])
      : queryAll('SELECT * FROM attendance_logs WHERE employee_id = ? AND (date = ? OR clock_out = ?) ORDER BY date DESC, id DESC', [user.id, today, '—']),
  ]);

  let visibleIds = null;
  if (user.rbacRole === 'Manager') {
    const rawSettings = JSON.parse(secRow?.settings_json || '{}');
    const mgrPolicy = normalizeManagerPolicy(rawSettings.managerPolicy);
    if (!mgrPolicy.allowedSpaces.screentime) {
      return res.json({ wfhActivity: [], attendanceLogs: [] });
    }
    visibleIds = new Set(
      empScopeRows
        .map((e) => ({ id: e.id, rbacRole: e.rbac_role, department: e.department }))
        .filter((e) => managerCanSeeEmployee(user, e, mgrPolicy))
        .map((e) => e.id)
    );
  }

  const wfhActivity = rawWfhRows
    .filter((w) => !visibleIds || visibleIds.has(w.employee_id))
    .map((w) => ({
      id: w.id,
      employeeId: w.employee_id,
      date: w.date,
      workMode: w.work_mode,
      activeSeconds: Number(w.active_seconds || 0),
      idleSeconds: Number(w.idle_seconds || 0),
      mouseEvents: Number(w.mouse_events || 0),
      keyEvents: Number(w.key_events || 0),
      lastActiveAt: w.last_active_at || '—',
      status: w.status || 'Active',
      activeApp: w.active_app || '',
      windowTitle: w.window_title || '',
      screenInfo: w.screen_info || '',
      deviceHost: w.device_host || '',
      trackerSource: w.tracker_source || 'Web Tab',
      updatedAtMs: Number(w.updated_at_ms || 0),
    }));

  const attendanceLogs = rawAttRows
    .filter((a) => !visibleIds || visibleIds.has(a.employee_id))
    .map((a) => ({
      id: a.id,
      employeeId: a.employee_id,
      date: a.date,
      clockIn: a.clock_in,
      clockOut: a.clock_out,
      hours: a.hours,
      mode: a.mode,
      status: a.status,
      note: a.note,
      breakStartedAt: a.break_started_at || '',
      breakMinutes: Number(a.break_minutes || 0),
    }));

  return res.json({ wfhActivity, attendanceLogs, today });
});

// --- EMPLOYEES CRUD + IMAGES + PASSWORD/KICKOUT ---
app.post('/api/employees', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Workspace Owners can create employee accounts' });
  }
  const b = req.body || {};
  if (!b.name || !b.email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }
  if (b.rbacRole === 'Owner' && req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only an existing Owner can add another Owner' });
  }
  const existingEmail = await queryOne('SELECT id FROM employees WHERE lower(email) = lower(?)', [
    b.email.trim(),
  ]);
  if (existingEmail) {
    return res.status(409).json({ error: 'An employee with this email already exists' });
  }
  const allIds = await queryAll('SELECT id FROM employees');
  const maxNum = allIds.reduce((m, r) => {
    const n = Number(String(r.id || '').replace(/\D/g, '')) || 0;
    return Math.max(m, n);
  }, 0);
  const nextNum = String(maxNum + 1).padStart(3, '0');
  const id = `TRI-${nextNum}`;
  const rawPwd = b.password && String(b.password).length >= 6 ? String(b.password) : 'Trilumina@2026';
  const pwdHash = bcrypt.hashSync(rawPwd, 10);
  const acct = (b.accountFull || '501000000000').trim();

  const statutory = {
    pan: (b.pan || 'PENDINGKYC').toUpperCase(),
    aadhaarMasked: b.aadhaarMasked || 'XXXX-XXXX-0000',
    uan: b.uan || 'Pending Allocation',
    pfNumber: `AP/HYD/0048291/${nextNum}`,
    esicNumber: 'Exempt (> ₹21k)',
    taxRegime: 'New',
    ptState: 'Telangana',
    gratuityEligible: false,
    kycVerified: Boolean(b.pan && b.accountFull),
    bank: {
      bankName: b.bankName || 'HDFC Bank',
      accountFull: acct,
      accountMasked: `••••••••${acct.slice(-4)}`,
      ifsc: (b.ifsc || 'HDFC0000512').toUpperCase(),
      branch: 'Hyderabad',
      accountType: 'Salary Savings',
      verified: Boolean(b.accountFull),
    },
  };

  await execSql(
    `INSERT INTO employees (
      id, name, email, password_hash, rbac_role, job_role, department, practice,
      phone, location, work_mode, employment_type, status, join_date, manager_id,
      avatar_color, profile_image, pan_image, aadhaar_image, skills_json, bio,
      emergency_contact_json, ctc_annual, leave_balance_json, statutory_json,
      is_active, token_version
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1)`,
    [
      id,
      b.name.trim(),
      b.email.trim().toLowerCase(),
      pwdHash,
      b.rbacRole || 'Employee',
      b.role || 'Software Engineer',
      b.department || 'Engineering',
      `${b.department || 'Engineering'} Practice`,
      b.phone || '+91 ',
      b.location || 'Hyderabad Studio',
      b.workMode || 'Hybrid',
      'Full-Time',
      'Active',
      b.joinDate || getIstDate(),
      b.managerId || null,
      '#ea580c',
      b.profileImage || null,
      b.panImage || null,
      b.aadhaarImage || null,
      JSON.stringify(
        Array.isArray(b.skills)
          ? b.skills
          : String(b.skills || '')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
      ),
      `Member of Trilumina ${b.department || 'Engineering'} team.`,
      JSON.stringify({ name: 'Pending Update', relation: 'Family', phone: '—' }),
      Number(b.ctcAnnual) || 1200000,
      JSON.stringify({ casual: 6, sick: 6, earned: 12, compOff: 0 }),
      JSON.stringify(statutory),
    ]
  );

  await addAudit(`${req.user.name} (${req.user.id})`, `Created Employee ${id} (${b.name})`, id, 'Info', req.ip);
  const created = mapEmployee(await queryOne('SELECT * FROM employees WHERE id = ?', [id]));
  return res.status(201).json({ employee: created });
});

app.put('/api/employees/:id', authMiddleware, async (req, res) => {
  const targetId = req.params.id;
  const isOwner = req.user.rbacRole === 'Owner';
  const isSelf = req.user.id === targetId;
  const mgrPolicy = req.user.rbacRole === 'Manager' ? await getManagerPolicy() : null;
  const canAdminEditPersonal = isOwner || (req.user.rbacRole === 'Manager' && Boolean(mgrPolicy?.canEditPersonalDetails));
  if (!canAdminEditPersonal && !isSelf) {
    return res.status(403).json({ error: 'Only Workspace Owners, permitted Managers, or the employee themselves can update personal or bank details' });
  }
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [targetId]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });

  const cur = mapEmployee(existing);
  if (!isOwner && !isSelf && !managerCanSeeEmployee(req.user, cur, mgrPolicy)) {
    return res.status(403).json({ error: 'Not authorized to modify this account under current Manager roster scope' });
  }
  const b = req.body || {};

  const nextName = b.name ?? cur.name;
  const nextJobRole = canAdminEditPersonal ? (b.role ?? cur.role) : cur.role;
  const nextDept = canAdminEditPersonal ? (b.department ?? cur.department) : cur.department;
  const nextRbac = isOwner ? (b.rbacRole ?? cur.rbacRole) : cur.rbacRole;
  const nextCtc =
    isOwner || mgrPolicy?.canEditSalariesAndPayroll
      ? b.ctcAnnual !== undefined
        ? Number(b.ctcAnnual)
        : cur.ctcAnnual
      : cur.ctcAnnual;
  const nextStatus = canAdminEditPersonal ? (b.status ?? cur.status) : cur.status;
  const nextManager = canAdminEditPersonal ? (b.managerId !== undefined ? b.managerId : cur.managerId) : cur.managerId;
  const nextWorkMode =
    isOwner || mgrPolicy?.canChangeWorkMode ? (b.workMode ?? cur.workMode) : cur.workMode;
  const nextLocation = b.location ?? cur.location;
  const nextBio = b.bio ?? cur.bio;

  const nextPhone = b.phone ?? cur.phone;
  const nextSkills = b.skills ?? cur.skills;
  const nextEmergency = b.emergencyContact ?? cur.emergencyContact;
  const rawStatutory = b.statutory ?? cur.statutory;
  const nextStatutory = canAdminEditPersonal
    ? rawStatutory
    : {
        ...cur.statutory,
        pan: rawStatutory.pan ?? cur.statutory.pan,
        aadhaarMasked: rawStatutory.aadhaarMasked ?? cur.statutory.aadhaarMasked,
        uan: rawStatutory.uan ?? cur.statutory.uan,
        pfNumber: rawStatutory.pfNumber ?? cur.statutory.pfNumber,
        esicNumber: rawStatutory.esicNumber ?? cur.statutory.esicNumber,
        ptState: rawStatutory.ptState ?? cur.statutory.ptState,
        taxRegime: cur.statutory.taxRegime,
        taxDeclaration: cur.statutory.taxDeclaration,
        gratuityEligible: cur.statutory.gratuityEligible,
        kycVerified: cur.statutory.kycVerified,
        bank: rawStatutory.bank
          ? {
              ...cur.statutory.bank,
              bankName: rawStatutory.bank.bankName ?? cur.statutory.bank.bankName,
              accountFull: rawStatutory.bank.accountFull ?? cur.statutory.bank.accountFull,
              accountMasked: rawStatutory.bank.accountMasked ?? cur.statutory.bank.accountMasked,
              ifsc: rawStatutory.bank.ifsc ?? cur.statutory.bank.ifsc,
              branch: rawStatutory.bank.branch ?? cur.statutory.bank.branch,
              accountType: rawStatutory.bank.accountType ?? cur.statutory.bank.accountType,
              verified: cur.statutory.bank?.verified ?? false,
            }
          : cur.statutory.bank,
      };
  const nextProfileImg = b.profileImage !== undefined ? b.profileImage : cur.profileImage;
  const nextPanImg = typeof b.panImage === 'string' && b.panImage.startsWith('data:') ? b.panImage : existing.pan_image;
  const nextAadhaarImg = typeof b.aadhaarImage === 'string' && b.aadhaarImage.startsWith('data:') ? b.aadhaarImage : existing.aadhaar_image;

  await execSql(
    `UPDATE employees SET
      name = ?, rbac_role = ?, job_role = ?, department = ?, phone = ?,
      location = ?, bio = ?, work_mode = ?, status = ?, manager_id = ?,
      profile_image = ?, pan_image = ?, aadhaar_image = ?,
      skills_json = ?, emergency_contact_json = ?, ctc_annual = ?, statutory_json = ?
    WHERE id = ?`,
    [
      nextName,
      nextRbac,
      nextJobRole,
      nextDept,
      nextPhone,
      nextLocation,
      nextBio,
      nextWorkMode,
      nextStatus,
      nextManager,
      nextProfileImg,
      nextPanImg,
      nextAadhaarImg,
      JSON.stringify(nextSkills),
      JSON.stringify(nextEmergency),
      nextCtc,
      JSON.stringify(nextStatutory),
      targetId,
    ]
  );

  await addAudit(`${req.user.name} (${req.user.id})`, `Updated Employee Record ${targetId}`, targetId, 'Sensitive', req.ip);
  const updated = mapEmployee(await queryOne('SELECT * FROM employees WHERE id = ?', [targetId]));
  return res.json({ employee: updated });
});

app.get('/api/employees/:id/kyc-images', authMiddleware, async (req, res) => {
  const targetId = req.params.id;
  const isOwner = req.user.rbacRole === 'Owner';
  const isSelf = req.user.id === targetId;
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [targetId]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager' && !isSelf) {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canViewPersonalDetails && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !isSelf && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner (or permitted Manager / profile owner) can access KYC images' });
  }
  return res.json({
    id: existing.id,
    panImage: existing.pan_image || null,
    aadhaarImage: existing.aadhaar_image || null,
  });
});

app.post('/api/employees/:id/images', authMiddleware, async (req, res) => {
  const targetId = req.params.id;
  const isOwner = req.user.rbacRole === 'Owner';
  const isSelf = req.user.id === targetId;
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [targetId]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager' && !isSelf) {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canEditPersonalDetails && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !isSelf && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner, permitted Manager, or profile owner can update profile or KYC images' });
  }

  const { field, dataUrl } = req.body || {};
  const colMap = {
    profileImage: 'profile_image',
    panImage: 'pan_image',
    aadhaarImage: 'aadhaar_image',
  };
  const col = colMap[field];
  if (!col) return res.status(400).json({ error: 'Invalid image field' });

  await execSql(`UPDATE employees SET ${col} = ? WHERE id = ?`, [dataUrl || null, targetId]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Updated ${field} for ${targetId}`, targetId, 'Sensitive', req.ip);
  const updated = mapEmployee(await queryOne('SELECT * FROM employees WHERE id = ?', [targetId]));
  return res.json({ employee: updated });
});

app.patch('/api/employees/:id/tax', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canEditSalariesAndPayroll && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner (or permitted Manager) can set tax regime and declarations' });
  }
  const stat = JSON.parse(existing.statutory_json || '{}');
  const { taxRegime, taxDeclaration } = req.body || {};
  if (taxRegime === 'New' || taxRegime === 'Old') {
    stat.taxRegime = taxRegime;
  }
  if (taxDeclaration) {
    stat.taxDeclaration = {
      sec80c: Number(taxDeclaration.sec80c || 0),
      sec80d: Number(taxDeclaration.sec80d || 0),
      hraExempt: Number(taxDeclaration.hraExempt || 0),
    };
  }
  await execSql('UPDATE employees SET statutory_json = ? WHERE id = ?', [JSON.stringify(stat), req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Fixed Tax Configuration (${stat.taxRegime}) for ${req.params.id}`, req.params.id, 'Sensitive', req.ip);
  return res.json({ ok: true, taxRegime: stat.taxRegime, taxDeclaration: stat.taxDeclaration });
});

app.patch('/api/employees/:id/salary', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canEditSalariesAndPayroll && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only Workspace Owners (or permitted Managers) can change employee salaries' });
  }

  const { ctcAnnual, monthlySalary } = req.body || {};
  let nextCtc = 0;
  if (monthlySalary !== undefined && monthlySalary !== null && monthlySalary !== '') {
    nextCtc = Math.round(Number(monthlySalary) * 12);
  } else if (ctcAnnual !== undefined && ctcAnnual !== null && ctcAnnual !== '') {
    nextCtc = Math.round(Number(ctcAnnual));
  }
  if (!Number.isFinite(nextCtc) || nextCtc <= 0) {
    return res.status(400).json({ error: 'Salary must be a positive amount' });
  }

  await execSql('UPDATE employees SET ctc_annual = ? WHERE id = ?', [nextCtc, req.params.id]);
  await addAudit(
    `${req.user.name} (${req.user.id})`,
    `Updated Salary for ${existing.name} (${req.params.id}) to ₹${nextCtc.toLocaleString('en-IN')}/yr`,
    req.params.id,
    'Sensitive',
    req.ip
  );
  const updated = mapEmployee(await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id]));
  return res.json({ ok: true, employee: updated });
});

app.patch('/api/employees/:id/work-mode', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canChangeWorkMode && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner (or permitted Manager) can assign WFH or work mode' });
  }
  const { workMode } = req.body || {};
  if (!['Remote', 'Hybrid', 'On-Site'].includes(workMode)) {
    return res.status(400).json({ error: 'workMode must be Remote, Hybrid, or On-Site' });
  }
  await execSql('UPDATE employees SET work_mode = ? WHERE id = ?', [workMode, req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Assigned Work Mode: ${workMode} for ${req.params.id}`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true, workMode });
});

app.post('/api/employees/:id/verify-kyc', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const existing = await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = mgrPolicy.canEditPersonalDetails && managerCanSeeEmployee(req.user, mapEmployee(existing), mgrPolicy);
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner (or permitted Manager) can verify KYC' });
  }
  const stat = JSON.parse(existing.statutory_json || '{}');
  stat.kycVerified = true;
  if (stat.bank) stat.bank.verified = true;
  await execSql('UPDATE employees SET statutory_json = ? WHERE id = ?', [JSON.stringify(stat), req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, 'Approved Bank & Statutory KYC', req.params.id, 'Info', req.ip);
  return res.json({ employee: mapEmployee(await queryOne('SELECT * FROM employees WHERE id = ?', [req.params.id])) });
});

app.post('/api/employees/:id/reset-password', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can reset employee passwords' });
  }
  const { newPassword } = req.body || {};
  if (!newPassword || String(newPassword).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const existing = await queryOne('SELECT id, name, rbac_role FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  if (existing.rbac_role === 'Owner' && req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only an Owner can reset an Owner password' });
  }
  const hash = bcrypt.hashSync(String(newPassword), 10);
  await execSql('UPDATE employees SET password_hash = ?, token_version = token_version + 1 WHERE id = ?', [hash, req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Reset Password & Revoked Sessions for ${req.params.id}`, existing.name, 'Security', req.ip);
  return res.json({ ok: true });
});

app.post('/api/employees/:id/revoke-session', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can force logout an employee' });
  }
  const existing = await queryOne('SELECT id, name, rbac_role FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  if (existing.rbac_role === 'Owner' && req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only an Owner can force logout an Owner session' });
  }
  await execSql('UPDATE employees SET token_version = token_version + 1 WHERE id = ?', [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Force Logged Out Session for ${req.params.id}`, existing.name, 'Security', req.ip);
  return res.json({ ok: true });
});

app.post('/api/employees/:id/kick', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can offboard / kick out team members' });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot kick out your own active account' });
  }
  const existing = await queryOne('SELECT id, name, rbac_role FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  if (existing.rbac_role === 'Owner' && req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only an Owner can deactivate an Owner account' });
  }
  await execSql("UPDATE employees SET is_active = 0, status = 'Exited', token_version = token_version + 1 WHERE id = ?", [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Offboarded & Kicked Out ${req.params.id}`, existing.name, 'Security', req.ip);
  return res.json({ ok: true });
});

app.post('/api/employees/:id/restore', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can restore access' });
  }
  const existing = await queryOne('SELECT id, name FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  await execSql("UPDATE employees SET is_active = 1, status = 'Active' WHERE id = ?", [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Restored Team Access for ${req.params.id}`, existing.name, 'Security', req.ip);
  return res.json({ ok: true });
});

app.delete('/api/employees/:id', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner can permanently delete an employee record' });
  }
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'Cannot delete your own account' });
  }
  const existing = await queryOne('SELECT id, name FROM employees WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Employee not found' });
  await execSql('DELETE FROM employees WHERE id = ?', [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Permanently Deleted Employee ${req.params.id}`, existing.name, 'Security', req.ip);
  return res.json({ ok: true });
});

// --- ATTENDANCE & LEAVES ---
app.post('/api/attendance/clock', authMiddleware, async (req, res) => {
  const { action } = req.body || {};
  const nowStr = getIstTime();
  const today = getActiveShiftDateIst();
  if (action === 'in') {
    const existingOpen = await queryOne(
      "SELECT * FROM attendance_logs WHERE employee_id = ? AND clock_out = '—' ORDER BY date DESC, id DESC LIMIT 1",
      [req.user.id]
    );
    if (existingOpen && existingOpen.mode !== 'No Check-In') {
      if (existingOpen.break_started_at) {
        // Resuming from break if clocked back in
        const addedMins = diffOvernightMins(existingOpen.break_started_at, nowStr);
        const totalBreakMins = Number(existingOpen.break_minutes || 0) + addedMins;
        await execSql(
          "UPDATE attendance_logs SET break_started_at = '', break_minutes = ?, hours = 'In Progress' WHERE id = ?",
          [totalBreakMins, existingOpen.id]
        );
      }
      return res.json({
        clockInTime: existingOpen.clock_in,
        status: existingOpen.status,
        id: existingOpen.id,
        date: existingOpen.date,
      });
    }
    const status = computeAttendanceStatus(nowStr);
    const note =
      status === 'Present (Grace)'
        ? 'Within 15m grace (≤ 09:15 AM EST) • 1h lunch exempted'
        : status === 'Late'
        ? 'Clock-in past 09:15 AM EST grace (₹0 deduction)'
        : 'On-time Clock-In (Shift 09:00 AM – 06:00 PM EST)';
    const autoMarked = await queryOne(
      "SELECT id FROM attendance_logs WHERE employee_id = ? AND date = ? AND mode = 'No Check-In' LIMIT 1",
      [req.user.id, today]
    );
    let id;
    if (autoMarked) {
      id = autoMarked.id;
      await execSql(
        "UPDATE attendance_logs SET clock_in = ?, clock_out = '—', hours = 'In Progress', mode = ?, status = ?, note = ?, break_started_at = '', break_minutes = 0 WHERE id = ?",
        [nowStr, req.user.workMode || 'Studio', status, note, id]
      );
    } else {
      id = `ATT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
      await execSql(
        'INSERT INTO attendance_logs (id, employee_id, date, clock_in, clock_out, hours, mode, status, note, break_started_at, break_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)',
        [id, req.user.id, today, nowStr, '—', 'In Progress', req.user.workMode || 'Studio', status, note, '']
      );
    }
    await addAudit(`${req.user.name} (${req.user.id})`, `Clocked In at ${nowStr} (${status})`, req.user.id, 'Info', req.ip);
    return res.json({ clockInTime: nowStr, status, id, date: today });
  } else if (action === 'break_start') {
    const openLog = await queryOne(
      "SELECT * FROM attendance_logs WHERE employee_id = ? AND clock_out = '—' ORDER BY date DESC, id DESC LIMIT 1",
      [req.user.id]
    );
    if (!openLog) return res.status(400).json({ error: 'Clock in first before starting a break' });
    if (openLog.break_started_at) {
      return res.status(409).json({ error: `Already on break since ${openLog.break_started_at} EST` });
    }
    await execSql("UPDATE attendance_logs SET break_started_at = ?, hours = 'On Break' WHERE id = ?", [
      nowStr,
      openLog.id,
    ]);
    await addAudit(`${req.user.name} (${req.user.id})`, `Started Break at ${nowStr}`, req.user.id, 'Info', req.ip);
    return res.json({ breakStartedAt: nowStr, id: openLog.id, date: openLog.date });
  } else if (action === 'break_end') {
    const openLog = await queryOne(
      "SELECT * FROM attendance_logs WHERE employee_id = ? AND clock_out = '—' ORDER BY date DESC, id DESC LIMIT 1",
      [req.user.id]
    );
    if (!openLog || !openLog.break_started_at) {
      return res.status(400).json({ error: 'You are not currently on a break' });
    }
    const addedMins = diffOvernightMins(openLog.break_started_at, nowStr);
    const totalBreakMins = Number(openLog.break_minutes || 0) + addedMins;
    const breakNote = `Break: ${totalBreakMins}m (${totalBreakMins <= 60 ? 'within 1h exempted' : `${totalBreakMins - 60}m over 1h`})`;
    const cleanBase = String(openLog.note || '').replace(/\s*•?\s*Break:[^•]*/g, '').trim();
    const nextNote = cleanBase ? `${cleanBase} • ${breakNote}` : breakNote;
    await execSql(
      "UPDATE attendance_logs SET break_started_at = '', break_minutes = ?, hours = 'In Progress', note = ? WHERE id = ?",
      [totalBreakMins, nextNote, openLog.id]
    );
    await addAudit(`${req.user.name} (${req.user.id})`, `Resumed Shift from Break at ${nowStr} (+${addedMins}m break)`, req.user.id, 'Info', req.ip);
    return res.json({ resumedAt: nowStr, breakAdded: addedMins, totalBreakMinutes: totalBreakMins });
  } else {
    const openLog = await queryOne(
      "SELECT * FROM attendance_logs WHERE employee_id = ? AND clock_out = '—' ORDER BY date DESC, id DESC LIMIT 1",
      [req.user.id]
    );
    if (!openLog) {
      return res.status(400).json({ error: 'No active Clock-In session found' });
    }
    const isEarly = isEarlyLogoutTime(openLog.clock_in, nowStr);
    let approvedEarly = null;
    if (isEarly) {
      approvedEarly = await queryOne(
        "SELECT * FROM early_logout_requests WHERE employee_id = ? AND shift_date = ? AND status = 'Approved' ORDER BY created_at DESC LIMIT 1",
        [req.user.id, openLog.date]
      );
      if (!approvedEarly && req.user.rbacRole !== 'Owner') {
        return res.status(403).json({
          error: 'Early logout before 06:00 PM EST (04:30 AM IST) requires Manager or Owner approval. Submit an Early Logout Request first (with salary deduction upon approval).',
          requiresEarlyLogoutApproval: true,
          shiftDate: openLog.date,
          attendanceId: openLog.id,
          clockIn: openLog.clock_in,
          currentTime: nowStr,
        });
      }
    }

    let totalBreakMins = Number(openLog.break_minutes || 0);
    if (openLog.break_started_at) {
      totalBreakMins += diffOvernightMins(openLog.break_started_at, nowStr);
    }
    const grossMins = diffOvernightMins(openLog.clock_in, nowStr);
    const lunchExempted = grossMins > 300;
    const worked = computeWorkedDuration(openLog.clock_in, nowStr, true, totalBreakMins);
    let updatedNote = lunchExempted && !String(openLog.note || '').includes('lunch')
      ? `${openLog.note ? openLog.note + ' • ' : ''}1h lunch break exempted`
      : openLog.note;
    if (approvedEarly) {
      const pct = Number(approvedEarly.deduction_pct ?? 4.55).toFixed(2);
      updatedNote = `${updatedNote ? updatedNote + ' • ' : ''}Early Logout Approved (-${pct}% LOP)`;
    }
    await execSql(
      "UPDATE attendance_logs SET clock_out = ?, hours = ?, note = ?, break_started_at = '', break_minutes = ? WHERE id = ?",
      [nowStr, worked, updatedNote, totalBreakMins, openLog.id]
    );
    await addAudit(
      `${req.user.name} (${req.user.id})`,
      approvedEarly
        ? `Early Clock-Out Approved at ${nowStr} (-${Number(approvedEarly.deduction_pct ?? 4.55).toFixed(2)}% LOP)`
        : `Clocked Out at ${nowStr} (${worked} net)`,
      req.user.id,
      approvedEarly ? 'Sensitive' : 'Info',
      req.ip
    );
    return res.json({
      clockOutTime: nowStr,
      worked,
      lunchExempted,
      totalBreakMinutes: totalBreakMins,
      date: openLog.date,
      earlyLogoutApproved: Boolean(approvedEarly),
      deductionPct: approvedEarly ? Number(approvedEarly.deduction_pct ?? 4.55) : 0,
    });
  }
});

app.post('/api/attendance/regularize', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const defaultDate = getActiveShiftDateIst();
  const defaultIn = '09:00';
  const defaultOut = '18:00';
  const b = req.body || {};

  if (!isOwner) {
    if (
      (b.date && String(b.date) !== defaultDate) ||
      (b.clockIn && String(b.clockIn) !== defaultIn) ||
      (b.clockOut && String(b.clockOut) !== defaultOut)
    ) {
      return res.status(403).json({
        error: 'Only Owner can change the date or clock-in/clock-out time on Regularize Attendance Punch',
      });
    }
    if (b.employeeId && String(b.employeeId) !== req.user.id) {
      return res.status(403).json({ error: 'Only Owner can regularize another employee’s punch' });
    }
  }

  const targetEmpId = isOwner && b.employeeId ? String(b.employeeId) : req.user.id;
  const date = isOwner ? String(b.date || defaultDate) : defaultDate;
  const clockIn = isOwner ? String(b.clockIn || defaultIn) : defaultIn;
  const clockOut = isOwner ? String(b.clockOut || defaultOut) : defaultOut;
  const note = String(b.note || '').trim() || 'Regularized punch';

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(clockIn) || !/^\d{2}:\d{2}$/.test(clockOut)) {
    return res.status(400).json({ error: 'Valid YYYY-MM-DD date and HH:MM clock times are required' });
  }

  const worked = computeWorkedDuration(clockIn, clockOut, true, 0);
  const existing = await queryOne(
    'SELECT id FROM attendance_logs WHERE employee_id = ? AND date = ? ORDER BY id DESC LIMIT 1',
    [targetEmpId, date]
  );

  if (existing) {
    await execSql(
      "UPDATE attendance_logs SET clock_in = ?, clock_out = ?, hours = ?, mode = 'Studio', status = 'Regularized', note = ?, break_started_at = '', break_minutes = 0 WHERE id = ?",
      [clockIn, clockOut, worked, note, existing.id]
    );
    await addAudit(`${req.user.name} (${req.user.id})`, `Regularized Attendance ${date} (${clockIn}-${clockOut}) for ${targetEmpId}`, targetEmpId, 'Info', req.ip);
    return res.json({ id: existing.id, updated: true, hours: worked });
  }

  const id = `ATT-${Date.now().toString().slice(-6)}-${Math.floor(10 + Math.random() * 89)}`;
  await execSql(
    "INSERT INTO attendance_logs (id, employee_id, date, clock_in, clock_out, hours, mode, status, note, break_started_at, break_minutes) VALUES (?, ?, ?, ?, ?, ?, 'Studio', 'Regularized', ?, '', 0)",
    [id, targetEmpId, date, clockIn, clockOut, worked, note]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Regularized Attendance ${date} (${clockIn}-${clockOut}) for ${targetEmpId}`, targetEmpId, 'Info', req.ip);
  return res.status(201).json({ id, updated: false, hours: worked });
});

app.post('/api/attendance/mark', authMiddleware, async (req, res) => {
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner, HR, or Manager can mark employee attendance/absent' });
  }
  const { employeeId, date, status, note, clockIn, clockOut } = req.body || {};
  if (!employeeId || !date || !status) {
    return res.status(400).json({ error: 'Employee, date, and status are required' });
  }
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    const targetRow = await queryOne('SELECT * FROM employees WHERE id = ?', [employeeId]);
    if (!mgrPolicy.canMarkAttendance || !targetRow || !managerCanSeeEmployee(req.user, mapEmployee(targetRow), mgrPolicy)) {
      return res.status(403).json({ error: 'Not authorized to mark attendance under current Manager restrictions' });
    }
  }
  try {
    const result = await upsertAttendanceEntry({
      employeeId,
      date,
      status,
      clockIn,
      clockOut,
      note,
      actorName: req.user.name,
      actorId: req.user.id,
      ip: req.ip,
    });
    return res.status(result.updated ? 200 : 201).json(result);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
});

// Strict Owner-only spreadsheet cell update endpoint
app.put('/api/attendance/sheet-cell', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Workspace Owners can access and modify the Detailed Attendance Sheet' });
  }
  const { employeeId, date, status, note, clockIn, clockOut } = req.body || {};
  if (!employeeId || !date || !status) {
    return res.status(400).json({ error: 'Employee, date, and status are required' });
  }
  const target = await queryOne('SELECT rbac_role FROM employees WHERE id = ?', [employeeId]);
  if (!target) return res.status(404).json({ error: 'Employee not found' });
  if (target.rbac_role === 'Owner') {
    return res.status(400).json({ error: 'Owners are excluded from the employee attendance sheet' });
  }
  try {
    const result = await upsertAttendanceEntry({
      employeeId,
      date,
      status,
      clockIn,
      clockOut,
      note,
      actorName: req.user.name,
      actorId: req.user.id,
      ip: req.ip,
    });
    return res.json(result);
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message });
  }
});

// Sync missed check-ins on completed working days as Leave (L)
app.post('/api/attendance/sync-missed', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can trigger missed check-in Leave sync' });
  }
  const result = await syncMissedCheckinsAsLeave(true, req.body?.throughDate || null);
  return res.json({ ok: true, ...result });
});

// --- HOLIDAYS & DECLARED HOLIDAYS ---
app.post('/api/holidays', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can declare or add holidays' });
  }
  const { date, name, type } = req.body || {};
  if (!date || !name) return res.status(400).json({ error: 'Holiday date and name are required' });
  const id = `HOL-${Date.now().toString().slice(-5)}`;
  await execSql(
    'INSERT INTO holidays (id, date, name, type, declared_by, is_declared) VALUES (?, ?, ?, ?, ?, 1)',
    [id, date, name.trim(), type || 'Declared Holiday', `${req.user.name} (${req.user.rbacRole})`]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Declared Holiday: ${name} (${date})`, id, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.put('/api/holidays/:id', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can update holidays' });
  }
  const { date, name, type } = req.body || {};
  await execSql('UPDATE holidays SET date = ?, name = ?, type = ? WHERE id = ?', [
    date,
    name,
    type,
    req.params.id,
  ]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Updated Holiday ${req.params.id} (${name})`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true });
});

app.delete('/api/holidays/:id', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can delete holidays' });
  }
  await execSql('DELETE FROM holidays WHERE id = ?', [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Removed Holiday ${req.params.id}`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true });
});

app.post('/api/leaves', authMiddleware, async (req, res) => {
  const { type, from, to, reason } = req.body || {};
  const holidaySet = await getHolidaySet();
  const workingDates = getWorkingDatesBetween(from, to || from, holidaySet);
  if (workingDates.length === 0) {
    return res.status(400).json({ error: 'Selected dates fall only on exempted weekends (Sat/Sun) or public holidays' });
  }
  const id = `LR-${Math.floor(500 + Math.random() * 499)}`;
  await execSql(
    'INSERT INTO leave_requests (id, employee_id, type, from_date, to_date, days, reason, status, applied_on, approver_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, req.user.id, type, from, to || from, workingDates.length, reason || 'Time off', 'Pending', getIstDate(), req.user.managerId || 'TRI-001']
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Applied ${type} (${workingDates.length}d)`, id, 'Info', req.ip);
  return res.status(201).json({ id, days: workingDates.length });
});

app.patch('/api/leaves/:id', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  const existing = await queryOne('SELECT * FROM leave_requests WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Leave request not found' });
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    const targetRow = await queryOne('SELECT * FROM employees WHERE id = ?', [existing.employee_id]);
    mgrAllowed = Boolean(mgrPolicy.canApproveLeaves && targetRow && managerCanSeeEmployee(req.user, mapEmployee(targetRow), mgrPolicy));
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only Workspace Owners (or permitted Managers) decide leave approvals' });
  }

  const nextAction = req.body.status; // 'Approved' | 'Rejected'
  const leaveCategory = req.body.leaveCategory === 'Paid Leave' ? 'Paid Leave' : 'Leave';

  if (nextAction === 'Approved' && !String(existing.status || '').startsWith('Approved')) {
    const holidaySet = await getHolidaySet();
    const workingDates = getWorkingDatesBetween(existing.from_date, existing.to_date, holidaySet);
    if (workingDates.length === 0) {
      return res.status(400).json({ error: 'Leave range only spans exempted weekends or public holidays' });
    }

    if (leaveCategory === 'Paid Leave') {
      if (workingDates.length > 1) {
        return res.status(400).json({
          error: 'Only 1 Paid Leave (PL) day is allowed per month. Approve 1 day as PL or approve multi-day requests as Normal Leave (L).',
        });
      }
      try {
        await assertPaidLeaveQuota(existing.employee_id, workingDates[0]);
      } catch (err) {
        return res.status(err.status || 400).json({ error: err.message });
      }
    }

    const storedStatus = leaveCategory === 'Paid Leave' ? 'Approved (PL)' : 'Approved (L)';
    await execSql('UPDATE leave_requests SET status = ?, approver_id = ? WHERE id = ?', [
      storedStatus,
      req.user.id,
      req.params.id,
    ]);

    const empRow = await queryOne('SELECT leave_balance_json FROM employees WHERE id = ?', [existing.employee_id]);
    if (empRow) {
      const bal = JSON.parse(empRow.leave_balance_json || '{}');
      const keyMap = {
        'Casual Leave': 'casual',
        'Sick Leave': 'sick',
        'Earned Leave': 'earned',
        'Comp-Off': 'compOff',
      };
      const balKey = keyMap[existing.type];
      if (balKey && typeof bal[balKey] === 'number') {
        bal[balKey] = Math.max(0, bal[balKey] - workingDates.length);
        await execSql('UPDATE employees SET leave_balance_json = ? WHERE id = ?', [
          JSON.stringify(bal),
          existing.employee_id,
        ]);
      }
    }

    for (const d of workingDates) {
      await upsertAttendanceEntry({
        employeeId: existing.employee_id,
        date: d,
        status: leaveCategory,
        note: `${leaveCategory === 'Paid Leave' ? 'Paid Leave (PL)' : 'Normal Leave (L)'} • ${existing.type}`,
        actorName: req.user.name,
        actorId: req.user.id,
        ip: req.ip,
      });
    }

    await addAudit(`${req.user.name} (${req.user.id})`, `${storedStatus} ${req.params.id}`, req.params.id, 'Info', req.ip);
    return res.json({ ok: true, status: storedStatus });
  }

  await execSql('UPDATE leave_requests SET status = ?, approver_id = ? WHERE id = ?', [
    nextAction,
    req.user.id,
    req.params.id,
  ]);
  await addAudit(`${req.user.name} (${req.user.id})`, `${nextAction} Leave ${req.params.id}`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true, status: nextAction });
});

// --- EARLY LOGOUT REQUESTS (Employee requests; Manager or Owner approves with salary deduction) ---
app.post('/api/early-logout-requests', authMiddleware, async (req, res) => {
  const b = req.body || {};
  const openLog = await queryOne(
    "SELECT * FROM attendance_logs WHERE employee_id = ? AND clock_out = '—' ORDER BY date DESC, id DESC LIMIT 1",
    [req.user.id]
  );
  const shiftDate = b.shiftDate || openLog?.date || getIstDate();
  const requestedTime = b.requestedTime || getIstTime();
  const reason = String(b.reason || '').trim();
  if (!reason) {
    return res.status(400).json({ error: 'Reason for early logout is required' });
  }

  const existingPending = await queryOne(
    "SELECT id FROM early_logout_requests WHERE employee_id = ? AND shift_date = ? AND status = 'Pending' LIMIT 1",
    [req.user.id, shiftDate]
  );
  if (existingPending) {
    return res.status(409).json({ error: `An Early Logout request (${existingPending.id}) is already pending for ${shiftDate}` });
  }

  const id = `ELR-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 89)}`;
  await execSql(
    `INSERT INTO early_logout_requests (id, employee_id, attendance_id, shift_date, requested_time, reason, status, deduction_pct, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'Pending', 4.55, ?)`,
    [id, req.user.id, openLog?.id || b.attendanceId || '', shiftDate, requestedTime, reason, getIstDateTime()]
  );
  await addAudit(
    `${req.user.name} (${req.user.id})`,
    `Requested Early Logout for ${shiftDate} at ${requestedTime} EST`,
    id,
    'Info',
    req.ip
  );
  return res.status(201).json({ id });
});

app.patch('/api/early-logout-requests/:id', authMiddleware, async (req, res) => {
  if (!['Owner', 'Manager'].includes(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only a Manager or Workspace Owner can approve or reject early logout requests' });
  }
  const existing = await queryOne('SELECT * FROM early_logout_requests WHERE id = ?', [req.params.id]);
  if (!existing) return res.status(404).json({ error: 'Early logout request not found' });
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    const targetRow = await queryOne('SELECT * FROM employees WHERE id = ?', [existing.employee_id]);
    if (!mgrPolicy.canApproveEarlyLogout || !targetRow || !managerCanSeeEmployee(req.user, mapEmployee(targetRow), mgrPolicy)) {
      return res.status(403).json({ error: 'Manager is restricted from approving early logout requests' });
    }
  }

  const nextStatus = req.body?.status === 'Rejected' ? 'Rejected' : 'Approved';
  const rawPct = req.body?.deductionPct !== undefined ? Number(req.body.deductionPct) : 4.55;
  const deductionPct = nextStatus === 'Approved' ? Math.max(0, Math.min(100, Number.isFinite(rawPct) ? rawPct : 4.55)) : 0;

  await execSql(
    'UPDATE early_logout_requests SET status = ?, deduction_pct = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?',
    [nextStatus, deductionPct, `${req.user.name} (${req.user.rbacRole})`, getIstDateTime(), req.params.id]
  );
  await addAudit(
    `${req.user.name} (${req.user.id})`,
    nextStatus === 'Approved'
      ? `Approved Early Logout ${req.params.id} (-${deductionPct}% salary deduction)`
      : `Rejected Early Logout ${req.params.id}`,
    existing.employee_id,
    'Sensitive',
    req.ip
  );
  return res.json({ ok: true, status: nextStatus, deductionPct });
});

// --- MONTHLY PAYROLL RUN (Owner / HR) ---
app.post('/api/payroll/run', authMiddleware, async (req, res) => {
  const isOwner = req.user.rbacRole === 'Owner';
  let mgrAllowed = false;
  if (req.user.rbacRole === 'Manager') {
    const mgrPolicy = await getManagerPolicy();
    mgrAllowed = Boolean(mgrPolicy.canEditSalariesAndPayroll);
  }
  if (!isOwner && !mgrAllowed) {
    return res.status(403).json({ error: 'Only an Owner (or permitted Manager) can run monthly payroll' });
  }
  await syncMissedCheckinsAsLeave(false);
  const month = req.body?.month || getIstMonthLabel();
  const payDate = req.body?.payDate || getIstDate();
  const lopBasis = req.body?.lopBasis === 'annual' ? 'annual' : 'monthly';
  const monthPrefix = /^\d{4}-\d{2}/.test(payDate) ? payDate.slice(0, 7) : getIstDate().slice(0, 7);
  const activeEmps = await queryAll("SELECT * FROM employees WHERE is_active = 1 AND rbac_role != 'Owner'");
  const holidaySet = await getHolidaySet();

  const LOP_PCT_PER_DAY = 4.55;
  let WORKING_DAYS_PER_MONTH = 22;
  if (/^\d{4}-\d{2}$/.test(monthPrefix)) {
    const [yr, mo] = monthPrefix.split('-').map(Number);
    const totalDays = new Date(Date.UTC(yr, mo, 0)).getUTCDate();
    let count = 0;
    for (let day = 1; day <= totalDays; day++) {
      const iso = `${monthPrefix}-${String(day).padStart(2, '0')}`;
      if (!isWeekendIso(iso) && !holidaySet.has(iso)) count += 1;
    }
    if (count > 0) WORKING_DAYS_PER_MONTH = count;
  }

  // Fetch all month LOP attendance & early logout rows upfront (2 queries instead of 2*N)
  const allAbsRows = await queryAll(
    "SELECT employee_id, date FROM attendance_logs WHERE status IN ('Absent', 'Leave', 'Normal Leave', 'Unpaid Leave') AND date LIKE ?",
    [`${monthPrefix}%`]
  );
  const absDatesByEmp = new Map();
  for (const r of allAbsRows) {
    if (isWeekendIso(r.date) || holidaySet.has(r.date)) continue;
    if (!absDatesByEmp.has(r.employee_id)) absDatesByEmp.set(r.employee_id, new Set());
    absDatesByEmp.get(r.employee_id).add(r.date);
  }

  const allEarlyRows = await queryAll(
    "SELECT employee_id, shift_date, deduction_pct FROM early_logout_requests WHERE status = 'Approved' AND shift_date LIKE ?",
    [`${monthPrefix}%`]
  );
  const earlyByEmp = new Map();
  for (const er of allEarlyRows) {
    if (!earlyByEmp.has(er.employee_id)) earlyByEmp.set(er.employee_id, []);
    earlyByEmp.get(er.employee_id).push(er);
  }

  const cleanMonth = month.replace(/[^a-zA-Z0-9]/g, '').slice(0, 8);
  const batchStatements = [];

  for (const row of activeEmps) {
    const emp = mapEmployee(row);
    const absWorkingDates = absDatesByEmp.get(emp.id) || new Set();
    const earlyRows = earlyByEmp.get(emp.id) || [];
    let earlyLopPct = 0;
    let earlyCountedDays = 0;
    for (const er of earlyRows) {
      if (
        !absWorkingDates.has(er.shift_date) &&
        !isWeekendIso(er.shift_date) &&
        !holidaySet.has(er.shift_date) &&
        Number(er.deduction_pct || 0) > 0
      ) {
        earlyLopPct += Number(er.deduction_pct || 0);
        earlyCountedDays += 1;
      }
    }
    const lopDays = absWorkingDates.size + earlyCountedDays;
    const paidDays = Math.max(0, WORKING_DAYS_PER_MONTH - lopDays);
    const lopPct = Math.min(100, Number((absWorkingDates.size * LOP_PCT_PER_DAY + earlyLopPct).toFixed(2)));

    const annualGross = emp.ctcAnnual || 1200000;
    const monthlyGross = annualGross / 12;
    const lopBase = lopBasis === 'annual' ? annualGross : monthlyGross;
    const lossOfPay = Math.round(lopBase * (lopPct / 100));

    const earnings = {
      basic: Math.round(monthlyGross * 0.5),
      hra: Math.round(monthlyGross * 0.25),
      specialAllowance: Math.round(monthlyGross * 0.2),
      conveyanceAndLta: Math.round(monthlyGross * 0.05),
    };

    const deductions = {
      professionalTax: 200,
      ...(lossOfPay > 0 ? { lossOfPay } : {}),
    };

    const payId = `PAY-${cleanMonth}-${emp.id}`;
    const ref = `HDFC-NEFT-${Date.now().toString().slice(-6)}${emp.id.slice(-2)}`;

    batchStatements.push({
      sql: `INSERT OR REPLACE INTO payslips (id, employee_id, month, pay_date, paid_days, lop_days, bank_ref, earnings_json, deductions_json)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      args: [payId, emp.id, month, payDate, paidDays, lopDays, ref, JSON.stringify(earnings), JSON.stringify(deductions)],
    });
  }

  if (batchStatements.length > 0) {
    if (typeof db.batch === 'function') {
      await db.batch(batchStatements, 'write');
    } else {
      for (const stmt of batchStatements) {
        await execSql(stmt.sql, stmt.args);
      }
    }
  }
  const generatedCount = batchStatements.length;

  await addAudit(`${req.user.name} (${req.user.id})`, `Ran Payroll for ${month} (${generatedCount} employees • ${lopBasis} 4.55%/d LOP)`, 'Payroll', 'Sensitive', req.ip);
  return res.json({ ok: true, count: generatedCount, month, lopBasis });
});

// --- DOCUMENT VAULT ---
app.post('/api/documents', authMiddleware, async (req, res) => {
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) {
    return res.status(400).json({ error: 'Document title is required' });
  }
  const fileData = b.fileData ? String(b.fileData) : '';
  if (fileData.length > 4 * 1024 * 1024) {
    return res.status(413).json({ error: 'Uploaded file exceeds 2.5 MB limit for serverless vault storage' });
  }
  const id = `DOC-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 89)}`;
  const ownerId = PRIVILEGED_ROLES.has(req.user.rbacRole) ? (b.ownerId || req.user.id) : req.user.id;
  const status = ADMIN_HR_ROLES.has(req.user.rbacRole) ? 'Verified' : 'Pending Review';
  const fileName = b.fileName ? String(b.fileName).slice(0, 180) : '';
  const extMatch = fileName.includes('.') ? fileName.split('.').pop().toUpperCase().slice(0, 8) : '';
  const format = extMatch || b.format || 'RECORD';
  const size = b.size || (fileData ? `${Math.max(1, Math.round((fileData.length * 0.75) / 1024))} KB` : 'Metadata');

  await execSql(
    `INSERT INTO documents (id, title, category, owner_id, uploaded_by, uploaded_at, size, format, status, access_level, expiry_date, summary, file_name, mime_type, file_data)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(b.title).trim(),
      b.category || 'Identity & KYC',
      ownerId,
      req.user.name,
      getIstDate(),
      size,
      format,
      status,
      b.accessLevel || 'Confidential',
      b.expiryDate || '—',
      b.summary || '',
      fileName,
      b.mimeType || '',
      fileData || null,
    ]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Uploaded Document ${id}`, ownerId, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.get('/api/documents/:id/file', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM documents WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Document not found' });
  if (
    !ADMIN_HR_ROLES.has(req.user.rbacRole) &&
    row.owner_id !== req.user.id &&
    row.owner_id !== 'All Employees'
  ) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await addAudit(`${req.user.name} (${req.user.id})`, `Accessed Document File ${row.id}`, row.owner_id, 'Sensitive', req.ip);
  return res.json({
    id: row.id,
    title: row.title,
    fileName: row.file_name || '',
    mimeType: row.mime_type || '',
    fileData: row.file_data || '',
    summary: row.summary || '',
  });
});

app.patch('/api/documents/:id/verify', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can verify documents' });
  }
  await execSql("UPDATE documents SET status = 'Verified' WHERE id = ?", [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Verified Document ${req.params.id}`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true });
});

app.delete('/api/documents/:id', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM documents WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Document not found' });
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole) && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await execSql('DELETE FROM documents WHERE id = ?', [req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Deleted Document ${req.params.id}`, row.owner_id, 'Sensitive', req.ip);
  return res.json({ ok: true });
});

// --- TICKETS ---
app.post('/api/tickets', authMiddleware, async (req, res) => {
  const b = req.body || {};
  const id = `TKT-${Math.floor(910 + Math.random() * 89)}`;
  const assigneeId = b.category === 'Payroll & Tax' ? 'TRI-007' : b.category === 'IT & Assets' ? 'TRI-006' : 'TRI-003';
  const nowStr = getIstDateTime();
  const slaDue = `${addDaysIst(2)} 18:00`;
  const comments = [{ author: req.user.name, time: nowStr, text: b.description || 'Opened ticket.' }];
  await execSql(
    'INSERT INTO tickets (id, title, category, priority, status, requester_id, assignee_id, created_at, sla_due, description, comments_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.title, b.category, b.priority || 'Medium', 'Open', req.user.id, assigneeId, nowStr, slaDue, b.description || '', JSON.stringify(comments)]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Created HR Ticket ${id}`, b.category, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.patch('/api/tickets/:id/status', authMiddleware, async (req, res) => {
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner or HR can change ticket status' });
  }
  await execSql('UPDATE tickets SET status = ? WHERE id = ?', [req.body.status, req.params.id]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Updated Ticket ${req.params.id} to ${req.body.status}`, req.params.id, 'Info', req.ip);
  return res.json({ ok: true });
});

app.post('/api/tickets/:id/comments', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM tickets WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Ticket not found' });
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole) && row.requester_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const comments = JSON.parse(row.comments_json || '[]');
  const timeStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
  comments.push({ author: req.user.name, time: timeStr, text: req.body.text });
  await execSql('UPDATE tickets SET comments_json = ? WHERE id = ?', [JSON.stringify(comments), req.params.id]);
  return res.json({ comments });
});

// --- OKRS, REVIEWS, TIMESHEETS, ONBOARDING, ASSETS ---
app.post('/api/objectives', authMiddleware, async (req, res) => {
  const b = req.body || {};
  const id = `OKR-${Math.floor(110 + Math.random() * 899)}`;
  const ownerId = PRIVILEGED_ROLES.has(req.user.rbacRole) ? (b.ownerId || req.user.id) : req.user.id;
  const ownerRow = await queryOne('SELECT department FROM employees WHERE id = ?', [ownerId]);
  const target1 = Math.max(1, Number(b.target1) || 100);
  const current1 = Math.max(0, Number(b.current1) || 0);
  const krs = [
    {
      id: `KR-${Date.now().toString().slice(-3)}`,
      label: b.kr1 || 'Primary deliverable target',
      current: current1,
      target: target1,
      unit: b.unit1 || '%',
    },
  ];
  if (b.kr2 && String(b.kr2).trim()) {
    krs.push({
      id: `KR-${(Date.now() + 1).toString().slice(-3)}`,
      label: String(b.kr2).trim(),
      current: 0,
      target: Math.max(1, Number(b.target2) || 100),
      unit: b.unit2 || '%',
    });
  }
  const initProgress = Math.round(
    krs.reduce((acc, kr) => acc + Math.min(1, Number(kr.current) / Math.max(1, Number(kr.target))) * 100, 0) / krs.length
  );
  const confidence = initProgress >= 85 ? 'Ahead' : initProgress >= 40 ? 'On Track' : 'On Track';
  await execSql(
    'INSERT INTO objectives (id, title, owner_id, department, cycle, progress, confidence, key_results_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.title, ownerId, b.department || ownerRow?.department || req.user.department, b.cycle || 'Q4 2026', initProgress, confidence, JSON.stringify(krs)]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Assigned Goal ${id} to ${ownerId}`, ownerId, 'Info', req.ip);
  return res.status(201).json({ id, ownerId });
});

app.delete('/api/objectives/:id', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM objectives WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Objective not found' });
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole) && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await execSql('DELETE FROM objectives WHERE id = ?', [req.params.id]);
  return res.json({ ok: true });
});

app.patch('/api/objectives/:id/kr/:krId', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM objectives WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Objective not found' });
  const krs = JSON.parse(row.key_results_json || '[]').map((kr) =>
    kr.id === req.params.krId ? { ...kr, current: Number(req.body.current) } : kr
  );
  const avgPct = Math.round(
    krs.reduce((acc, kr) => acc + Math.min(1, Number(kr.current) / Math.max(1, Number(kr.target))) * 100, 0) / krs.length
  );
  const confidence = avgPct >= 85 ? 'Ahead' : avgPct >= 50 ? 'On Track' : 'At Risk';
  await execSql('UPDATE objectives SET progress = ?, confidence = ?, key_results_json = ? WHERE id = ?', [
    avgPct,
    confidence,
    JSON.stringify(krs),
    req.params.id,
  ]);
  return res.json({ progress: avgPct, confidence, keyResults: krs });
});

app.post('/api/reviews', authMiddleware, async (req, res) => {
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner, HR, or Manager can create performance reviews' });
  }
  const b = req.body || {};
  if (!b.employeeId) return res.status(400).json({ error: 'employeeId is required' });
  const id = `REV-${Math.floor(200 + Math.random() * 799)}`;
  const comp = b.competencies || {
    Execution: Number(b.execution || 4.2),
    Architecture: Number(b.architecture || 4.0),
    Ownership: Number(b.ownership || 4.5),
    Collaboration: Number(b.collaboration || 4.3),
  };
  const vals = Object.values(comp).map(Number);
  const overall = Number((vals.reduce((a, c) => a + c, 0) / Math.max(vals.length, 1)).toFixed(1));
  const status = b.finalize ? 'Finalized & Signed Off' : 'Manager Review Submitted';
  await execSql(
    'INSERT INTO reviews (id, employee_id, reviewer_id, cycle, status, overall_rating, competencies_json, self_summary, manager_notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      id,
      b.employeeId,
      req.user.id,
      b.cycle || 'H2 2026',
      status,
      overall,
      JSON.stringify(comp),
      b.selfSummary || 'Completed assigned sprint and milestone deliverables.',
      b.managerNotes || 'Consistent delivery and collaboration.',
    ]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Submitted Appraisal ${id} for ${b.employeeId}`, b.employeeId, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.patch('/api/reviews/:id/finalize', authMiddleware, async (req, res) => {
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await execSql("UPDATE reviews SET status = 'Finalized & Signed Off' WHERE id = ?", [req.params.id]);
  return res.json({ ok: true });
});

app.post('/api/timesheets', authMiddleware, async (req, res) => {
  const b = req.body || {};
  const id = `TS-${Math.floor(310 + Math.random() * 689)}`;
  await execSql(
    'INSERT INTO timesheets (id, employee_id, date, project, task, hours, billable, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, req.user.id, b.date || getIstDate(), b.project, b.task, Number(b.hours) || 1, b.billable ? 1 : 0, 'Submitted']
  );
  return res.status(201).json({ id });
});

app.patch('/api/timesheets/:id/approve', authMiddleware, async (req, res) => {
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await execSql("UPDATE timesheets SET status = 'Approved' WHERE id = ?", [req.params.id]);
  return res.json({ ok: true });
});

// --- WHOLE-PC SCREEN TIME & ACTIVITY TELEMETRY ---
function resolveAgentOrigin(req) {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.get('host') || 'localhost:4000';
  const defaultOrigin = `${proto}://${host}`;
  const rawOrigin = String(req.query.server || defaultOrigin).trim();
  return /^https?:\/\/[^/\s]+$/i.test(rawOrigin) ? rawOrigin : defaultOrigin;
}

function sanitizePrefillEmail(raw) {
  const s = String(raw || '').trim();
  return /^[^\s"'`<>\\;]+@[^\s"'`<>\\;]+$/.test(s) ? s : '';
}

app.get('/api/agent/install.ps1', (req, res) => {
  const safeOrigin = resolveAgentOrigin(req);
  const prefill = sanitizePrefillEmail(req.query.email);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(buildWindowsInstallerPs1(safeOrigin, prefill));
});

app.get(['/api/agent/tracker.ps1', '/api/agent/windows-tracker'], (req, res) => {
  const safeOrigin = resolveAgentOrigin(req);
  const prefill = sanitizePrefillEmail(req.query.email);
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="Trilumina-PC-Tracker.ps1"');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(buildWindowsTrackerPs1(safeOrigin, prefill));
});

app.post('/api/wfh/heartbeat', authMiddleware, async (req, res) => {
  const b = req.body || {};
  if (b.employeeId && String(b.employeeId) !== req.user.id) {
    return res.status(409).json({
      tracked: false,
      error: 'Session account mismatch; ignoring cross-account heartbeat',
    });
  }
  const trackerSource = b.trackerSource === 'PC Agent' ? 'PC Agent' : 'Web Tab';
  const empWorkMode = req.user.workMode || 'On-Site';

  const today = getActiveShiftDateIst();
  const now = new Date();
  const nowMs = Date.now();
  const timeIst = getIstSecTime(now);
  const rowId = `WFH-${today}-${req.user.id}`;
  const activeApp = String(b.activeApp || (trackerSource === 'PC Agent' ? 'Desktop' : 'Chrome Tab')).slice(0, 60);
  const windowTitle = String(b.windowTitle || '').slice(0, 140);
  const screenInfo = String(b.screenInfo || '').slice(0, 100);
  const deviceHost = String(b.deviceHost || '').slice(0, 80);

  if (getIstDate() < SCREEN_TRACKING_START) {
    if (trackerSource === 'PC Agent') {
      const curStandby = await queryOne('SELECT * FROM wfh_activity WHERE id = ?', [rowId]);
      if (curStandby) {
        await execSql(
          'UPDATE wfh_activity SET work_mode = ?, last_active_at = ?, status = ?, active_app = ?, window_title = ?, screen_info = ?, device_host = ?, tracker_source = ?, updated_at_ms = ? WHERE id = ?',
          [empWorkMode, timeIst, 'Standby (Starts Dec 15)', activeApp, windowTitle, screenInfo, deviceHost, 'PC Agent', nowMs, rowId]
        );
      } else {
        await execSql(
          'INSERT INTO wfh_activity (id, employee_id, date, work_mode, active_seconds, idle_seconds, mouse_events, key_events, last_active_at, status, active_app, window_title, screen_info, device_host, tracker_source, updated_at_ms) VALUES (?, ?, ?, ?, 0, 0, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?)',
          [rowId, req.user.id, today, empWorkMode, timeIst, 'Standby (Starts Dec 15)', activeApp, windowTitle, screenInfo, deviceHost, 'PC Agent', nowMs]
        );
      }
    }
    return res.json({ tracked: false, reason: `Tracking starts ${SCREEN_TRACKING_START}` });
  }

  const activeDelta = Math.min(120, Math.max(0, Math.round(Number(b.activeSecondsDelta) || 0)));
  const idleDelta = Math.min(120, Math.max(0, Math.round(Number(b.idleSecondsDelta) || 0)));
  const mouseDelta = Math.min(1000, Math.max(0, Math.round(Number(b.mouseEventsDelta) || 0)));
  const keyDelta = Math.min(1000, Math.max(0, Math.round(Number(b.keyEventsDelta) || 0)));
  const status = b.status === 'Idle' ? 'Idle' : 'Active';

  const cur = await queryOne('SELECT * FROM wfh_activity WHERE id = ?', [rowId]);
  let activityObj;

  if (cur) {
    // Prevent double-counting or overwriting Whole-PC telemetry when PC Agent reported within last 45s
    const pcAgentFresh = cur.tracker_source === 'PC Agent' && nowMs - Number(cur.updated_at_ms || 0) < 45000;
    if (trackerSource === 'Web Tab' && pcAgentFresh) {
      return res.json({
        tracked: true,
        deduplicated: 'pc_agent_active',
        activity: {
          id: cur.id,
          employeeId: cur.employee_id,
          date: cur.date,
          workMode: cur.work_mode,
          activeSeconds: Number(cur.active_seconds || 0),
          idleSeconds: Number(cur.idle_seconds || 0),
          mouseEvents: Number(cur.mouse_events || 0),
          keyEvents: Number(cur.key_events || 0),
          lastActiveAt: cur.last_active_at,
          status: cur.status,
          activeApp: cur.active_app || '',
          windowTitle: cur.window_title || '',
          screenInfo: cur.screen_info || '',
          deviceHost: cur.device_host || '',
          trackerSource: cur.tracker_source || 'PC Agent',
          updatedAtMs: Number(cur.updated_at_ms || 0),
        },
      });
    }
    const nextActive = Number(cur.active_seconds || 0) + activeDelta;
    const nextIdle = Number(cur.idle_seconds || 0) + idleDelta;
    const nextMouse = Number(cur.mouse_events || 0) + mouseDelta;
    const nextKey = Number(cur.key_events || 0) + keyDelta;
    const nextLast = activeDelta > 0 || mouseDelta > 0 || keyDelta > 0 ? timeIst : cur.last_active_at || timeIst;
    const nextApp = activeApp || cur.active_app || '';
    const nextTitle = windowTitle || cur.window_title || '';
    const nextScreen = screenInfo || cur.screen_info || '';
    const nextHost = deviceHost || cur.device_host || '';

    await execSql(
      'UPDATE wfh_activity SET work_mode = ?, active_seconds = ?, idle_seconds = ?, mouse_events = ?, key_events = ?, last_active_at = ?, status = ?, active_app = ?, window_title = ?, screen_info = ?, device_host = ?, tracker_source = ?, updated_at_ms = ? WHERE id = ?',
      [empWorkMode, nextActive, nextIdle, nextMouse, nextKey, nextLast, status, nextApp, nextTitle, nextScreen, nextHost, trackerSource, nowMs, rowId]
    );
    activityObj = {
      id: rowId,
      employeeId: req.user.id,
      date: today,
      workMode: empWorkMode,
      activeSeconds: nextActive,
      idleSeconds: nextIdle,
      mouseEvents: nextMouse,
      keyEvents: nextKey,
      lastActiveAt: nextLast,
      status,
      activeApp: nextApp,
      windowTitle: nextTitle,
      screenInfo: nextScreen,
      deviceHost: nextHost,
      trackerSource,
      updatedAtMs: nowMs,
    };
  } else {
    await execSql(
      'INSERT INTO wfh_activity (id, employee_id, date, work_mode, active_seconds, idle_seconds, mouse_events, key_events, last_active_at, status, active_app, window_title, screen_info, device_host, tracker_source, updated_at_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [rowId, req.user.id, today, empWorkMode, activeDelta, idleDelta, mouseDelta, keyDelta, timeIst, status, activeApp, windowTitle, screenInfo, deviceHost, trackerSource, nowMs]
    );
    activityObj = {
      id: rowId,
      employeeId: req.user.id,
      date: today,
      workMode: empWorkMode,
      activeSeconds: activeDelta,
      idleSeconds: idleDelta,
      mouseEvents: mouseDelta,
      keyEvents: keyDelta,
      lastActiveAt: timeIst,
      status,
      activeApp,
      windowTitle,
      screenInfo,
      deviceHost,
      trackerSource,
      updatedAtMs: nowMs,
    };
  }

  return res.json({ tracked: true, activity: activityObj });
});

app.patch('/api/onboarding/:trackId/steps/:stepId', authMiddleware, async (req, res) => {
  const row = await queryOne('SELECT * FROM onboarding WHERE id = ?', [req.params.trackId]);
  if (!row) return res.status(404).json({ error: 'Track not found' });
  if (!ADMIN_HR_ROLES.has(req.user.rbacRole) && row.employee_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const steps = JSON.parse(row.steps_json || '[]').map((s) =>
    s.id === req.params.stepId ? { ...s, done: !s.done } : s
  );
  await execSql('UPDATE onboarding SET steps_json = ? WHERE id = ?', [JSON.stringify(steps), req.params.trackId]);
  return res.json({ steps });
});

app.post('/api/assets', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'itadmin'))) return;
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner, HR, or IT Manager can assign assets' });
  }
  const b = req.body || {};
  const id = `AST-${Math.floor(510 + Math.random() * 489)}`;
  const todayDate = getIstDate();
  const warrantyEnd = `${Number(todayDate.slice(0, 4)) + 3}${todayDate.slice(4)}`;
  await execSql(
    'INSERT INTO assets (id, name, category, serial, assigned_to, assigned_date, condition, warranty_end) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, b.name, b.category || 'Laptop', b.serial || `TECH-${Date.now().toString().slice(-5)}`, b.assignedTo, todayDate, b.condition || 'New', warrantyEnd]
  );
  return res.status(201).json({ id });
});

// --- PERSONAL TO-DO LIST (Everyone except Owner) ---
app.post('/api/todos', authMiddleware, async (req, res) => {
  if (req.user.rbacRole === 'Owner') {
    return res.status(403).json({ error: 'Personal To-Do list is reserved for employees, managers, and HR' });
  }
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) {
    return res.status(400).json({ error: 'Task title is required' });
  }
  const id = `TD-${Date.now().toString().slice(-5)}-${Math.floor(10 + Math.random() * 89)}`;
  const createdAt = getIstDate();
  await execSql(
    'INSERT INTO todos (id, employee_id, title, priority, due_date, done, created_at) VALUES (?, ?, ?, ?, ?, 0, ?)',
    [id, req.user.id, String(b.title).trim(), b.priority || 'Medium', b.dueDate || createdAt, createdAt]
  );
  return res.status(201).json({ id });
});

app.patch('/api/todos/:id', authMiddleware, async (req, res) => {
  if (req.user.rbacRole === 'Owner') {
    return res.status(403).json({ error: 'Forbidden for Owner' });
  }
  const row = await queryOne('SELECT * FROM todos WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Todo not found' });
  if (row.employee_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  const b = req.body || {};
  const nextDone = b.done !== undefined ? (b.done ? 1 : 0) : row.done;
  const nextTitle = b.title !== undefined ? String(b.title).trim() : row.title;
  const nextPriority = b.priority || row.priority;
  const nextDue = b.dueDate !== undefined ? b.dueDate : row.due_date;
  await execSql('UPDATE todos SET title = ?, priority = ?, due_date = ?, done = ? WHERE id = ?', [
    nextTitle,
    nextPriority,
    nextDue,
    nextDone,
    req.params.id,
  ]);
  return res.json({ ok: true, done: Boolean(nextDone) });
});

app.delete('/api/todos/:id', authMiddleware, async (req, res) => {
  if (req.user.rbacRole === 'Owner') {
    return res.status(403).json({ error: 'Forbidden for Owner' });
  }
  const row = await queryOne('SELECT * FROM todos WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Todo not found' });
  if (row.employee_id !== req.user.id) return res.status(403).json({ error: 'Forbidden' });
  await execSql('DELETE FROM todos WHERE id = ?', [req.params.id]);
  return res.json({ ok: true });
});

// --- LEADS DB (CRM) ---
async function assertManagerSpace(req, res, spaceKey) {
  if (req.user.rbacRole !== 'Manager') return true;
  const mgrPolicy = await getManagerPolicy();
  if (!mgrPolicy.allowedSpaces?.[spaceKey]) {
    res.status(403).json({ error: `Manager access to ${spaceKey} is restricted by Owner` });
    return false;
  }
  return true;
}

app.post('/api/leads', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'leads'))) return;
  const b = req.body || {};
  if (!b.name || !b.company) {
    return res.status(400).json({ error: 'Lead name and company are required' });
  }
  const id = `LD-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 89)}`;
  const createdAt = getIstDate();
  await execSql(
    'INSERT INTO leads (id, name, company, email, phone, source, stage, value_inr, owner_id, follow_up, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      id,
      String(b.name).trim(),
      String(b.company).trim(),
      b.email || '',
      b.phone || '',
      b.source || 'Inbound Web',
      b.stage || 'New',
      Number(b.valueInr || 0),
      b.ownerId || req.user.id,
      b.followUp || createdAt,
      b.notes || '',
      createdAt,
    ]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Added Lead ${b.name} (${b.company})`, id, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.put('/api/leads/:id', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'leads'))) return;
  const row = await queryOne('SELECT * FROM leads WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Lead not found' });
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole) && row.owner_id !== req.user.id) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const b = req.body || {};
  await execSql(
    'UPDATE leads SET name = ?, company = ?, email = ?, phone = ?, source = ?, stage = ?, value_inr = ?, owner_id = ?, follow_up = ?, notes = ? WHERE id = ?',
    [
      b.name ?? row.name,
      b.company ?? row.company,
      b.email ?? row.email,
      b.phone ?? row.phone,
      b.source ?? row.source,
      b.stage ?? row.stage,
      b.valueInr !== undefined ? Number(b.valueInr) : row.value_inr,
      b.ownerId !== undefined ? b.ownerId : row.owner_id,
      b.followUp ?? row.follow_up,
      b.notes ?? row.notes,
      req.params.id,
    ]
  );
  return res.json({ ok: true });
});

app.delete('/api/leads/:id', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'leads'))) return;
  if (!PRIVILEGED_ROLES.has(req.user.rbacRole)) {
    return res.status(403).json({ error: 'Only Owner, HR, or Manager can delete leads' });
  }
  await execSql("UPDATE task_sheet SET lead_id = '' WHERE lead_id = ?", [req.params.id]);
  await execSql('DELETE FROM leads WHERE id = ?', [req.params.id]);
  return res.json({ ok: true });
});

// --- TASK SHEET (Standalone + Linked to Leads DB) ---
app.post('/api/task-sheet', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'tasksheet'))) return;
  const b = req.body || {};
  if (!b.title || !String(b.title).trim()) {
    return res.status(400).json({ error: 'Task title is required' });
  }
  const id = `TSK-${Date.now().toString().slice(-4)}-${Math.floor(10 + Math.random() * 89)}`;
  const createdAt = getIstDate();
  const assigneeId = PRIVILEGED_ROLES.has(req.user.rbacRole) ? (b.assigneeId || req.user.id) : req.user.id;
  await execSql(
    `INSERT INTO task_sheet (id, title, lead_id, assignee_id, category, priority, status, due_date, hours_spent, notes, created_by, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      String(b.title).trim(),
      b.leadId || '',
      assigneeId,
      b.category || (b.leadId ? 'CRM Follow-Up' : 'Operations'),
      b.priority || 'Medium',
      b.status || 'Pending',
      b.dueDate || createdAt,
      Number(b.hoursSpent || 0),
      b.notes || '',
      req.user.id,
      createdAt,
    ]
  );
  await addAudit(`${req.user.name} (${req.user.id})`, `Added Task Sheet Row: ${String(b.title).trim()}`, id, 'Info', req.ip);
  return res.status(201).json({ id });
});

app.put('/api/task-sheet/:id', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'tasksheet'))) return;
  const row = await queryOne('SELECT * FROM task_sheet WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Task row not found' });
  if (
    !PRIVILEGED_ROLES.has(req.user.rbacRole) &&
    row.assignee_id !== req.user.id &&
    row.created_by !== req.user.id
  ) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const b = req.body || {};
  await execSql(
    `UPDATE task_sheet
     SET title = ?, lead_id = ?, assignee_id = ?, category = ?, priority = ?, status = ?, due_date = ?, hours_spent = ?, notes = ?
     WHERE id = ?`,
    [
      b.title !== undefined ? String(b.title).trim() : row.title,
      b.leadId !== undefined ? b.leadId : row.lead_id,
      b.assigneeId !== undefined ? b.assigneeId : row.assignee_id,
      b.category ?? row.category,
      b.priority ?? row.priority,
      b.status ?? row.status,
      b.dueDate ?? row.due_date,
      b.hoursSpent !== undefined ? Number(b.hoursSpent || 0) : row.hours_spent,
      b.notes !== undefined ? b.notes : row.notes,
      req.params.id,
    ]
  );
  return res.json({ ok: true });
});

app.delete('/api/task-sheet/:id', authMiddleware, async (req, res) => {
  if (!(await assertManagerSpace(req, res, 'tasksheet'))) return;
  const row = await queryOne('SELECT * FROM task_sheet WHERE id = ?', [req.params.id]);
  if (!row) return res.status(404).json({ error: 'Task row not found' });
  if (
    !PRIVILEGED_ROLES.has(req.user.rbacRole) &&
    row.assignee_id !== req.user.id &&
    row.created_by !== req.user.id
  ) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  await execSql('DELETE FROM task_sheet WHERE id = ?', [req.params.id]);
  return res.json({ ok: true });
});

// --- RBAC, SECURITY & AUDIT ---
app.patch('/api/rbac/:roleName', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner can edit RBAC permissions' });
  }
  await execSql('UPDATE rbac_roles SET permissions_json = ? WHERE role_name = ?', [
    JSON.stringify(req.body.permissions),
    req.params.roleName,
  ]);
  await addAudit(`${req.user.name} (${req.user.id})`, `Modified RBAC Matrix for ${req.params.roleName}`, 'RBAC', 'Security', req.ip);
  return res.json({ ok: true });
});

app.patch('/api/security-settings', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner can modify security settings' });
  }
  const secRow = await queryOne('SELECT settings_json FROM security_settings WHERE id = 1');
  const existing = JSON.parse(secRow?.settings_json || '{}');
  const merged = {
    ...existing,
    ...(req.body || {}),
    managerPolicy: normalizeManagerPolicy(req.body?.managerPolicy ?? existing.managerPolicy),
  };
  await execSql('UPDATE security_settings SET settings_json = ? WHERE id = 1', [JSON.stringify(merged)]);
  await addAudit(
    `${req.user.name} (${req.user.id})`,
    req.body?.managerPolicy ? 'Updated Manager Visibility & Restrictions Policy' : 'Updated Security & Privacy Controls',
    'Governance',
    'Security',
    req.ip
  );
  return res.json({ ok: true, securitySettings: merged });
});

app.post('/api/audit', authMiddleware, async (req, res) => {
  const { action, target, severity } = req.body || {};
  await addAudit(`${req.user.name} (${req.user.id})`, action || 'Viewed Sensitive Info', target || '', severity || 'Sensitive', req.ip);
  return res.status(201).json({ ok: true });
});

app.post('/api/admin/reset', authMiddleware, async (req, res) => {
  if (req.user.rbacRole !== 'Owner') {
    return res.status(403).json({ error: 'Only Owner can reset database' });
  }
  if (process.env.ALLOW_DB_RESET !== 'true') {
    return res.status(403).json({ error: 'Database reset is disabled in production (set ALLOW_DB_RESET=true to enable)' });
  }
  await seedDatabase(true);
  return res.json({ ok: true });
});

export default app;
