import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Lock,
  Utensils,
  Clock,
  Coffee,
  Table2,
  ListChecks,
  Edit3,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';
import { getCurrentMonthIsoIst } from '../utils/istDate';
import { parseHoursToMinutes, formatMinutes } from './AttendancePeriodView';

const LEGEND_CODES = [
  {
    code: 'P',
    label: 'PRESENT',
    sub: 'Attended / Grace / Late',
    cellClass: 'bg-teal-500 text-white border-teal-600/40',
    chipClass: 'bg-teal-500 text-white',
    boxClass: 'bg-teal-50 border-teal-200 text-teal-900',
  },
  {
    code: 'AB',
    label: 'ABSENT',
    sub: 'Unexcused (4.55% LOP)',
    cellClass: 'bg-rose-600 text-white border-rose-700/40',
    chipClass: 'bg-rose-600 text-white',
    boxClass: 'bg-rose-50 border-rose-200 text-rose-900',
  },
  {
    code: 'PL',
    label: 'PAID LEAVE (MAX 1/MO)',
    sub: 'Owner Approved Paid (0% LOP)',
    cellClass: 'bg-blue-600 text-white border-blue-700/40',
    chipClass: 'bg-blue-600 text-white',
    boxClass: 'bg-blue-50 border-blue-200 text-blue-900',
  },
  {
    code: 'L',
    label: 'NORMAL LEAVE',
    sub: 'Standard Leave (4.55% LOP)',
    cellClass: 'bg-orange-500 text-white border-orange-600/40',
    chipClass: 'bg-orange-500 text-white',
    boxClass: 'bg-orange-50 border-orange-200 text-orange-900',
  },
  {
    code: 'WKD',
    label: 'WEEKEND',
    sub: 'Exempted Sat–Sun',
    cellClass: 'bg-slate-600 text-white border-slate-700/40',
    chipClass: 'bg-slate-600 text-white',
    boxClass: 'bg-slate-100 border-slate-300 text-slate-900',
  },
  {
    code: 'H',
    label: 'US HOLIDAY',
    sub: 'Exempted Federal Off Day',
    cellClass: 'bg-amber-400 text-slate-950 border-amber-500/40',
    chipClass: 'bg-amber-400 text-slate-950',
    boxClass: 'bg-amber-50 border-amber-200 text-amber-900',
  },
];

const CODE_META = Object.fromEntries(LEGEND_CODES.map((c) => [c.code, c]));

function mapLogToSheetCode(log, isWeekend, isHoliday) {
  const isExemptLog =
    !log || ['Absent', 'Leave', 'Normal Leave', 'Unpaid Leave', 'Paid Leave', 'On Leave'].includes(log.status);
  if (isWeekend && isExemptLog) return 'WKD';
  if (isHoliday && isExemptLog) return 'H';
  if (log) {
    if (log.status === 'Absent') return 'AB';
    if (log.status === 'Paid Leave') return 'PL';
    if (['Leave', 'Normal Leave', 'Unpaid Leave', 'On Leave'].includes(log.status)) return 'L';
    return 'P'; // Present, Present (Grace), Late, Regularized, WFH
  }
  if (isWeekend) return 'WKD';
  if (isHoliday) return 'H';
  return null;
}

function getMonthDays(monthIso) {
  const safe = /^\d{4}-\d{2}$/.test(monthIso) ? monthIso : getCurrentMonthIsoIst();
  const [y, m] = safe.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, idx) => {
    const day = idx + 1;
    const date = `${safe}-${String(day).padStart(2, '0')}`;
    const dow = new Date(`${date}T00:00:00Z`).getUTCDay();
    return { day, date, isWeekend: dow === 0 || dow === 6 };
  });
}

function formatBreakLabel(log) {
  if (!log) return '—';
  const mins = Number(log.breakMinutes || 0);
  if (log.breakStartedAt) return `${mins}m (On Break)`;
  if (mins > 0) return `${mins}m`;
  if (log.hours && log.hours !== '0h 00m' && log.hours !== 'In Progress') return '1h Lunch Exempt';
  return '—';
}

