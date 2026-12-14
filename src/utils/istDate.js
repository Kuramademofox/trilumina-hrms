// Real-time US Eastern Standard Time (EST, UTC-05:00 — matches 7:30 PM – 4:30 AM IST) calendar utilities
const EST_OFFSET_MS = 5 * 60 * 60 * 1000;

function toEstDateObj(dt = new Date()) {
  return new Date(dt.getTime() - EST_OFFSET_MS);
}

export function getTodayIst() {
  return toEstDateObj().toISOString().slice(0, 10);
}

export function getCurrentEstMinutes() {
  const est = toEstDateObj();
  return est.getUTCHours() * 60 + est.getUTCMinutes();
}

export function getCurrentMonthIsoIst() {
  return getTodayIst().slice(0, 7);
}

export function getCurrentMonthLabelIst() {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'UTC',
    month: 'long',
    year: 'numeric',
  }).format(toEstDateObj());
}

export function addDaysIso(dateStr, offsetDays) {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? dateStr : getTodayIst();
  const [y, m, d] = safe.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + offsetDays));
  return dt.toISOString().slice(0, 10);
}

export function getMonthEndIsoIst(monthIso = getCurrentMonthIsoIst()) {
  const [y, m] = monthIso.split('-').map(Number);
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return `${monthIso}-${String(lastDay).padStart(2, '0')}`;
}

export function isWeekendIso(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || '')) return false;
  const dow = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  return dow === 0 || dow === 6; // Sunday or Saturday
}

export function countWorkingDaysIso(fromStr, toStr, holidays = []) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fromStr || '') || !/^\d{4}-\d{2}-\d{2}$/.test(toStr || '')) {
    return 1;
  }
  const holidaySet =
    holidays instanceof Set
      ? holidays
      : new Set((holidays || []).map((h) => (typeof h === 'string' ? h : h?.date)).filter(Boolean));
  const start = new Date(`${fromStr}T00:00:00Z`);
  const end = new Date(`${toStr}T00:00:00Z`);
  if (end < start) return 0;
  let working = 0;
  const cur = new Date(start);
  while (cur <= end) {
    const dow = cur.getUTCDay();
    const iso = cur.toISOString().slice(0, 10);
    if (dow !== 0 && dow !== 6 && !holidaySet.has(iso)) working += 1;
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return working;
}
