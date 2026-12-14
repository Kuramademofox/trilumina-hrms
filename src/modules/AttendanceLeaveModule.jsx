import React, { useState, useMemo } from 'react';
import {
  CalendarPlus,
  Clock,
  Check,
  X,
  CalendarDays,
  AlertTriangle,
  Plus,
  Edit3,
  Trash2,
  UserX,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Avatar,
  Modal,
  InputField,
  SelectField,
} from '../components/UI';
import { DonutChart, BarChart } from '../components/Charts';
import AttendancePeriodView, { getWeekDates, summarizeLogs } from './AttendancePeriodView';
import OwnerAttendanceSheet from './OwnerAttendanceSheet';
import { getTodayIst, getCurrentMonthIsoIst, addDaysIso, isWeekendIso, countWorkingDaysIso } from '../utils/istDate';

const LOG_FILTERS = ['All', 'Present', 'Absent', 'Paid Leave', 'Leave', 'Present (Grace)', 'Late'];

export default function AttendanceLeaveModule() {
  const {
    currentUser,
    isOwner,
    isManager,
    isAdminOrHr,
    isPrivileged,
    canApproveLeaves,
    canApproveEarlyLogout,
    canViewTeamRecord,
    employees,
    staffEmployees,
    attendanceLogs,
    leaveRequests,
    earlyLogoutRequests,
    holidays,
    can,
    notify,
    refreshData,
    clockedInToday,
    clockInTime,
    todayShiftLog,
    onBreakToday,
    breakStartedAt,
    breakMinutesToday,
    clockAction,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const visibleLogs = attendanceLogs.filter((l) => canViewTeamRecord(l.employeeId));
  const visibleLeaves = leaveRequests.filter((l) => canViewTeamRecord(l.employeeId));
  const visibleEarlyLogouts = earlyLogoutRequests.filter((r) => canViewTeamRecord(r.employeeId));
  const visibleEmployees = staffEmployees.filter((e) => canViewTeamRecord(e.id));

  const todayIst = getTodayIst();
  const [tab, setTab] = useState('attendance');
  const [statusFilter, setStatusFilter] = useState('All');
  const [logRange, setLogRange] = useState('all'); // 'all' | 'daily' | 'weekly' | 'monthly'
  const [logDate, setLogDate] = useState(todayIst);
  const [logMonth, setLogMonth] = useState(getCurrentMonthIsoIst);
  const [logEmpId, setLogEmpId] = useState('ALL');
  const [leaveModal, setLeaveModal] = useState(false);
  const [regModal, setRegModal] = useState(false);
  const [markModal, setMarkModal] = useState(false);
  const [holidayModal, setHolidayModal] = useState(false);
  const [editingHolidayId, setEditingHolidayId] = useState(null);
  const [earlyModal, setEarlyModal] = useState(false);
  const [earlyForm, setEarlyForm] = useState({ requestedTime: '02:00', reason: '', shiftDate: '' });
  const [earlyDeductMap, setEarlyDeductMap] = useState({});

  const [leaveForm, setLeaveForm] = useState({
    type: 'Casual Leave',
    from: addDaysIso(todayIst, 5),
    to: addDaysIso(todayIst, 6),
    reason: '',
  });

  const [regForm, setRegForm] = useState({
    employeeId: visibleEmployees[0]?.id || currentUser.id,
    date: todayIst,
    clockIn: '09:00',
    clockOut: '18:00',
    note: '',
  });

  const [markForm, setMarkForm] = useState({
    employeeId: visibleEmployees[0]?.id || currentUser.id,
    date: todayIst,
    status: 'Absent',
    note: '',
  });

  const [holidayForm, setHolidayForm] = useState({
    date: addDaysIso(todayIst, 14),
    name: '',
    type: 'Declared Holiday',
  });

  const filteredLogs = useMemo(() => {
    const weekSet =
      logRange === 'weekly' ? new Set(getWeekDates(logDate).map((d) => d.date)) : null;
    return visibleLogs.filter((l) => {
      if (statusFilter !== 'All' && l.status !== statusFilter) return false;
      if (isPrivileged && logEmpId !== 'ALL' && l.employeeId !== logEmpId) return false;
      if (logRange === 'daily') return l.date === logDate;
      if (logRange === 'weekly') return weekSet.has(l.date);
      if (logRange === 'monthly') return String(l.date).startsWith(logMonth);
      return true;
    });
  }, [visibleLogs, statusFilter, logRange, logDate, logMonth, logEmpId, isPrivileged]);

  const filteredSummary = useMemo(() => summarizeLogs(filteredLogs), [filteredLogs]);

  const holidaySet = useMemo(() => new Set((holidays || []).map((h) => h.date)), [holidays]);

  const employeeSummary = useMemo(() => {
    return visibleEmployees.map((emp) => {
      const logs = visibleLogs.filter((l) => l.employeeId === emp.id);
      const present = logs.filter((l) => l.status === 'Present' || l.status === 'Regularized' || l.status === 'WFH').length;
      const grace = logs.filter((l) => l.status === 'Present (Grace)').length;
      const late = logs.filter((l) => l.status === 'Late').length;
      const onLeave = logs.filter((l) => ['On Leave', 'Paid Leave', 'Leave', 'Normal Leave'].includes(l.status)).length;
      const absent = logs.filter((l) => l.status === 'Absent' && !isWeekendIso(l.date) && !holidaySet.has(l.date)).length;
      return { emp, present, grace, late, onLeave, absent, total: logs.length };
    });
  }, [visibleEmployees, visibleLogs, holidaySet]);

  const totalAbsentCount = visibleLogs.filter((l) => l.status === 'Absent' && !isWeekendIso(l.date) && !holidaySet.has(l.date)).length;

  const handleApplyLeave = async (e) => {
    e.preventDefault();
    const diffDays = countWorkingDaysIso(leaveForm.from, leaveForm.to, holidaySet);
    if (diffDays <= 0) {
      notify('Selected dates fall only on exempted weekends (Sat/Sun) or public holidays', 'error');
      return;
    }
    try {
      const res = await api('/api/leaves', {
        method: 'POST',
        body: JSON.stringify({ ...leaveForm, days: diffDays }),
      });
      await refreshData();
      notify(`Leave request ${res.id} submitted (${diffDays} working day(s), weekends & holidays exempted)`);
      setLeaveModal(false);
      setLeaveForm({ type: 'Casual Leave', from: '2026-12-16', to: '2026-12-17', reason: '' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleLeaveAction = async (id, status, leaveCategory = 'Leave') => {
    try {
      const res = await api(`/api/leaves/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, leaveCategory }),
      });
      await refreshData();
      notify(`Leave request ${id} → ${res.status || status}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openRegularizeModal = () => {
    setRegForm({
      employeeId: isOwner ? visibleEmployees[0]?.id || currentUser.id : currentUser.id,
      date: todayIst,
      clockIn: '09:00',
      clockOut: '18:00',
      note: '',
    });
    setRegModal(true);
  };

  const handleRegularize = async (e) => {
    e.preventDefault();
    try {
      const payload = isOwner
        ? regForm
        : {
            date: todayIst,
            clockIn: '09:00',
            clockOut: '18:00',
            note: regForm.note,
          };
      await api('/api/attendance/regularize', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await refreshData();
      notify(`Attendance regularized for ${payload.date}`);
      setRegModal(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleMarkAttendance = async (e) => {
    e.preventDefault();
    try {
      await api('/api/attendance/mark', {
        method: 'POST',
        body: JSON.stringify(markForm),
      });
      await refreshData();
      notify(`Marked ${markForm.status} for ${markForm.employeeId} on ${markForm.date}`);
      setMarkModal(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const openAddHoliday = () => {
    setEditingHolidayId(null);
    setHolidayForm({ date: '2026-12-26', name: '', type: 'Declared Holiday' });
    setHolidayModal(true);
  };

  const openEditHoliday = (h) => {
    setEditingHolidayId(h.id);
    setHolidayForm({ date: h.date, name: h.name, type: h.type });
    setHolidayModal(true);
  };

  const handleSaveHoliday = async (e) => {
    e.preventDefault();
    if (!holidayForm.name.trim()) return;
    try {
      if (editingHolidayId) {
        await api(`/api/holidays/${editingHolidayId}`, {
          method: 'PUT',
          body: JSON.stringify(holidayForm),
        });
        notify(`Updated holiday "${holidayForm.name}"`);
      } else {
        await api('/api/holidays', {
          method: 'POST',
          body: JSON.stringify(holidayForm),
        });
        notify(`Declared holiday "${holidayForm.name}"`);
      }
      await refreshData();
      setHolidayModal(false);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleDeleteHoliday = async (h) => {
    try {
      await api(`/api/holidays/${h.id}`, { method: 'DELETE' });
      await refreshData();
      notify(`Removed holiday "${h.name}"`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleClockAction = async (action) => {
    try {
      await clockAction(action);
    } catch (err) {
      if (action === 'out' && err.data?.requiresEarlyLogoutApproval) {
        setEarlyForm({
          requestedTime: err.data.currentTime || '02:00',
          shiftDate: err.data.shiftDate || todayShiftLog?.date || todayIst,
          reason: '',
        });
        setEarlyModal(true);
      }
      notify(err.message, 'error');
    }
  };

  const handleEarlyLogoutSubmit = async (e) => {
    e.preventDefault();
    if (!earlyForm.reason.trim()) return;
    try {
      await api('/api/early-logout-requests', {
        method: 'POST',
        body: JSON.stringify({
          ...earlyForm,
          shiftDate: earlyForm.shiftDate || todayShiftLog?.date || todayIst,
        }),
      });
      await refreshData();
      notify('Early logout request submitted to Manager / Owner (salary deduction applies upon approval)');
      setEarlyModal(false);
      setEarlyForm({ requestedTime: '02:00', reason: '', shiftDate: '' });
      setTab('earlylogout');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleEarlyLogoutAction = async (reqId, status, deductionPct = 4.55) => {
    try {
      await api(`/api/early-logout-requests/${reqId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, deductionPct: Number(deductionPct) }),
      });
      await refreshData();
      notify(
        status === 'Approved'
          ? `Approved early logout (-${Number(deductionPct).toFixed(2)}% salary LOP deduction)`
          : 'Rejected early logout request'
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const shiftCompletedToday = Boolean(todayShiftLog && todayShiftLog.clockOut && todayShiftLog.clockOut !== '—');

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Time, Absence & Holidays"
        title="Attendance, Absenteeism & Holidays"
        subtitle="Shift: 09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST) • 15m grace (≤ 09:15 AM EST), 1h lunch, weekends & holidays exempted • Early logout needs Manager/Owner approval"
        actions={
          <>
            {isPrivileged && (
              <Button variant="secondary" onClick={() => setMarkModal(true)}>
                <UserX className="w-4 h-4" /> Mark Absent / Status
              </Button>
            )}
            <Button variant="secondary" onClick={openRegularizeModal}>
              <AlertTriangle className="w-4 h-4" /> Regularize Punch
            </Button>
            <Button onClick={() => setLeaveModal(true)}>
              <CalendarPlus className="w-4 h-4" /> Apply for Leave
            </Button>
          </>
        }
      />

      {/* Shift Widget + Leave Wallet */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <Card className="p-5 lg:col-span-2 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs text-zinc-500 uppercase tracking-wider font-semibold">
                Today’s Shift • {todayIst}
              </p>
              <h3 className="text-xl font-bold mt-1">
                {onBreakToday
                  ? `On Break since ${breakStartedAt} EST`
                  : clockedInToday
                  ? `Active since ${clockInTime} EST`
                  : shiftCompletedToday
                  ? `${todayShiftLog.clockIn} – ${todayShiftLog.clockOut} EST`
                  : 'Not Clocked In'}
              </h3>
              <p className="text-xs text-zinc-400 mt-1">
                Shift: 09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST) • <strong>15m Grace (≤ 09:15 AM EST)</strong> • <strong>No Check-In = Leave (L)</strong>
              </p>
            </div>
            <Clock className="w-6 h-6 text-indigo-500" />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {clockedInToday ? (
              <>
                {onBreakToday ? (
                  <Button onClick={() => handleClockAction('break_end')} variant="success" size="sm">
                    Resume Work
                  </Button>
                ) : (
                  <Button onClick={() => handleClockAction('break_start')} variant="secondary" size="sm">
                    Take Break
                  </Button>
                )}
                <Button onClick={() => handleClockAction('out')} variant="danger" size="sm">
                  Clock Out
                </Button>
                <Button
                  onClick={() => {
                    setEarlyForm({
                      requestedTime: '02:00',
                      shiftDate: todayShiftLog?.date || todayIst,
                      reason: '',
                    });
                    setEarlyModal(true);
                  }}
                  variant="secondary"
                  size="sm"
                >
                  Request Early Logout
                </Button>
              </>
            ) : (
              <Button onClick={() => handleClockAction('in')} variant="success" size="sm">
                Clock In Now
              </Button>
            )}
            <Badge tone={onBreakToday ? 'amber' : clockedInToday ? 'emerald' : shiftCompletedToday ? 'sky' : 'neutral'}>
              {onBreakToday
                ? `On Break (${breakMinutesToday}m prior)`
                : clockedInToday
                ? 'Shift Running'
                : shiftCompletedToday
                ? `Last: ${todayShiftLog.clockIn}–${todayShiftLog.clockOut} (${todayShiftLog.hours})`
                : 'Off Duty'}
            </Badge>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-3">
          <p className="text-xs text-zinc-500 uppercase tracking-wider font-semibold mb-3">
            Your Leave Balances ({currentUser.name})
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { name: 'Casual Leave', count: currentUser.leaveBalance.casual, total: 12 },
              { name: 'Sick Leave', count: currentUser.leaveBalance.sick, total: 10 },
              { name: 'Earned Leave', count: currentUser.leaveBalance.earned, total: 20 },
              { name: 'Comp-Off', count: currentUser.leaveBalance.compOff, total: 5 },
            ].map((b) => (
              <div
                key={b.name}
                className={`p-3 rounded-xl border ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'}`}
              >
                <p className="text-[11px] text-zinc-500">{b.name}</p>
                <p className="text-2xl font-bold mt-1">
                  {b.count}
                  <span className="text-xs font-normal text-zinc-500">/{b.total}</span>
                </p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200/60 dark:border-slate-800/60 pb-3">
        {[
          { id: 'attendance', label: 'Daily Attendance Log' },
          { id: 'period', label: 'Weekly & Monthly Tracking' },
          ...(isOwner ? [{ id: 'ownersheet', label: 'Owner Attendance Sheet' }] : []),
          { id: 'absent', label: `Absent & Attendance Summary (${totalAbsentCount} Absent)` },
          { id: 'leaves', label: `Leave Requests (${visibleLeaves.length})` },
          { id: 'earlylogout', label: `Early Logout Requests (${visibleEarlyLogouts.length})` },
          { id: 'holidays', label: `Holidays & Declared (${holidays.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
              tab === t.id
                ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#22333b] shadow-2xs'
                : isLight
                ? 'bg-[#ebe7de] border border-[#c6c0b2] text-[#45484c] hover:bg-[#e1dcd1]'
                : 'bg-[#202328] border border-[#343840] text-[#9ca1a7] hover:text-[#e2e4e8]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Daily / Weekly / Monthly Attendance Log with Filters */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {LOG_FILTERS.map((f) => (
                <button
                  key={f}
                  onClick={() => setStatusFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer border transition-all ${
                    statusFilter === f
                      ? 'bg-indigo-600 border-indigo-600 text-white'
                      : isLight
                      ? 'bg-white border-slate-200 text-slate-600 hover:bg-indigo-50'
                      : 'bg-[#141519] border-[#25272e] text-slate-400'
                  }`}
                >
                  {f}
                  {f === 'Absent' && totalAbsentCount > 0 ? ` (${totalAbsentCount})` : ''}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                className={`inline-flex p-0.5 rounded-xl border ${
                  isLight ? 'bg-slate-100 border-slate-200' : 'bg-[#141519] border-[#25272e]'
                }`}
              >
                {[
                  { id: 'all', label: 'All' },
                  { id: 'daily', label: 'Daily' },
                  { id: 'weekly', label: 'Weekly' },
                  { id: 'monthly', label: 'Monthly' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setLogRange(r.id)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
                      logRange === r.id
                        ? 'bg-indigo-600 text-white'
                        : isLight
                        ? 'text-slate-600 hover:text-slate-900'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              {(logRange === 'daily' || logRange === 'weekly') && (
                <input
                  type="date"
                  value={logDate}
                  onChange={(e) => e.target.value && setLogDate(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-800'
                      : 'bg-[#141519] border-[#25272e] text-slate-100'
                  }`}
                />
              )}

              {logRange === 'monthly' && (
                <input
                  type="month"
                  value={logMonth}
                  onChange={(e) => e.target.value && setLogMonth(e.target.value)}
                  className={`px-2.5 py-1.5 rounded-xl border text-xs font-medium ${
                    isLight
                      ? 'bg-white border-slate-200 text-slate-800'
                      : 'bg-[#141519] border-[#25272e] text-slate-100'
                  }`}
                />
              )}

              {isPrivileged && (
                <SelectField
                  value={logEmpId}
                  onChange={(e) => setLogEmpId(e.target.value)}
                  options={[
                    { value: 'ALL', label: 'All Staff' },
                    ...visibleEmployees.map((e) => ({ value: e.id, label: e.name })),
                  ]}
                  className="min-w-[150px]"
                />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-xl border border-indigo-200/50 bg-indigo-500/5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <span><strong>{filteredSummary.total}</strong> entries</span>
              <span>Hours: <strong className="text-emerald-500 font-mono">{filteredSummary.hoursLabel}</strong></span>
              <span>On-Time/Grace: <strong className="text-sky-500">{filteredSummary.present + filteredSummary.grace}</strong></span>
              <span>Late: <strong className="text-amber-500">{filteredSummary.late}</strong></span>
              <span>Absent: <strong className="text-rose-500">{filteredSummary.absent}</strong></span>
            </div>
            <button
              type="button"
              onClick={() => setTab('period')}
              className="text-indigo-500 font-semibold hover:underline cursor-pointer"
            >
              Open Weekly & Monthly Calendar Matrix →
            </button>
          </div>

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Clock In</th>
                  <th className="px-4 py-3">Clock Out</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {filteredLogs.map((log) => {
                  const emp = employees.find((e) => e.id === log.employeeId);
                  return (
                    <tr key={log.id} className="hover:bg-[#ea580c]/5">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={emp?.name} color={emp?.avatarColor} src={emp?.profileImage} size="sm" />
                          <span className="font-medium">{emp?.name || log.employeeId}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-mono">{log.date}</td>
                      <td className="px-4 py-3 font-mono">{log.clockIn}</td>
                      <td className="px-4 py-3 font-mono">{log.clockOut}</td>
                      <td className="px-4 py-3">{log.hours}</td>
                      <td className="px-4 py-3">{log.mode}</td>
                      <td className="px-4 py-3">
                        <Badge
                          tone={
                            log.status === 'Present'
                              ? 'emerald'
                              : log.status === 'Present (Grace)' || log.status === 'Paid Leave'
                              ? 'sky'
                              : log.status === 'Late' || log.status === 'Leave'
                              ? 'amber'
                              : log.status === 'Absent'
                              ? 'rose'
                              : 'purple'
                          }
                        >
                          {log.status === 'Paid Leave' ? 'Paid Leave (PL)' : log.status === 'Leave' ? 'Normal Leave (L)' : log.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-zinc-400">{log.note || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* Tab 1B: Weekly & Monthly Matrix / Calendar Detail */}
      {tab === 'period' && (
        <AttendancePeriodView
          visibleLogs={visibleLogs}
          visibleEmployees={visibleEmployees}
          onQuickMark={(employeeId, date, status) => {
            setMarkForm({ employeeId, date, status, note: '' });
            setMarkModal(true);
          }}
        />
      )}

      {/* Owner-Only Detailed Spreadsheet */}
      {tab === 'ownersheet' && isOwner && <OwnerAttendanceSheet />}

      {/* Tab 2: Absent & Attendance Summary per Employee */}
      {tab === 'absent' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5 p-6 space-y-3">
              <h3 className="text-sm font-semibold">Attendance Status Mix</h3>
              <p className="text-xs text-slate-500">Breakdown of logged workdays across status types</p>
              <DonutChart
                size={156}
                centerLabel="Records"
                centerValue={employeeSummary.reduce(
                  (s, r) => s + r.present + r.grace + r.late + r.onLeave + r.absent,
                  0
                )}
                data={[
                  { label: 'Present', value: employeeSummary.reduce((s, r) => s + r.present, 0), color: '#10b981' },
                  { label: 'Grace (15m)', value: employeeSummary.reduce((s, r) => s + r.grace, 0), color: '#06b6d4' },
                  { label: 'Late', value: employeeSummary.reduce((s, r) => s + r.late, 0), color: '#f59e0b' },
                  { label: 'On Leave', value: employeeSummary.reduce((s, r) => s + r.onLeave, 0), color: '#8b5cf6' },
                  { label: 'Absent', value: employeeSummary.reduce((s, r) => s + r.absent, 0), color: '#f43f5e' },
                ]}
              />
            </Card>
            <Card className="lg:col-span-7 p-6 space-y-3">
              <h3 className="text-sm font-semibold">Absent & Late Days by Employee</h3>
              <p className="text-xs text-slate-500">Combined unexcused absent and late check-ins per person</p>
              <BarChart
                height={155}
                data={employeeSummary.slice(0, 8).map((r) => ({
                  label: r.emp.name.split(' ')[0],
                  value: r.absent + r.late,
                  gradient:
                    r.absent > 0
                      ? 'linear-gradient(135deg, #f43f5e, #ec4899)'
                      : 'linear-gradient(135deg, #f59e0b, #fbbf24)',
                }))}
                formatValue={(v) => `${v}d`}
              />
            </Card>
          </div>

          <Card className="overflow-x-auto">
          <div className="px-6 py-4 border-b border-zinc-800/40 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold">Employee Absent Days & Attendance Breakdown</h3>
              <p className="text-xs text-zinc-500">
                Click &ldquo;Mark Absent / Status&rdquo; above to record an unexcused absent day or filter logs by Absent
              </p>
            </div>
            <Badge tone={totalAbsentCount > 0 ? 'rose' : 'emerald'}>
              {totalAbsentCount} Total Absent Day(s)
            </Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
              <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3 text-center">Present</th>
                <th className="px-4 py-3 text-center">Grace (≤15m)</th>
                <th className="px-4 py-3 text-center">Late</th>
                <th className="px-4 py-3 text-center">On Leave</th>
                <th className="px-4 py-3 text-center">Absent Days</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {employeeSummary.map((row) => (
                <tr key={row.emp.id} className="hover:bg-[#ea580c]/5">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={row.emp.name} color={row.emp.avatarColor} src={row.emp.profileImage} size="sm" />
                      <div>
                        <p className="font-semibold">{row.emp.name}</p>
                        <p className="text-[11px] text-zinc-500">{row.emp.id} • {row.emp.department}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-emerald-500">{row.present}</td>
                  <td className="px-4 py-3 text-center font-semibold text-sky-500">{row.grace}</td>
                  <td className="px-4 py-3 text-center font-semibold text-amber-500">{row.late}</td>
                  <td className="px-4 py-3 text-center font-semibold text-purple-500">{row.onLeave}</td>
                  <td className="px-4 py-3 text-center">
                    <Badge tone={row.absent > 0 ? 'rose' : 'neutral'}>
                      {row.absent} {row.absent === 1 ? 'day' : 'days'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
        </div>
      )}

      {/* Tab 3: Leave Requests */}
      {tab === 'leaves' && (
        <div className="space-y-3">
          {visibleLeaves.map((req) => {
            const emp = employees.find((e) => e.id === req.employeeId);
            return (
              <Card key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <Avatar name={emp?.name} color={emp?.avatarColor} src={emp?.profileImage} size="md" />
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{emp?.name || req.employeeId}</span>
                      <Badge tone="terracotta">{req.type}</Badge>
                      <Badge
                        tone={
                          req.status === 'Approved (PL)'
                            ? 'sky'
                            : req.status === 'Approved (L)' || req.status === 'Approved'
                            ? 'emerald'
                            : req.status === 'Rejected'
                            ? 'rose'
                            : 'amber'
                        }
                      >
                        {req.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      {req.from} to {req.to} • <strong>{req.days} working day(s)</strong> • Applied {req.appliedOn}
                    </p>
                    <p className="text-xs text-zinc-500 mt-1">{req.reason}</p>
                  </div>
                </div>

                {req.status === 'Pending' && req.employeeId !== currentUser.id && (
                  canApproveLeaves ? (
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => handleLeaveAction(req.id, 'Approved', 'Paid Leave')}
                      >
                        <Check className="w-3.5 h-3.5" /> Approve Paid Leave (PL)
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => handleLeaveAction(req.id, 'Approved', 'Leave')}
                      >
                        <Check className="w-3.5 h-3.5" /> Approve Normal Leave (L)
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => handleLeaveAction(req.id, 'Rejected')}>
                        <X className="w-3.5 h-3.5 text-rose-500" /> Reject
                      </Button>
                    </div>
                  ) : (
                    <Badge tone="neutral">Owner decides PL vs L</Badge>
                  )
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Tab 3b: Early Logout Requests (Employee requests; Manager / Owner approves with salary deduction) */}
      {tab === 'earlylogout' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-slate-500">
              Regular shift runs <strong>09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST)</strong>. Logging out before 06:00 PM EST requires Manager or Owner approval and applies a salary deduction.
            </p>
            {clockedInToday && (
              <Button
                size="sm"
                onClick={() => {
                  setEarlyForm({
                    requestedTime: '15:30',
                    shiftDate: todayShiftLog?.date || todayIst,
                    reason: '',
                  });
                  setEarlyModal(true);
                }}
              >
                Request Early Logout
              </Button>
            )}
          </div>
          {visibleEarlyLogouts.length === 0 ? (
            <Card className="p-8 text-center text-xs text-slate-500">
              No early logout requests submitted yet.
            </Card>
          ) : (
            visibleEarlyLogouts.map((req) => {
              const emp = employees.find((e) => e.id === req.employeeId);
              const pctVal = earlyDeductMap[req.id] ?? req.deductionPct ?? 4.55;
              return (
                <Card key={req.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Avatar name={emp?.name} color={emp?.avatarColor} src={emp?.profileImage} size="md" />
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-sm">{emp?.name || req.employeeId}</span>
                        <Badge tone="sky">Shift {req.shiftDate} • Logout {req.requestedTime} EST</Badge>
                        <Badge
                          tone={
                            req.status === 'Approved'
                              ? 'emerald'
                              : req.status === 'Rejected'
                              ? 'rose'
                              : 'amber'
                          }
                        >
                          {req.status}
                          {req.status === 'Approved' ? ` (-${Number(req.deductionPct || 4.55).toFixed(2)}% LOP)` : ''}
                        </Badge>
                      </div>
                      <p className="text-xs text-zinc-500 mt-1">{req.reason}</p>
                      {req.reviewedBy && (
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Reviewed by {req.reviewedBy} at {req.reviewedAt}
                        </p>
                      )}
                    </div>
                  </div>

                  {req.status === 'Pending' && req.employeeId !== currentUser.id && (
                    canApproveEarlyLogout ? (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <select
                          value={String(pctVal)}
                          onChange={(e) => setEarlyDeductMap({ ...earlyDeductMap, [req.id]: Number(e.target.value) })}
                          className={`px-2 py-1.5 rounded-lg border text-xs outline-none ${
                            isLight ? 'bg-white border-slate-200 text-slate-800' : 'bg-[#101425] border-indigo-400/25 text-slate-100'
                          }`}
                        >
                          <option value="4.55">Deduct 4.55% (1 LOP Day)</option>
                          <option value="2.28">Deduct 2.28% (Half Day)</option>
                          <option value="9.10">Deduct 9.10% (2 Days)</option>
                        </select>
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => handleEarlyLogoutAction(req.id, 'Approved', pctVal)}
                        >
                          <Check className="w-3.5 h-3.5" /> Approve &amp; Deduct
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => handleEarlyLogoutAction(req.id, 'Rejected', 0)}>
                          <X className="w-3.5 h-3.5 text-rose-500" /> Reject
                        </Button>
                      </div>
                    ) : (
                      <Badge tone="neutral">Manager / Owner approves</Badge>
                    )
                  )}
                </Card>
              );
            })
          )}
        </div>
      )}

      {/* Tab 4: Holiday Calendar & Declared Holidays */}
      {tab === 'holidays' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              Official studio holidays & management-declared holidays stored in Turso DB
            </p>
            {isAdminOrHr && (
              <Button size="sm" onClick={openAddHoliday}>
                <Plus className="w-3.5 h-3.5" /> Declare / Add Holiday
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {holidays.map((h) => (
              <Card key={h.id} className="p-5 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <CalendarDays className="w-5 h-5 text-[#fb923c]" />
                    <Badge tone={h.type === 'Declared Holiday' ? 'terracotta' : 'neutral'}>{h.date}</Badge>
                  </div>
                  <h4 className="font-semibold text-sm">{h.name}</h4>
                  <p className="text-xs text-zinc-500 mt-1">{h.type}</p>
                  {h.declaredBy && (
                    <p className="text-[10px] text-zinc-400 mt-1">By {h.declaredBy}</p>
                  )}
                </div>

                {isAdminOrHr && (
                  <div className="flex items-center gap-1.5 pt-2 border-t border-stone-200/60">
                    <Button size="sm" variant="secondary" onClick={() => openEditHoliday(h)}>
                      <Edit3 className="w-3 h-3" /> Edit
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => handleDeleteHoliday(h)}>
                      <Trash2 className="w-3 h-3 text-rose-500" />
                    </Button>
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Apply Leave Modal */}
      <Modal
        open={leaveModal}
        onClose={() => setLeaveModal(false)}
        title="Apply for Leave"
        subtitle={`Submitting as ${currentUser.name} (${currentUser.id})`}
      >
        <form onSubmit={handleApplyLeave} className="space-y-4">
          <SelectField
            label="Leave Type"
            value={leaveForm.type}
            onChange={(e) => setLeaveForm({ ...leaveForm, type: e.target.value })}
            options={['Casual Leave', 'Sick Leave', 'Earned Leave', 'Comp-Off', 'Work From Home']}
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="From Date"
              type="date"
              required
              value={leaveForm.from}
              onChange={(e) => setLeaveForm({ ...leaveForm, from: e.target.value })}
            />
            <InputField
              label="To Date"
              type="date"
              required
              value={leaveForm.to}
              onChange={(e) => setLeaveForm({ ...leaveForm, to: e.target.value })}
            />
          </div>
          <InputField
            label="Handover & Reason"
            required
            placeholder="Brief note and backup engineer if applicable..."
            value={leaveForm.reason}
            onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLeaveModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Leave Request</Button>
          </div>
        </form>
      </Modal>

      {/* Regularize Attendance Modal */}
      <Modal
        open={regModal}
        onClose={() => setRegModal(false)}
        title="Regularize Attendance Punch"
        subtitle={
          isOwner
            ? 'Owner controls: adjust employee, date, and shift punch timestamps'
            : 'Submit standard shift regularization (only Owner can change date or time)'
        }
      >
        <form onSubmit={handleRegularize} className="space-y-4">
          {isOwner ? (
            <SelectField
              label="Employee"
              value={regForm.employeeId}
              onChange={(e) => setRegForm({ ...regForm, employeeId: e.target.value })}
              options={staffEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
            />
          ) : (
            <div className="px-3 py-2 rounded-xl text-xs border border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300">
              Date, Clock In, and Clock Out are locked to today’s shift (<strong>{todayIst}</strong> • <strong>09:00 – 18:00 EST</strong>). Only an <strong>Owner</strong> can change date or time.
            </div>
          )}
          <InputField
            label={isOwner ? 'Date' : 'Date (Owner Only)'}
            type="date"
            required
            disabled={!isOwner}
            readOnly={!isOwner}
            value={isOwner ? regForm.date : todayIst}
            onChange={(e) => isOwner && setRegForm({ ...regForm, date: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label={isOwner ? 'Clock In' : 'Clock In (Owner Only)'}
              type="time"
              required
              disabled={!isOwner}
              readOnly={!isOwner}
              value={isOwner ? regForm.clockIn : '09:00'}
              onChange={(e) => isOwner && setRegForm({ ...regForm, clockIn: e.target.value })}
            />
            <InputField
              label={isOwner ? 'Clock Out' : 'Clock Out (Owner Only)'}
              type="time"
              required
              disabled={!isOwner}
              readOnly={!isOwner}
              value={isOwner ? regForm.clockOut : '18:00'}
              onChange={(e) => isOwner && setRegForm({ ...regForm, clockOut: e.target.value })}
            />
          </div>
          <InputField
            label="Reason"
            required
            placeholder="e.g., Missed punch / system issue during shift"
            value={regForm.note}
            onChange={(e) => setRegForm({ ...regForm, note: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setRegModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Log Regularization</Button>
          </div>
        </form>
      </Modal>

      {/* Mark Absent / Attendance Status Modal (Owner / HR / Manager) */}
      <Modal
        open={markModal}
        onClose={() => setMarkModal(false)}
        title="Mark Employee Absent / Attendance"
        subtitle="Record an absent day or manual attendance status in Turso DB"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleMarkAttendance} className="space-y-4">
          <SelectField
            label="Employee"
            value={markForm.employeeId}
            onChange={(e) => setMarkForm({ ...markForm, employeeId: e.target.value })}
            options={visibleEmployees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
          />
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Date"
              type="date"
              required
              value={markForm.date}
              onChange={(e) => setMarkForm({ ...markForm, date: e.target.value })}
            />
            <SelectField
              label="Status"
              value={markForm.status}
              onChange={(e) => setMarkForm({ ...markForm, status: e.target.value })}
              options={[
                { value: 'Absent', label: 'Absent (AB)' },
                { value: 'Present', label: 'Present (P)' },
                { value: 'Paid Leave', label: 'Paid Leave (PL — max 1/mo)' },
                { value: 'Leave', label: 'Normal Leave (L)' },
                { value: 'Present (Grace)', label: 'Present (Grace)' },
                { value: 'Late', label: 'Late' },
              ]}
            />
          </div>
          <InputField
            label="Note"
            placeholder="e.g., Unplanned absence without notice"
            value={markForm.note}
            onChange={(e) => setMarkForm({ ...markForm, note: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMarkModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Attendance Entry</Button>
          </div>
        </form>
      </Modal>

      {/* Declare / Edit Holiday Modal (Owner / HR) */}
      <Modal
        open={holidayModal}
        onClose={() => setHolidayModal(false)}
        title={editingHolidayId ? 'Update Holiday' : 'Declare / Add New Holiday'}
        subtitle="Saved to Turso DB and immediately visible to all Trilumina employees"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveHoliday} className="space-y-4">
          <InputField
            label="Holiday Name"
            required
            placeholder="e.g., Founder’s Day / Special Declared Holiday"
            value={holidayForm.name}
            onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
          />
          <InputField
            label="Date"
            type="date"
            required
            value={holidayForm.date}
            onChange={(e) => setHolidayForm({ ...holidayForm, date: e.target.value })}
          />
          <SelectField
            label="Holiday Type"
            value={holidayForm.type}
            onChange={(e) => setHolidayForm({ ...holidayForm, type: e.target.value })}
            options={[
              'US Federal Holiday',
              'Declared Holiday',
              'Company Holiday',
            ]}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setHolidayModal(false)}>
              Cancel
            </Button>
            <Button type="submit">{editingHolidayId ? 'Update Holiday' : 'Declare Holiday'}</Button>
          </div>
        </form>
      </Modal>

      {/* Early Logout Request Modal */}
      <Modal
        open={earlyModal}
        onClose={() => setEarlyModal(false)}
        title="Request Early Logout"
        subtitle="Shift is 09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST) • Manager or Owner approval required & triggers salary deduction"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEarlyLogoutSubmit} className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-600 dark:text-amber-300">
            Approved early logout deducts salary LOP (<strong>4.55% default</strong> or Manager/Owner selected rate) in monthly payroll.
          </div>
          <InputField
            label="Shift Date"
            type="date"
            required
            value={earlyForm.shiftDate || todayShiftLog?.date || todayIst}
            onChange={(e) => setEarlyForm({ ...earlyForm, shiftDate: e.target.value })}
          />
          <InputField
            label="Requested Logout Time (EST)"
            type="time"
            required
            value={earlyForm.requestedTime}
            onChange={(e) => setEarlyForm({ ...earlyForm, requestedTime: e.target.value })}
          />
          <InputField
            label="Reason"
            required
            placeholder="Reason for leaving before 06:00 PM EST..."
            value={earlyForm.reason}
            onChange={(e) => setEarlyForm({ ...earlyForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEarlyModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit to Manager / Owner</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