function formatCellPunchSummary(cell) {
  if (!cell.log) return cell.code || '';
  const { clockIn, clockOut, hours } = cell.log;
  const punch = clockIn && clockIn !== '—' ? `${clockIn}–${clockOut || '—'}` : '';
  const brk = Number(cell.log.breakMinutes || 0) > 0 ? `, Brk ${cell.log.breakMinutes}m` : '';
  const hrs = hours && hours !== '0h 00m' ? `, ${hours}` : '';
  return punch ? `${cell.code} (${punch}${brk}${hrs})` : cell.code || '';
}

function triggerCsvDownload(filename, header, dataRows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const lines = [header.map(esc).join(','), ...dataRows.map((row) => row.map(esc).join(','))];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function downloadOwnerSheetCsv(monthLabel, monthDays, rows) {
  const header = [
    'Employee ID',
    'Employee Name',
    'Role',
    'Department',
    ...monthDays.map((d) => String(d.day)),
    'Present (P)',
    'Absent (AB)',
    'Paid Leave (PL)',
    'Normal Leave (L)',
    'Weekend (WKD)',
    'US Holiday (H)',
    'Net Hours (ex-1h Lunch)',
    'Attendance %',
  ];
  const dataRows = rows.map((r) => [
    r.emp.id,
    r.emp.name,
    r.emp.role,
    r.emp.department,
    ...r.cells.map((c) => formatCellPunchSummary(c)),
    r.counts.P,
    r.counts.AB,
    r.counts.PL,
    r.counts.L,
    r.counts.WKD,
    r.counts.H,
    r.netHoursLabel,
    `${r.attendancePct}%`,
  ]);
  triggerCsvDownload(
    `owner-attendance-sheet-${monthLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
    header,
    dataRows
  );
}

function downloadDetailedPunchesCsv(monthLabel, detailedLogs) {
  const header = [
    'Date',
    'Employee ID',
    'Employee Name',
    'Department',
    'Sheet Code',
    'Status',
    'Clock In (EST)',
    'Clock Out (EST)',
    'Break',
    'Net Hours (ex-1h Lunch)',
    'Work Mode',
    'Notes',
  ];
  const dataRows = detailedLogs.map((item) => [
    item.date,
    item.emp.id,
    item.emp.name,
    item.emp.department,
    item.code,
    item.status,
    item.clockIn || '—',
    item.clockOut || '—',
    formatBreakLabel(item),
    item.hours || '—',
    item.mode || '—',
    item.note || '',
  ]);
  triggerCsvDownload(
    `owner-punch-details-${monthLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
    header,
    dataRows
  );
}

export default function OwnerAttendanceSheet() {
  const {
    currentUser,
    isOwner,
    staffEmployees,
    attendanceLogs,
    holidays,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthIsoIst);
  const [viewMode, setViewMode] = useState('matrix'); // 'matrix' | 'details'
  const [empFilter, setEmpFilter] = useState('ALL');
  const [showCellTimes, setShowCellTimes] = useState(true);
  const [comments, setComments] = useState(
    '• Attendance markers: P (Present), AB (Absent), PL (Paid Leave — max 1/month), L (Normal Leave), WKD (Weekend), H (US Holiday).\n• No Check-In on a working shift (09:00 AM – 06:00 PM EST / 7:30 PM – 4:30 AM IST) automatically marks the day as Leave (L — 4.55% LOP).\n• Only Owners decide whether an employee leave is Paid Leave (PL) or Normal Leave (L).\n• Weekends (Sat–Sun) and 1-hour daily lunch break are exempted.'
  );
  const [editModal, setEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cellForm, setCellForm] = useState({
    employeeId: '',
    employeeName: '',
    date: '',
    status: 'Present',
    clockIn: '09:00',
    clockOut: '18:00',
    note: '',
    breakLabel: '—',
    hoursLabel: '—',
    modeLabel: '—',
    plUsedOtherDates: 0,
  });

  const monthDays = useMemo(() => getMonthDays(selectedMonth), [selectedMonth]);
  const holidaySet = useMemo(() => new Set(holidays.map((h) => h.date)), [holidays]);

  const monthLabel = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  }, [selectedMonth]);

  const logLookup = useMemo(() => {
    const map = {};
    attendanceLogs.forEach((l) => {
      if (String(l.date).startsWith(selectedMonth)) {
        map[`${l.employeeId}_${l.date}`] = l;
      }
    });
    return map;
  }, [attendanceLogs, selectedMonth]);

  // Strictly non-Owner employees (`staffEmployees`)
  const employeeRows = useMemo(() => {
    return staffEmployees.map((emp) => {
      const counts = { P: 0, AB: 0, PL: 0, L: 0, WKD: 0, H: 0 };
      let netMins = 0;

      const cells = monthDays.map((d) => {
        const log = logLookup[`${emp.id}_${d.date}`];
        const code = mapLogToSheetCode(log, d.isWeekend, holidaySet.has(d.date));
        if (code && counts[code] !== undefined) counts[code] += 1;
        if (log) netMins += parseHoursToMinutes(log.hours);
        return { ...d, log, code };
      });

      const workingOpportunities = counts.P + counts.AB + counts.PL + counts.L;
      const attendancePct =
        workingOpportunities > 0
          ? Math.round((counts.P / workingOpportunities) * 100)
          : 100;

      return {
        emp,
        cells,
        counts,
        netHoursLabel: formatMinutes(netMins),
        attendancePct,
      };
    });
  }, [staffEmployees, monthDays, logLookup, holidaySet]);

  const detailedLogs = useMemo(() => {
    const empById = Object.fromEntries(staffEmployees.map((e) => [e.id, e]));
    return attendanceLogs
      .filter((l) => String(l.date).startsWith(selectedMonth) && empById[l.employeeId])
      .filter((l) => empFilter === 'ALL' || l.employeeId === empFilter)
      .map((l) => {
        const dow = new Date(`${l.date}T00:00:00Z`).getUTCDay();
        const isWkd = dow === 0 || dow === 6;
        const code = mapLogToSheetCode(l, isWkd, holidaySet.has(l.date)) || 'P';
        return { ...l, emp: empById[l.employeeId], code };
      })
      .sort((a, b) => (a.date === b.date ? a.emp.name.localeCompare(b.emp.name) : b.date.localeCompare(a.date)));
  }, [attendanceLogs, staffEmployees, selectedMonth, empFilter, holidaySet]);

  const monthlyStats = useMemo(() => {
    const workingDaysInMonth = monthDays.filter(
      (d) => !d.isWeekend && !holidaySet.has(d.date)
    ).length;
    const totalEmployees = employeeRows.length;
    const totals = employeeRows.reduce(
      (acc, r) => {
        acc.P += r.counts.P;
        acc.AB += r.counts.AB;
        acc.PL += r.counts.PL;
        acc.L += r.counts.L;
        acc.WKD += r.counts.WKD;
        acc.H += r.counts.H;
        return acc;
      },
      { P: 0, AB: 0, PL: 0, L: 0, WKD: 0, H: 0 }
    );
    const totalStaffWorkdays = workingDaysInMonth * totalEmployees;
    const denominator = totals.P + totals.AB + totals.PL + totals.L;
    const overallPct = denominator > 0 ? Math.round((totals.P / denominator) * 100) : 100;
    return {
      workingDaysInMonth,
      totalEmployees,
      totalStaffWorkdays,
      ...totals,
      overallPct,
    };
  }, [monthDays, holidaySet, employeeRows]);

  if (!isOwner) {
    return (
      <Card className="p-10 text-center max-w-lg mx-auto mt-6 space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center mx-auto">
          <Lock className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-serif font-medium">Owner-Only Access</h2>
        <p className="text-xs text-slate-500">
          Detailed Employee Attendance Spreadsheets are restricted exclusively to Workspace Owners.
        </p>
      </Card>
    );
  }

  const shiftMonth = (delta) => {
    const [y, m] = selectedMonth.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1 + delta, 1));
    setSelectedMonth(dt.toISOString().slice(0, 7));
  };

  const openCellEditor = (emp, cell) => {
    if (cell.isWeekend || holidaySet.has(cell.date)) {
      notify(`${cell.date} is an exempted ${cell.isWeekend ? 'weekend' : 'US holiday'}`, 'error');
      return;
    }
    const log = cell.log;
    const plUsedOtherDates = attendanceLogs.filter(
      (l) =>
        l.employeeId === emp.id &&
        String(l.date).startsWith(selectedMonth) &&
        l.date !== cell.date &&
        l.status === 'Paid Leave'
    ).length;

    const normalizedStatus =
      log?.status === 'Absent'
        ? 'Absent'
        : log?.status === 'Paid Leave'
        ? 'Paid Leave'
        : ['Leave', 'Normal Leave', 'Unpaid Leave', 'On Leave'].includes(log?.status)
        ? 'Leave'
        : 'Present';

    setCellForm({
      employeeId: emp.id,
      employeeName: emp.name,
      date: cell.date,
      status: normalizedStatus,
      clockIn: log?.clockIn && log.clockIn !== '—' ? log.clockIn : '09:00',
      clockOut: log?.clockOut && log.clockOut !== '—' ? log.clockOut : '18:00',
      note: log?.note || '',
      breakLabel: formatBreakLabel(log),
      hoursLabel: log?.hours || '—',
      modeLabel: log?.mode || emp.workMode || '—',
      plUsedOtherDates,
    });
    setEditModal(true);
  };

  const handleSaveCell = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/attendance/sheet-cell', {
        method: 'PUT',
        body: JSON.stringify(cellForm),
      });
      await refreshData();
      notify(`Updated ${cellForm.employeeName} (${cellForm.date}) to ${cellForm.status}`);
      setEditModal(false);
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleSyncMissed = async () => {
    try {
      const res = await api('/api/attendance/sync-missed', { method: 'POST', body: JSON.stringify({}) });
      await refreshData();
      notify(`Synced missed check-ins through ${res.throughDate}: ${res.added} Leave (L) record(s) added`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const monthHeading = monthLabel.toUpperCase();

  return (
    <div className="space-y-5">
      <SectionHeader
        eyebrow="Owner Governance • Detailed Monthly Sheet"
        title="Employee Attendance Spreadsheet"
        subtitle="Present (P), Absent (AB), Paid Leave (PL — 1/mo), Normal Leave (L) • No Check-In = Auto Leave (L) • Weekends & 1h lunch exempted"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Badge tone="amber">Weekends Exempted</Badge>
            <Badge tone="emerald">
              <Utensils className="w-3 h-3" /> 1h Lunch Exempted
            </Badge>
            <Button size="sm" variant="secondary" onClick={handleSyncMissed}>
              <RefreshCw className="w-3.5 h-3.5" /> Sync Missed Check-Ins
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => downloadOwnerSheetCsv(monthLabel, monthDays, employeeRows)}
            >
              <Download className="w-3.5 h-3.5" /> Matrix CSV
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => downloadDetailedPunchesCsv(monthLabel, detailedLogs)}
            >
              <Download className="w-3.5 h-3.5" /> Punch Details CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </div>
        }
      />

      {/* Top Metadata Strip + Legend */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="inline-flex rounded-xl border border-indigo-400/25 p-1 bg-indigo-500/5">
            <button
              type="button"
              onClick={() => setViewMode('matrix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'matrix'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-500 hover:text-indigo-400'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Sheet Matrix ({employeeRows.length})
            </button>
            <button
              type="button"
              onClick={() => setViewMode('details')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'details'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-500 hover:text-indigo-400'
              }`}
            >
              <ListChecks className="w-3.5 h-3.5" /> Actual Punch Details ({detailedLogs.length})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {viewMode === 'matrix' ? (
              <label className="flex items-center gap-2 text-xs font-medium text-slate-500 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCellTimes}
                  onChange={(e) => setShowCellTimes(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                Show Clock-In / Net Hrs in Cells
              </label>
            ) : (
              <select
                value={empFilter}
                onChange={(e) => setEmpFilter(e.target.value)}
                className={`px-3 py-1.5 rounded-xl border text-xs outline-none ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-800'
                    : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                }`}
              >
                <option value="ALL">All Staff ({staffEmployees.length})</option>
                {staffEmployees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} ({e.department})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div
            className={`rounded-xl border p-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e1222] border-indigo-400/20'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Prepared By</p>
            <p className="text-sm font-semibold mt-0.5">{currentUser.name} (Owner)</p>
          </div>

          <div
            className={`rounded-xl border p-3 flex items-center justify-between gap-2 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e1222] border-indigo-400/20'
            }`}
          >
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Month and Year</p>
              <p className="text-sm font-semibold mt-0.5">{monthLabel}</p>
            </div>
            <div className="flex items-center gap-1 no-print">
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(-1)}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
                className={`px-2 py-1 rounded-lg border text-xs ${
                  isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                }`}
              />
              <Button size="sm" variant="secondary" onClick={() => shiftMonth(1)}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>

          <div
            className={`rounded-xl border p-3 ${
              isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#0e1222] border-indigo-400/20'
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Business Name</p>
            <p className="text-sm font-semibold mt-0.5 truncate">{COMPANY_INFO.name}</p>
          </div>
        </div>

        {/* Instruction & 5 Color Legend Tiles */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500 max-w-xs">
            Click any working day cell to mark <strong>P</strong>, <strong>AB</strong>, <strong>PL</strong> (max 1/mo), or <strong>L</strong> (Owner access only).
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {LEGEND_CODES.map((l) => (
              <div
                key={l.code}
                className={`flex items-center rounded-lg border overflow-hidden text-[10px] font-semibold ${
                  isLight ? l.boxClass : 'bg-[#101425] border-indigo-400/25 text-slate-200'
                }`}
              >
                <span className="px-2.5 py-1.5 tracking-wide">{l.label}</span>
                <span className={`px-2 py-1.5 font-bold ${l.chipClass}`}>{l.code}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      {/* Main Banded Spreadsheet Table OR Actual Punch Details Table */}
      {viewMode === 'matrix' ? (
        <Card className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gradient-to-r from-[#1e3a5f] to-[#1e293b] text-white">
                <th className="px-3 py-2.5 text-left sticky left-0 z-20 bg-[#1e3a5f] min-w-[195px] border-r border-white/15">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-sky-200 block">
                    Employee Name
                  </span>
                  <span className="text-sm font-bold">{monthHeading}</span>
                </th>
                {monthDays.map((d) => (
                  <th
                    key={d.day}
                    className={`px-1 py-2 text-center ${showCellTimes ? 'min-w-[44px]' : 'min-w-[32px]'} border-r border-white/10 font-mono text-[11px] ${
                      d.isWeekend || holidaySet.has(d.date) ? 'bg-amber-400/20 text-amber-200' : ''
                    }`}
                  >
                    {d.day}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {employeeRows.map(({ emp, cells, counts, netHoursLabel, attendancePct }) => (
                <React.Fragment key={emp.id}>
                  {/* Row 1: Employee + Colored Day Cells */}
                  <tr className="border-t border-slate-300/60 dark:border-indigo-400/20">
                    <td
                      className={`px-3 py-2 sticky left-0 z-10 border-r ${
                        isLight
                          ? 'bg-white border-slate-200'
                          : 'bg-[#121629] border-indigo-400/20'
                      }`}
                    >
                      <p className="font-bold text-xs">{emp.name}</p>
                      <p className="text-[10px] text-slate-500 truncate max-w-[180px]">
                        {emp.role} • {emp.department}
                      </p>
                    </td>

                    {cells.map((c) => {
                      const meta = c.code ? CODE_META[c.code] : null;
                      const punchTime =
                        showCellTimes && c.log && c.log.clockIn && c.log.clockIn !== '—'
                          ? c.log.clockIn
                          : null;
                      return (
                        <td
                          key={c.date}
                          onClick={() => openCellEditor(emp, c)}
                          title={
                            c.log
                              ? `${emp.name} (${c.date}): ${c.log.status} • In ${c.log.clockIn} – Out ${c.log.clockOut} • Break: ${formatBreakLabel(c.log)} • Net: ${c.log.hours}${c.log.note ? ` • Note: ${c.log.note}` : ''}`
                              : `${emp.name} (${c.date}): ${c.isWeekend ? 'Weekend (Exempted)' : holidaySet.has(c.date) ? 'US Holiday (Exempted)' : 'Click to mark P / AB / PL / L'}`
                          }
                          className={`p-0.5 text-center border-r border-slate-200/60 dark:border-indigo-400/10 ${
                            c.isWeekend || holidaySet.has(c.date) ? 'cursor-default' : 'cursor-pointer'
                          } relative group ${
                            meta ? '' : isLight ? 'bg-slate-50/70' : 'bg-[#0c1020]'
                          }`}
                        >
                          {meta ? (
                            <div
                              className={`${punchTime ? 'h-10 py-0.5' : 'h-8'} rounded flex flex-col items-center justify-center font-bold border transition-transform group-hover:scale-95 ${meta.cellClass}`}
                            >
                              <span className="text-[10px] leading-none">{meta.code}</span>
                              {punchTime && (
                                <span className="text-[8px] font-mono opacity-90 leading-tight mt-0.5">
                                  {punchTime}
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className={`${showCellTimes ? 'h-10' : 'h-8'} rounded flex items-center justify-center text-[10px] text-slate-400 group-hover:bg-indigo-500/15`}>
                              ·
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Row 2: Per-Employee Tally Strip */}
                  <tr
                    className={`border-b-2 text-[10px] ${
                      isLight
                        ? 'bg-slate-50/90 border-slate-300 text-slate-600'
                        : 'bg-[#0e1222] border-indigo-400/25 text-slate-300'
                    }`}
                  >
                    <td
                      className={`px-3 py-1.5 sticky left-0 z-10 border-r font-mono text-[10px] ${
                        isLight
                          ? 'bg-slate-100 border-slate-200 text-indigo-700'
                          : 'bg-[#0e1222] border-indigo-400/20 text-indigo-300'
                      }`}
                    >
                      {emp.id} • {emp.workMode}
                    </td>
                    <td colSpan={monthDays.length} className="px-3 py-1.5">
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                        <span>
                          Present (P): <strong className="text-teal-600 dark:text-teal-400">{counts.P}</strong>
                        </span>
                        <span>
                          Absent (AB): <strong className="text-rose-500">{counts.AB}</strong>
                        </span>
                        <span>
                          Paid Leave (PL):{' '}
                          <strong className="text-blue-600 dark:text-blue-400">{counts.PL}/1</strong>
                        </span>
                        <span>
                          Normal Leave (L):{' '}
                          <strong className="text-orange-600 dark:text-orange-400">{counts.L}</strong>
                        </span>
                        <span>
                          Weekend (WKD):{' '}
                          <strong className="text-slate-600 dark:text-slate-300">{counts.WKD}</strong>
                        </span>
                        <span>
                          US Holiday (H):{' '}
                          <strong className="text-amber-600 dark:text-amber-400">{counts.H}</strong>
                        </span>
                        <span>
                          Net Hrs (ex-1h lunch):{' '}
                          <strong className="font-mono text-indigo-500">{netHoursLabel}</strong>
                        </span>
                        <span className="ml-auto font-bold">
                          Attendance %: <span className="text-indigo-500">{attendancePct}%</span>
                        </span>
                      </div>
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </Card>
      ) : (
        <Card className="overflow-x-auto">
          <div className="px-5 py-3.5 border-b border-indigo-400/15 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">
                Live Attendance Punch Details — {monthLabel}
              </h3>
              <p className="text-[11px] text-slate-500">
                Real Clock-In, Clock-Out, Break, Net Hours, Mode, and Notes stored in Turso Cloud
              </p>
            </div>
            <Badge tone="indigo">{detailedLogs.length} live records</Badge>
          </div>
          {detailedLogs.length === 0 ? (
            <div className="p-10 text-center space-y-2">
              <Clock className="w-8 h-8 text-indigo-400 mx-auto opacity-80" />
              <p className="text-sm font-medium">No attendance entries recorded for {monthLabel} yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Sample placeholder logs have been cleared. Real rows appear here automatically whenever team members Clock In / Clock Out, take Breaks, get Leave approved by an Owner, or when an Owner marks a cell in the Sheet Matrix.
              </p>
            </div>
          ) : (
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-indigo-400/20 text-[10px] uppercase tracking-wider text-slate-500">
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Employee</th>
                  <th className="py-3 px-4">Code</th>
                  <th className="py-3 px-4">Clock In</th>
                  <th className="py-3 px-4">Clock Out</th>
                  <th className="py-3 px-4">Break</th>
                  <th className="py-3 px-4">Net Hours</th>
                  <th className="py-3 px-4">Mode</th>
                  <th className="py-3 px-4">Notes</th>
                  <th className="py-3 px-4 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-indigo-400/10">
                {detailedLogs.map((log) => {
                  const meta = CODE_META[log.code] || CODE_META.P;
                  return (
                    <tr key={log.id} className="hover:bg-indigo-500/5">
                      <td className="py-3 px-4 font-mono">{log.date}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{log.emp.name}</p>
                        <p className="text-[10px] text-slate-500">{log.emp.department}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold ${meta.chipClass}`}
                        >
                          {log.code}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">{log.clockIn || '—'}</td>
                      <td className="py-3 px-4 font-mono">{log.clockOut || '—'}</td>
                      <td className="py-3 px-4 text-slate-500">{formatBreakLabel(log)}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-indigo-500">
                        {log.hours || '—'}
                      </td>
                      <td className="py-3 px-4">{log.mode || '—'}</td>
                      <td className="py-3 px-4 text-slate-500 max-w-xs truncate" title={log.note || ''}>
                        {log.note || '—'}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openCellEditor(log.emp, { date: log.date, log, isWeekend: false })}
                        >
                          <Edit3 className="w-3 h-3" /> Edit
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </Card>
      )}

      {/* Bottom 2-Column Section: Comments + Monthly Statistics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-6 p-5 space-y-3">
          <div className="px-3 py-2 rounded-lg bg-sky-500/15 border border-sky-400/30 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-300 text-center">
            Comments &amp; Leave Policy Notes
          </div>
          <textarea
            rows={6}
            value={comments}
            onChange={(e) => setComments(e.target.value)}
            className={`w-full rounded-xl border p-3 text-xs leading-relaxed outline-none focus:border-indigo-500 ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-800'
                : 'bg-[#0b0f1d] border-indigo-400/20 text-slate-200'
            }`}
          />
        </Card>

        <Card className="lg:col-span-6 overflow-hidden">
          <div className="px-4 py-2.5 bg-sky-500/15 border-b border-sky-400/25 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300 text-center">
            Monthly Statistics ({monthLabel})
          </div>
          <table className="w-full text-xs">
            <tbody className="divide-y divide-slate-200/50 dark:divide-indigo-400/15">
              {[
                { label: 'Total working days this month', val: monthlyStats.workingDaysInMonth, chip: null },
                { label: 'Total employees (Owners excluded)', val: monthlyStats.totalEmployees, chip: null },
                { label: 'Total working days all employees', val: monthlyStats.totalStaffWorkdays, chip: null },
                { label: 'Total Present days', val: monthlyStats.P, chip: CODE_META.P },
                { label: 'Total Absent days (4.55% LOP)', val: monthlyStats.AB, chip: CODE_META.AB },
                { label: 'Total Paid Leave days (max 1/mo, 0% LOP)', val: monthlyStats.PL, chip: CODE_META.PL },
                { label: 'Total Normal Leave days (4.55% LOP)', val: monthlyStats.L, chip: CODE_META.L },
                { label: 'Total Weekend days (Exempted)', val: monthlyStats.WKD, chip: CODE_META.WKD },
                { label: 'Total US Holiday days (Exempted)', val: monthlyStats.H, chip: CODE_META.H },
                { label: 'Overall Attendance Percentage', val: `${monthlyStats.overallPct}%`, chip: null, bold: true },
              ].map((row) => (
                <tr key={row.label} className={row.bold ? 'bg-indigo-500/10 font-bold' : ''}>
                  <td className="px-4 py-2 text-right text-slate-600 dark:text-slate-300">{row.label}</td>
                  <td className="px-4 py-2 text-center font-mono font-bold w-20">{row.val}</td>
                  <td className="w-10 text-center p-1">
                    {row.chip && (
                      <span
                        className={`inline-flex items-center justify-center w-7 h-6 rounded text-[10px] font-bold ${row.chip.chipClass}`}
                      >
                        {row.chip.code}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      </div>

      {/* Owner Cell Edit Modal */}
      <Modal
        open={editModal}
        onClose={() => setEditModal(false)}
        title={`Edit Sheet Entry — ${cellForm.employeeName}`}
        subtitle={`Date: ${cellForm.date} • Paid Leave (PL) quota used in ${selectedMonth}: ${cellForm.plUsedOtherDates} / 1`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveCell} className="space-y-4">
          <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-indigo-500/5 border border-indigo-400/20 text-[11px]">
            <div>
              <span className="text-[10px] text-slate-500 block">Break</span>
              <span className="font-semibold inline-flex items-center gap-1">
                <Coffee className="w-3 h-3 text-amber-500" /> {cellForm.breakLabel}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Net Hours</span>
              <span className="font-mono font-semibold text-indigo-500">{cellForm.hoursLabel}</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-500 block">Mode</span>
              <span className="font-semibold">{cellForm.modeLabel}</span>
            </div>
          </div>

          <SelectField
            label="Attendance Status"
            value={cellForm.status}
            onChange={(e) => setCellForm({ ...cellForm, status: e.target.value })}
            options={[
              { value: 'Present', label: 'Present (P)' },
              { value: 'Absent', label: 'Absent (AB — 4.55% LOP)' },
              {
                value: 'Paid Leave',
                label:
                  cellForm.plUsedOtherDates >= 1
                    ? 'Paid Leave (PL — 1/1 monthly limit reached)'
                    : 'Paid Leave (PL — max 1/month, 0% LOP)',
              },
              { value: 'Leave', label: 'Normal Leave (L — 4.55% LOP)' },
            ]}
          />

          {cellForm.status === 'Present' && (
            <div className="grid grid-cols-2 gap-3">
              <InputField
                label="Clock In (EST)"
                type="time"
                value={cellForm.clockIn}
                onChange={(e) => setCellForm({ ...cellForm, clockIn: e.target.value })}
              />
              <InputField
                label="Clock Out (EST)"
                type="time"
                value={cellForm.clockOut}
                onChange={(e) => setCellForm({ ...cellForm, clockOut: e.target.value })}
              />
            </div>
          )}

          <InputField
            label="Owner Note"
            placeholder="Optional reason or note..."
            value={cellForm.note}
            onChange={(e) => setCellForm({ ...cellForm, note: e.target.value })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditModal(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Sheet Cell'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
