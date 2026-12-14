import 'dotenv/config';
import { createClient } from '@libsql/client';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TURSO_CLOUD_URL = 'libsql://trilumina-kuramademonfox.aws-ap-south-1.turso.io';
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;
const fallbackFile = process.env.VERCEL
  ? 'file:/tmp/trilumina_hrms.db'
  : `file:${path.join(__dirname, 'trilumina_hrms.db')}`;
const url = process.env.TURSO_DATABASE_URL || (authToken ? TURSO_CLOUD_URL : fallbackFile);

export const db = createClient({
  url,
  ...(authToken ? { authToken } : {}),
});

export const DB_TARGET = url.startsWith('libsql://') ? `Turso Cloud (${url})` : `Local libSQL (${url})`;

export async function queryAll(sql, args = []) {
  const res = await db.execute({ sql, args });
  return res.rows;
}

export async function queryOne(sql, args = []) {
  const res = await db.execute({ sql, args });
  return res.rows[0] || null;
}

export async function execSql(sql, args = []) {
  return db.execute({ sql, args });
}

export async function initSchema() {
  // Fast path: if latest tables already exist and are populated, skip 20+ cold-start DDL round-trips
  try {
    await db.execute('SELECT 1 FROM wfh_activity LIMIT 1');
    await db.execute('SELECT 1 FROM todos LIMIT 1');
    await db.execute('SELECT 1 FROM leads LIMIT 1');
    await db.execute('SELECT 1 FROM task_sheet LIMIT 1');
    await db.execute('SELECT 1 FROM app_config LIMIT 1');
    await db.execute('SELECT 1 FROM early_logout_requests LIMIT 1');
    await db.execute('SELECT is_active, token_version FROM employees LIMIT 1');
    await db.execute('SELECT break_started_at, break_minutes FROM attendance_logs LIMIT 1');
    await db.execute('SELECT file_name, mime_type, file_data FROM documents LIMIT 1');
    await db.execute('SELECT active_app, window_title, screen_info, device_host, tracker_source, updated_at_ms FROM wfh_activity LIMIT 1');
    return;
  } catch {
    // Table or migrated column missing — run full schema & safe migrations below
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf-8');
  const statements = schemaSql
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (typeof db.batch === 'function') {
    await db.batch(statements, 'write');
  } else {
    for (const stmt of statements) {
      await db.execute(stmt);
    }
  }

  const ensureColumns = async (table, migrations) => {
    const info = await db.execute(`PRAGMA table_info(${table})`);
    const cols = info.rows.map((c) => c.name);
    for (const [col, alterSql] of migrations) {
      if (!cols.includes(col)) {
        await db.execute(alterSql);
      }
    }
  };

  await ensureColumns('employees', [
    ['profile_image', 'ALTER TABLE employees ADD COLUMN profile_image TEXT'],
    ['pan_image', 'ALTER TABLE employees ADD COLUMN pan_image TEXT'],
    ['aadhaar_image', 'ALTER TABLE employees ADD COLUMN aadhaar_image TEXT'],
    ['is_active', 'ALTER TABLE employees ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1'],
    ['token_version', 'ALTER TABLE employees ADD COLUMN token_version INTEGER NOT NULL DEFAULT 1'],
  ]);

  await ensureColumns('attendance_logs', [
    ['break_started_at', "ALTER TABLE attendance_logs ADD COLUMN break_started_at TEXT DEFAULT ''"],
    ['break_minutes', 'ALTER TABLE attendance_logs ADD COLUMN break_minutes INTEGER NOT NULL DEFAULT 0'],
  ]);

  await ensureColumns('documents', [
    ['file_name', 'ALTER TABLE documents ADD COLUMN file_name TEXT'],
    ['mime_type', 'ALTER TABLE documents ADD COLUMN mime_type TEXT'],
    ['file_data', 'ALTER TABLE documents ADD COLUMN file_data TEXT'],
  ]);

  await ensureColumns('wfh_activity', [
    ['active_app', "ALTER TABLE wfh_activity ADD COLUMN active_app TEXT DEFAULT ''"],
    ['window_title', "ALTER TABLE wfh_activity ADD COLUMN window_title TEXT DEFAULT ''"],
    ['screen_info', "ALTER TABLE wfh_activity ADD COLUMN screen_info TEXT DEFAULT ''"],
    ['device_host', "ALTER TABLE wfh_activity ADD COLUMN device_host TEXT DEFAULT ''"],
    ['tracker_source', "ALTER TABLE wfh_activity ADD COLUMN tracker_source TEXT DEFAULT 'Web Tab'"],
    ['updated_at_ms', 'ALTER TABLE wfh_activity ADD COLUMN updated_at_ms INTEGER NOT NULL DEFAULT 0'],
  ]);
}
