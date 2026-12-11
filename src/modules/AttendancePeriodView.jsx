import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Calendar,
  CalendarRange,
  Clock,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { Card, Badge, Button, Avatar, SelectField } from '../components/UI';
import { getTodayIst, getCurrentMonthIsoIst, addDaysIso, isWeekendIso } from '../utils/istDate';

export const STATUS_META = {
  Present: { short: 'P', tone: 'emerald' },
  'Present (Grace)': { short: 'GR', tone: 'sky' },
  Regularized: { short: 'REG', tone: 'purple' },
  WFH: { short: 'WFH', tone: 'emerald' },
  Late: { short: 'L', tone: 'amber' },
  'Paid Leave': { short: 'PL', tone: 'sky' },
  Leave: { short: 'L', tone: 'amber' },
  'Normal Leave': { short: 'L', tone: 'amber' },
  'Unpaid Leave': { short: 'L', tone: 'amber' },
  'On Leave': { short: 'L', tone: 'purple' },
  Absent: { short: 'AB', tone: 'rose' },
};

export function parseHoursToMinutes(str) {
  if (!str || !String(str).includes('h')) return 0;
  const m = String(str).match(/(\d+)h\s*(\d+)m/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

export function formatMinutes(totalMins) {
  const mins = Math.max(0, Math.round(totalMins || 0));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function getWeekDates(anchorDateStr) {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(anchorDateStr) ? anchorDateStr : getTodayIst();
  const [y, m, d] = safe.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = addDaysIso(safe, mondayOffset);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(monday, i);
    const labelDt = new Date(`${date}T00:00:00Z`);
    return {
      date,
      weekday: labelDt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'UTC' }),
      dayNum: date.slice(8, 10),
      isWeekend: i >= 5,
    };
  });
}

function getMonthCalendarCells(monthStr) {
  const safe = /^\d{4}-\d{2}$/.test(monthStr) ? monthStr : getCurrentMonthIsoIst();
  const [y, m] = safe.split('-').map(Number);
  const firstDt = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const startDow = firstDt.getUTCDay();
  const leadBlanks = startDow === 0 ? 6 : startDow - 1;
  const totalCells = Math.ceil((leadBlanks + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, idx) => {
    const dayNum = idx - leadBlanks + 1;
    if (dayNum < 1 || dayNum > daysInMonth) return null;
    const date = `${safe}-${String(dayNum).padStart(2, '0')}`;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    return { date, dayNum, isWeekend: dow === 0 || dow === 6 };
  });
}

export function summarizeLogs(logs) {
  let present = 0;
  let grace = 0;
  let late = 0;
  let onLeave = 0;
  let absent = 0;
  let totalMins = 0;

  logs.forEach((l) => {
    if (l.status === 'Present' || l.status === 'Regularized' || l.status === 'WFH') present += 1;
    else if (l.status === 'Present (Grace)') grace += 1;
    else if (l.status === 'Late') late += 1;
    else if (['On Leave', 'Paid Leave', 'Leave', 'Normal Leave', 'Unpaid Leave'].includes(l.status)) onLeave += 1;
    else if (l.status === 'Absent' && !isWeekendIso(l.date)) absent += 1;
    totalMins += parseHoursToMinutes(l.hours);
  });

  const countable = present + grace + late + absent;
  const attended = present + grace + late;
  const punctualityPct = attended > 0 ? Math.round(((present + grace) / attended) * 100) : 100;
  const attendancePct = countable > 0 ? Math.round((attended / countable) * 100) : 100;
  return {
    total: logs.length,
    present,
    grace,
    late,
    onLeave,
    absent,
    totalMins,
    hoursLabel: formatMinutes(totalMins),
    punctualityPct,
    attendancePct,
  };
}

