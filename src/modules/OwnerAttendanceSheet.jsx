import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Printer,
  Lock,
  Utensils,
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
    code: 'H',
    label: 'WEEKEND / US HOLIDAY',
    sub: 'Exempted Off Day',
    cellClass: 'bg-amber-400 text-slate-950 border-amber-500/40',
    chipClass: 'bg-amber-400 text-slate-950',
    boxClass: 'bg-amber-50 border-amber-200 text-amber-900',
  },
];

const CODE_META = Object.fromEntries(LEGEND_CODES.map((c) => [c.code, c]));

function mapLogToSheetCode(log, isWeekendOrHoliday) {
  if (isWeekendOrHoliday && (!log || ['Absent', 'Leave', 'Normal Leave', 'Unpaid Leave', 'Paid Leave', 'On Leave'].includes(log.status))) {
    return 'H';
  }
  if (log) {
    if (log.status === 'Absent') return 'AB';
    if (log.status === 'Paid Leave') return 'PL';
    if (['Leave', 'Normal Leave', 'Unpaid Leave', 'On Leave'].includes(log.status)) return 'L';
    return 'P'; // Present, Present (Grace), Late, Regularized, WFH
  }
  if (isWeekendOrHoliday) return 'H';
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

function downloadOwnerSheetCsv(monthLabel, monthDays, rows) {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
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
    'Weekend / Holiday (H)',
    'Net Hours (ex-1h Lunch)',
    'Attendance %',
  ];
  const lines = [
    header.map(esc).join(','),
    ...rows.map((r) =>
      [
        r.emp.id,
        r.emp.name,
        r.emp.role,
        r.emp.department,
        ...r.cells.map((c) => c.code || ''),
        r.counts.P,
        r.counts.AB,
        r.counts.PL,
        r.counts.L,
        r.counts.H,
        r.netHoursLabel,
        `${r.attendancePct}%`,
      ]
        .map(esc)
        .join(',')
    ),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `owner-attendance-sheet-${monthLabel.replace(/\s+/g, '-').toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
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
  const [comments, setComments] = useState(
    '• Attendance markers: P (Present), AB (Absent), PL (Paid Leave — max 1/month), L (Normal Leave), H (Weekend / US Holiday).\n• Only Owners decide whether an employee leave is Paid Leave (PL) or Normal Leave (L).\n• Weekends (Sat–Sun) and 1-hour daily lunch break are exempted.\n• Late logins incur 0% salary deduction; AB & L incur 4.55% LOP per day.'
  );
  const [editModal, setEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cellForm, setCellForm] = useState({
    employeeId: '',
    employeeName: '',
    date: '',
    status: 'Present',
    clockIn: '09:20',
    clockOut: '18:20',
    note: '',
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
      const counts = { P: 0, AB: 0, PL: 0, L: 0, H: 0 };
      let netMins = 0;

      const cells = monthDays.map((d) => {
        const log = logLookup[`${emp.id}_${d.date}`];
        const isOff = d.isWeekend || holidaySet.has(d.date);
        const code = mapLogToSheetCode(log, isOff);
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
        acc.H += r.counts.H;
        return acc;
      },
      { P: 0, AB: 0, PL: 0, L: 0, H: 0 }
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
      clockIn: log?.clockIn && log.clockIn !== '—' ? log.clockIn : '09:20',
      clockOut: log?.clockOut && log.clockOut !== '—' ? log.clockOut : '18:20',
      note: log?.note || '',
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

  const monthHeading = monthLabel.toUpperCase();

  return (
    <div className="space-y-5">
      <SectionHeader
        eyebrow="Owner Governance • Detailed Monthly Sheet"
        title="Employee Attendance Spreadsheet"
        subtitle="Present (P), Absent (AB), Paid Leave (PL — 1/mo), Normal Leave (L) • Weekends & 1h lunch exempted • Owners excluded"
        actions={
          <div className="flex flex-wrap items-center gap-2 no-print">
            <Badge tone="amber">Weekends Exempted</Badge>
            <Badge tone="emerald">
              <Utensils className="w-3 h-3" /> 1h Lunch Exempted
            </Badge>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => downloadOwnerSheetCsv(monthLabel, monthDays, employeeRows)}
            >
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print
            </Button>
          </div>
        }
      />

      {/* Top Metadata Strip + Legend */}
      <Card className="p-5 space-y-4">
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

      {/* Main Banded Spreadsheet Table (Days 1..31) */}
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
                  className={`px-1 py-2 text-center min-w-[32px] border-r border-white/10 font-mono text-[11px] ${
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
                    return (
                      <td
                        key={c.date}
                        onClick={() => openCellEditor(emp, c)}
                        title={
                          c.log
                            ? `${emp.name} (${c.date}): ${c.log.status} • ${c.log.clockIn}–${c.log.clockOut} (${c.log.hours})`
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
                            className={`h-8 rounded flex items-center justify-center font-bold text-[10px] border transition-transform group-hover:scale-95 ${meta.cellClass}`}
                          >
                            {meta.code}
                          </div>
                        ) : (
                          <div className="h-8 rounded flex items-center justify-center text-[10px] text-slate-400 group-hover:bg-indigo-500/15">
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
                        Wknd/Holiday (H):{' '}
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
                { label: 'Total Weekend / US Holiday days', val: monthlyStats.H, chip: CODE_META.H },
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
                label="Clock In (IST)"
                type="time"
                value={cellForm.clockIn}
                onChange={(e) => setCellForm({ ...cellForm, clockIn: e.target.value })}
              />
              <InputField
                label="Clock Out (IST)"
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