function downloadAttendanceCsv(filename, rows, employees) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = ['Date', 'Employee ID', 'Employee Name', 'Email', 'Department', 'Clock In', 'Clock Out', 'Hours Worked', 'Mode', 'Status', 'Note'];
  const lines = [
    header.map(esc).join(','),
    ...rows.map((r) => {
      const emp = employees.find((e) => e.id === r.employeeId);
      return [
        r.date,
        r.employeeId,
        emp?.name || r.employeeId,
        emp?.email || '',
        emp?.department || '',
        r.clockIn,
        r.clockOut,
        r.hours,
        r.mode,
        r.status,
        r.note || '',
      ]
        .map(esc)
        .join(',');
    }),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AttendancePeriodView({ visibleLogs, visibleEmployees, onQuickMark }) {
  const { holidays, isPrivileged, currentUser, employees, theme } = useHrms();
  const isLight = theme === 'light';

  const [mode, setMode] = useState('weekly'); // 'weekly' | 'monthly'
  const [weekAnchor, setWeekAnchor] = useState(getTodayIst);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIsoIst);
  const [selectedEmpId, setSelectedEmpId] = useState(
    isPrivileged ? 'ALL' : currentUser.id
  );

  const effectiveEmpId = isPrivileged ? selectedEmpId : currentUser.id;
  const holidayByDate = useMemo(
    () => Object.fromEntries(holidays.map((h) => [h.date, h])),
    [holidays]
  );

  const weekDays = useMemo(() => getWeekDates(weekAnchor), [weekAnchor]);
  const weekDateSet = useMemo(() => new Set(weekDays.map((d) => d.date)), [weekDays]);
  const monthCells = useMemo(() => getMonthCalendarCells(selectedMonth), [selectedMonth]);

  const scopedEmployees = useMemo(
    () =>
      effectiveEmpId === 'ALL'
        ? visibleEmployees
        : visibleEmployees.filter((e) => e.id === effectiveEmpId),
    [visibleEmployees, effectiveEmpId]
  );

  const periodLogs = useMemo(() => {
    return visibleLogs
      .filter((l) => {
        if (effectiveEmpId !== 'ALL' && l.employeeId !== effectiveEmpId) return false;
        return mode === 'weekly'
          ? weekDateSet.has(l.date)
          : String(l.date).startsWith(selectedMonth);
      })
      .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  }, [visibleLogs, effectiveEmpId, mode, weekDateSet, selectedMonth]);

  const summary = useMemo(() => summarizeLogs(periodLogs), [periodLogs]);

  const teamStats = useMemo(() => {
    return scopedEmployees.map((emp) => {
      const logs = periodLogs.filter((l) => l.employeeId === emp.id);
      const byDate = Object.fromEntries(logs.map((l) => [l.date, l]));
      return { emp, logs, byDate, stats: summarizeLogs(logs) };
    });
  }, [scopedEmployees, periodLogs]);

  const singleEmployee =
    effectiveEmpId !== 'ALL'
      ? visibleEmployees.find((e) => e.id === effectiveEmpId) || currentUser
      : null;
  const singleEmpByDate = useMemo(() => {
    if (!singleEmployee) return {};
    return Object.fromEntries(
      periodLogs.filter((l) => l.employeeId === singleEmployee.id).map((l) => [l.date, l])
    );
  }, [singleEmployee, periodLogs]);

  const monthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [selectedMonth]);

  const shiftMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setSelectedMonth(dt.toISOString().slice(0, 7));
  };

  return (
    <div className="space-y-5">
      {/* Period Toolbar */}
      <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className={`inline-flex p-1 rounded-xl border ${
              isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#0f1324] border-indigo-400/20'
            }`}
          >
            {[
              { id: 'weekly', label: 'Weekly Detail', icon: CalendarRange },
              { id: 'monthly', label: 'Monthly Detail', icon: Calendar },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMode(item.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                    mode === item.id
                      ? 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-sm'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>

          {mode === 'weekly' ? (
            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setWeekAnchor(addDaysIso(weekAnchor, -7))}
                title="Previous Week"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <input
                type="date"
                value={weekAnchor}
                onChange={(e) => e.target.value && setWeekAnchor(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                }`}
              />
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setWeekAnchor(addDaysIso(weekAnchor, 7))}
                title="Next Week"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs text-slate-500 font-medium ml-1">
                {weekDays[0].date} to {weekDays[6].date}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(-1)} title="Previous Month">
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                }`}
              />
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(1)} title="Next Month">
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
              <span className="text-xs text-slate-500 font-medium ml-1">{monthLabel}</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isPrivileged && (
            <SelectField
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              options={[
                { value: 'ALL', label: `All Staff (${visibleEmployees.length})` },
                ...visibleEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` })),
              ]}
              className="min-w-[180px]"
            />
          )}
          <Button
            size="sm"
            variant="secondary"
            onClick={() =>
              downloadAttendanceCsv(
                `techinfo-attendance-${mode}-${mode === 'weekly' ? weekDays[0].date : selectedMonth}.csv`,
                periodLogs,
                employees
              )
            }
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </Button>
        </div>
      </Card>

      {/* Period Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'On-Time + Grace', val: `${summary.present + summary.grace} (${summary.punctualityPct}%)`, tone: 'text-emerald-500' },
          { label: 'Late Check-Ins', val: summary.late, tone: 'text-amber-500' },
          { label: 'Absent / On Leave', val: `${summary.absent} AB / ${summary.onLeave} LV`, tone: 'text-rose-500' },
          { label: 'Hours Worked', val: summary.hoursLabel, tone: 'text-indigo-500' },
          { label: 'Attendance Rate', val: `${summary.attendancePct}%`, tone: 'text-cyan-500' },
        ].map((k) => (
          <Card key={k.label} className="p-3.5">
            <p className="text-[11px] text-slate-500 font-medium">{k.label}</p>
            <p className={`text-lg font-bold mt-0.5 ${k.tone}`}>{k.val}</p>
          </Card>
        ))}
      </div>

      {/* WEEKLY MATRIX VIEW */}
      {mode === 'weekly' && (
        <Card className="overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-indigo-200/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Weekly Mon–Sun Roster ({weekDays[0].date} to {weekDays[6].date})
              </h3>
              <p className="text-xs text-slate-500">
                Inspect punch-in times, hours worked, and weekly attendance per employee
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[10px]">
              <Badge tone="emerald">P = Present</Badge>
              <Badge tone="sky">GR = Grace ≤15m</Badge>
              <Badge tone="amber">L = Late</Badge>
              <Badge tone="purple">LV = Leave</Badge>
              <Badge tone="rose">AB = Absent</Badge>
            </div>
          </div>

          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0f1324] border-indigo-400/20'}`}>
              <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-2.5 min-w-[160px]">Employee</th>
                {weekDays.map((d) => (
                  <th key={d.date} className="px-2.5 py-2.5 text-center min-w-[88px]">
                    <div>{d.weekday}</div>
                    <div className="font-mono text-[10px] text-slate-400">{d.date.slice(5)}</div>
                  </th>
                ))}
                <th className="px-3 py-2.5 text-right min-w-[90px]">Week Hrs</th>
                <th className="px-3 py-2.5 text-right min-w-[75px]">On-Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40">
              {teamStats.map(({ emp, byDate, stats }) => (
                <tr key={emp.id} className="hover:bg-indigo-500/5">
                  <td className="px-4 py-2.5">
                    <button
                      type="button"
                      onClick={() => isPrivileged && setSelectedEmpId(emp.id)}
                      className="flex items-center gap-2 text-left cursor-pointer group"
                    >
                      <Avatar name={emp.name} color={emp.avatarColor} src={emp.profileImage} size="sm" />
                      <div>
                        <p className="font-semibold group-hover:text-indigo-500 transition-colors">{emp.name}</p>
                        <p className="text-[10px] text-slate-500">{emp.email}</p>
                      </div>
                    </button>
                  </td>

                  {weekDays.map((d) => {
                    const log = byDate[d.date];
                    const hol = holidayByDate[d.date];
                    const meta = log ? STATUS_META[log.status] || { short: 'OK', tone: 'neutral' } : null;
                    return (
                      <td key={d.date} className="px-2 py-2 text-center align-top">
                        {log ? (
                          <div
                            onClick={() => isPrivileged && onQuickMark?.(emp.id, d.date, log.status)}
                            className={`rounded-xl px-1.5 py-1 border text-[10px] space-y-0.5 ${
                              isPrivileged ? 'cursor-pointer hover:border-indigo-400' : ''
                            } ${
                              isLight ? 'bg-white border-slate-200/80' : 'bg-[#0e1222] border-indigo-400/15'
                            }`}
                            title={log.note || `${log.status} • ${log.clockIn} - ${log.clockOut}`}
                          >
                            <Badge tone={meta.tone} className="text-[9px] px-1.5 py-0">
                              {meta.short}
                            </Badge>
                            <div className="font-mono text-[10px] text-slate-500">
                              {log.clockIn !== '—' ? log.clockIn : log.mode}
                            </div>
                            <div className="font-semibold text-[10px]">{log.hours}</div>
                          </div>
                        ) : hol ? (
                          <span className="inline-block px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-amber-500/10 text-amber-500">
                            HOL
                          </span>
                        ) : d.isWeekend ? (
                          <span className="inline-block px-1.5 py-1 rounded-lg text-[10px] font-semibold bg-slate-500/15 text-slate-500">
                            WKD
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={!isPrivileged}
                            onClick={() => isPrivileged && onQuickMark?.(emp.id, d.date, 'Absent')}
                            className={`text-[10px] px-2 py-1 rounded-lg ${
                              isPrivileged
                                ? 'text-slate-400 hover:bg-indigo-500/10 hover:text-indigo-400 cursor-pointer'
                                : 'text-slate-400'
                            }`}
                          >
                            —
                          </button>
                        )}
                      </td>
                    );
                  })}

                  <td className="px-3 py-2.5 text-right font-mono font-bold text-indigo-500">
                    {stats.hoursLabel}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold">
                    {stats.punctualityPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {/* MONTHLY TEAM SUMMARY OR SINGLE-EMPLOYEE CALENDAR */}
      {mode === 'monthly' && !singleEmployee && (
        <Card className="overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-indigo-200/50 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{monthLabel} — Monthly Team Attendance Rollup</h3>
              <p className="text-xs text-slate-500">
                Click &ldquo;Calendar →&rdquo; on any employee to inspect their day-by-day monthly calendar
              </p>
            </div>
            <Badge tone="terracotta">{periodLogs.length} logs in {monthLabel}</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0f1324] border-indigo-400/20'}`}>
              <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">Employee</th>
                <th className="px-3 py-3 text-center">Present</th>
                <th className="px-3 py-3 text-center">Grace</th>
                <th className="px-3 py-3 text-center">Late</th>
                <th className="px-3 py-3 text-center">Leave</th>
                <th className="px-3 py-3 text-center">Absent</th>
                <th className="px-3 py-3 text-right">Hours Worked</th>
                <th className="px-3 py-3 text-right">Attendance %</th>
                <th className="px-4 py-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/40">
              {teamStats.map(({ emp, stats }) => (
                <tr key={emp.id} className="hover:bg-indigo-500/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Avatar name={emp.name} color={emp.avatarColor} src={emp.profileImage} size="sm" />
                      <div>
                        <p className="font-semibold">{emp.name}</p>
                        <p className="text-[10px] text-slate-500">{emp.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 text-center font-semibold text-emerald-500">{stats.present}</td>
                  <td className="px-3 py-3 text-center font-semibold text-sky-500">{stats.grace}</td>
                  <td className="px-3 py-3 text-center font-semibold text-amber-500">{stats.late}</td>
                  <td className="px-3 py-3 text-center font-semibold text-purple-500">{stats.onLeave}</td>
                  <td className="px-3 py-3 text-center">
                    <Badge tone={stats.absent > 0 ? 'rose' : 'neutral'}>{stats.absent}</Badge>
                  </td>
                  <td className="px-3 py-3 text-right font-mono font-bold text-indigo-500">{stats.hoursLabel}</td>
                  <td className="px-3 py-3 text-right font-semibold">{stats.attendancePct}%</td>
                  <td className="px-4 py-3 text-right">
                    <Button size="sm" variant="secondary" onClick={() => setSelectedEmpId(emp.id)}>
                      Calendar →
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}

      {mode === 'monthly' && singleEmployee && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Avatar
                name={singleEmployee.name}
                color={singleEmployee.avatarColor}
                src={singleEmployee.profileImage}
                size="md"
              />
              <div>
                <h3 className="text-sm font-semibold">
                  {singleEmployee.name} — {monthLabel} Calendar Grid
                </h3>
                <p className="text-xs text-slate-500">
                  {singleEmployee.role} • {singleEmployee.email}
                </p>
              </div>
            </div>
            {isPrivileged && (
              <Button size="sm" variant="secondary" onClick={() => setSelectedEmpId('ALL')}>
                ← All Employees Rollup
              </Button>
            )}
          </div>

          <div className="overflow-x-auto pb-1">
            <div className="min-w-[560px] space-y-2">
              <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-slate-500">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d} className="py-1">{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {monthCells.map((cell, idx) => {
                  if (!cell) return <div key={`blank-${idx}`} className="min-h-[82px]" />;
                  const log = singleEmpByDate[cell.date];
                  const hol = holidayByDate[cell.date];
                  const meta = log ? STATUS_META[log.status] || { short: 'OK', tone: 'neutral' } : null;
                  return (
                    <div
                      key={cell.date}
                      onClick={() => isPrivileged && onQuickMark?.(singleEmployee.id, cell.date, log?.status || 'Absent')}
                      className={`min-h-[82px] rounded-xl border p-2 flex flex-col justify-between text-xs transition-colors ${
                        isPrivileged ? 'cursor-pointer hover:border-indigo-400' : ''
                      } ${
                        cell.isWeekend
                          ? isLight
                            ? 'bg-slate-100/70 border-slate-200/70'
                            : 'bg-[#0b0e1a] border-indigo-400/10'
                          : isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-[#101425] border-indigo-400/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-mono text-[11px] font-bold">{cell.dayNum}</span>
                        {meta ? (
                          <Badge tone={meta.tone} className="text-[9px] px-1.5 py-0">
                            {meta.short}
                          </Badge>
                        ) : hol ? (
                          <Badge tone="amber" className="text-[9px] px-1.5 py-0">
                            HOL
                          </Badge>
                        ) : cell.isWeekend ? (
                          <Badge tone="neutral" className="text-[9px] px-1.5 py-0">
                            WKD
                          </Badge>
                        ) : null}
                      </div>
                      {log ? (
                        <div className="space-y-0.5 mt-1">
                          <div className="font-mono text-[10px] text-slate-500 truncate">
                            {log.clockIn}–{log.clockOut}
                          </div>
                          <div className="font-semibold text-[11px] text-indigo-500">{log.hours}</div>
                        </div>
                      ) : hol ? (
                        <div className="text-[10px] text-amber-500 font-medium truncate" title={hol.name}>
                          {hol.name}
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-400">
                          {cell.isWeekend ? 'WKD' : 'No log'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Detailed Day-by-Day Punch Log for Selected Period */}
      <Card className="overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-indigo-200/50 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-indigo-500" />
            <h3 className="text-sm font-semibold">
              Day-by-Day Punch Log ({periodLogs.length} entries)
            </h3>
          </div>
          <span className="text-xs font-mono font-semibold text-emerald-500">
            Period Total: {summary.hoursLabel}
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0f1324] border-indigo-400/20'}`}>
            <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5">Employee</th>
              <th className="px-4 py-2.5">Clock In</th>
              <th className="px-4 py-2.5">Clock Out</th>
              <th className="px-4 py-2.5">Worked</th>
              <th className="px-4 py-2.5">Mode</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200/40">
            {periodLogs.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                  No attendance logs recorded for this {mode === 'weekly' ? 'week' : 'month'}.
                </td>
              </tr>
            ) : (
              periodLogs.map((log) => {
                const emp = employees.find((e) => e.id === log.employeeId);
                const meta = STATUS_META[log.status] || { tone: 'neutral' };
                return (
                  <tr key={log.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-2.5 font-mono">{log.date}</td>
                    <td className="px-4 py-2.5 font-medium">{emp?.name || log.employeeId}</td>
                    <td className="px-4 py-2.5 font-mono">{log.clockIn}</td>
                    <td className="px-4 py-2.5 font-mono">{log.clockOut}</td>
                    <td className="px-4 py-2.5 font-semibold">{log.hours}</td>
                    <td className="px-4 py-2.5">{log.mode}</td>
                    <td className="px-4 py-2.5">
                      <Badge tone={meta.tone}>{log.status}</Badge>
                    </td>
                    <td className="px-4 py-2.5 text-slate-500">{log.note || '—'}</td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
