import React, { useMemo } from 'react';
import {
  Users,
  CalendarCheck,
  LifeBuoy,
  Target,
  Check,
  X,
  ArrowRight,
  ReceiptIndianRupee,
  CalendarPlus,
  UserPlus,
  Clock,
  User,
  Sparkles,
  BarChart3,
  PieChart as PieChartIcon,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { getTodayIst } from '../utils/istDate';
import { Card, StatCard, Badge, Button, Avatar } from '../components/UI';
import { DonutChart, BarChart, AreaTrendChart } from '../components/Charts';
import { TodoWidget } from './TodoListModule';

const DEPT_COLORS = [
  'linear-gradient(180deg, #0ea5e9, #0f4c81)',
  'linear-gradient(180deg, #10b981, #047857)',
  'linear-gradient(180deg, #f59e0b, #d97706)',
  'linear-gradient(180deg, #6366f1, #4338ca)',
  'linear-gradient(180deg, #ec4899, #be185d)',
  'linear-gradient(180deg, #14b8a6, #0f766e)',
];

export default function OverviewModule() {
  const {
    currentUser,
    activeRole,
    isAdminOrHr,
    isManager,
    isPrivileged,
    canAccessPrivate,
    canViewTeamRecord,
    employees,
    staffEmployees,
    attendanceLogs,
    leaveRequests,
    holidays,
    tickets,
    objectives,
    navigateTo,
    can,
    notify,
    refreshData,
    clockedInToday,
    clockInTime,
    theme,
  } = useHrms();

  const isDark = theme === 'dark';
  const isEmployeeOnly = !isPrivileged;

  const visibleEmployees = staffEmployees.filter((e) => canViewTeamRecord(e.id));
  const visibleLeaves = leaveRequests.filter((l) => canViewTeamRecord(l.employeeId));
  const pendingLeaves = visibleLeaves.filter((l) => l.status === 'Pending');
  const visibleTickets = tickets.filter((t) => canAccessPrivate(t.requesterId));
  const openTickets = visibleTickets.filter((t) => t.status !== 'Resolved');

  const visibleOkrs = isAdminOrHr
    ? objectives
    : objectives.filter((o) => o.ownerId === currentUser.id || o.department === currentUser.department);
  const avgOkr = Math.round(
    visibleOkrs.reduce((acc, o) => acc + o.progress, 0) / Math.max(visibleOkrs.length, 1)
  );

  const visibleLogs = useMemo(
    () => attendanceLogs.filter((a) => canViewTeamRecord(a.employeeId)),
    [attendanceLogs, canViewTeamRecord]
  );

  const presentToday = visibleLogs.filter(
    (a) => a.date === getTodayIst() && a.status !== 'On Leave' && a.status !== 'Absent'
  ).length;
  const pendingKycCount = staffEmployees.filter((e) => !e.statutory.kycVerified).length;

  // Chart 1: Attendance Status Mix (Donut)
  const attendanceMixData = useMemo(() => {
    const counts = { Present: 0, 'Grace Period': 0, Late: 0, 'On Leave': 0, Absent: 0 };
    visibleLogs.forEach((l) => {
      if (counts[l.status] !== undefined) counts[l.status] += 1;
      else counts.Present += 1;
    });
    return [
      { label: 'Present', value: counts.Present, color: '#10b981' },
      { label: 'Grace (15m)', value: counts['Grace Period'], color: '#0ea5e9' },
      { label: 'Late', value: counts.Late, color: '#f59e0b' },
      { label: 'On Leave', value: counts['On Leave'], color: '#6366f1' },
      { label: 'Absent', value: counts.Absent, color: '#ef4444' },
    ];
  }, [visibleLogs]);

  // Chart 2: Department Headcount (Privileged) OR Personal Leave Allocation (Employee)
  const barChartData = useMemo(() => {
    if (isEmployeeOnly) {
      return [
        { label: 'Casual', value: currentUser.leaveBalance.casual, gradient: DEPT_COLORS[0] },
        { label: 'Sick', value: currentUser.leaveBalance.sick, gradient: DEPT_COLORS[1] },
        { label: 'Earned', value: currentUser.leaveBalance.earned, gradient: DEPT_COLORS[2] },
        { label: 'Comp-Off', value: currentUser.leaveBalance.compOff, gradient: DEPT_COLORS[4] },
      ];
    }
    const map = {};
    visibleEmployees.forEach((e) => {
      map[e.department] = (map[e.department] || 0) + 1;
    });
    return Object.entries(map).map(([dept, count], i) => ({
      label: dept.split(' ')[0],
      value: count,
      gradient: DEPT_COLORS[i % DEPT_COLORS.length],
    }));
  }, [isEmployeeOnly, currentUser, visibleEmployees]);

  // Chart 3: Daily Hours / Attendance Trend across recent dates
  const trendData = useMemo(() => {
    const byDate = {};
    visibleLogs.forEach((l) => {
      if (!byDate[l.date]) byDate[l.date] = { hours: 0, presentCount: 0 };
      if (l.status !== 'Absent' && l.status !== 'On Leave') {
        byDate[l.date].presentCount += 1;
        byDate[l.date].hours += Number(l.hours || 0);
      }
    });
    return Object.keys(byDate)
      .sort()
      .slice(-7)
      .map((date) => ({
        label: date.slice(5),
        value: isEmployeeOnly
          ? Number(byDate[date].hours.toFixed(1))
          : byDate[date].presentCount,
        suffix: isEmployeeOnly ? 'h' : ' active',
      }));
  }, [visibleLogs, isEmployeeOnly]);

  // Chart 4: Ticket Status Mix
  const ticketMixData = useMemo(() => {
    const map = { Open: 0, 'In Progress': 0, 'Pending Approval': 0, Resolved: 0 };
    visibleTickets.forEach((t) => {
      if (map[t.status] !== undefined) map[t.status] += 1;
      else map.Open += 1;
    });
    return [
      { label: 'Open', value: map.Open, color: '#ef4444' },
      { label: 'In Progress', value: map['In Progress'], color: '#f59e0b' },
      { label: 'Pending', value: map['Pending Approval'], color: '#0ea5e9' },
      { label: 'Resolved', value: map.Resolved, color: '#10b981' },
    ];
  }, [visibleTickets]);

  const handleLeaveDecision = async (leaveId, decision) => {
    try {
      await api(`/api/leaves/${leaveId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: decision }),
      });
      await refreshData();
      notify(`Leave ${leaveId} marked ${decision}`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-r from-[#061428] via-[#0d2d57] to-[#1a5296] text-white p-5 sm:p-6 border border-blue-400/25 shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-blue-200">
            <span className="px-2 py-0.5 rounded-full bg-white/15 border border-white/20">{activeRole}</span>
            <span>{getTodayIst()}</span>
            <span>•</span>
            <span>Shift 09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST)</span>
            <span className={`px-2 py-0.5 rounded-full ${clockedInToday ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/30' : 'bg-white/10 text-sky-100'}`}>
              {clockedInToday ? `Clocked In (${clockInTime})` : 'Not Clocked In'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Welcome, {currentUser.name}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrHr && can('directory', 'create') ? (
            <button
              onClick={() => navigateTo('people')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-all hover:-translate-y-[1px] cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Employee
            </button>
          ) : (
            <button
              onClick={() => navigateTo('people')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-all hover:-translate-y-[1px] cursor-pointer"
            >
              <User className="w-3.5 h-3.5" /> My Profile
            </button>
          )}
          <button
            onClick={() => navigateTo('payroll', 'payslips')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/20 transition-all hover:-translate-y-[1px] cursor-pointer"
          >
            <ReceiptIndianRupee className="w-3.5 h-3.5" /> Payslips
          </button>
          <button
            onClick={() => navigateTo('time', 'leaves')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white hover:bg-blue-50 text-[#0a2342] shadow-md transition-all hover:-translate-y-[1px] cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" /> Apply Leave
          </button>
        </div>
      </div>

      {/* 4 Role-Scoped KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdminOrHr ? (
          <StatCard
            label="Team Size"
            value={staffEmployees.length}
            hint={`${pendingKycCount} pending KYC verification`}
            icon={Users}
            tone="terracotta"
            onClick={() => navigateTo('people')}
          />
        ) : isManager ? (
          <StatCard
            label="My Pod Members"
            value={visibleEmployees.length}
            hint="Direct reports & self"
            icon={Users}
            tone="terracotta"
            onClick={() => navigateTo('people')}
          />
        ) : (
          <StatCard
            label="My Profile"
            value={currentUser.id}
            hint={`${currentUser.department} • ${currentUser.workMode}`}
            icon={User}
            tone="terracotta"
            onClick={() => navigateTo('people')}
          />
        )}

        <StatCard
          label={isEmployeeOnly ? 'My Shift Today' : 'Present Today'}
          value={isEmployeeOnly ? (clockedInToday ? 'Clocked In' : 'Off Duty') : `${presentToday}/${visibleEmployees.length}`}
          hint={clockedInToday ? `Active since ${clockInTime} EST` : 'Currently clocked out'}
          icon={CalendarCheck}
          tone="emerald"
          onClick={() => navigateTo('time', 'attendance')}
        />

        <StatCard
          label={isEmployeeOnly ? 'My Open Tickets' : 'Open HR Tickets'}
          value={openTickets.length}
          hint={isEmployeeOnly ? 'Your personal HR/IT requests' : 'Payroll, IT & policy helpdesk'}
          icon={LifeBuoy}
          tone="sky"
          onClick={() => navigateTo('growth', 'tickets')}
        />

        <StatCard
          label={isEmployeeOnly ? 'My Dept OKRs' : 'Q4 OKR Progress'}
          value={`${avgOkr}%`}
          hint={`${visibleOkrs.length} active quarterly goals`}
          icon={Target}
          tone="purple"
          onClick={() => navigateTo('growth', 'okrs')}
        />
      </div>

      {/* Analytics Row 1: Attendance Donut + Department / Leave Bar Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <PieChartIcon className="w-4 h-4 text-indigo-500" />
                {isEmployeeOnly ? 'My Attendance Distribution' : 'Workforce Attendance Mix'}
              </h2>
              <p className="text-xs text-slate-500">Present, 15m grace window, late, leave & absent ratio</p>
            </div>
            <Badge tone="terracotta">{visibleLogs.length} logs</Badge>
          </div>
          <DonutChart
            data={attendanceMixData}
            centerLabel="Logged"
            centerValue={visibleLogs.length}
          />
        </Card>

        <Card className="lg:col-span-6 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-cyan-500" />
                {isEmployeeOnly ? 'My Leave Allocation Breakdown' : 'Headcount by Department'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEmployeeOnly ? 'Available leave quota across categories' : 'Active employees grouped by studio team'}
              </p>
            </div>
            <Badge tone="sky">{isEmployeeOnly ? 'Days Left' : `${visibleEmployees.length} Active`}</Badge>
          </div>
          <BarChart
            data={barChartData}
            formatValue={(v) => (isEmployeeOnly ? `${v}d` : v)}
          />
        </Card>
      </div>

      {/* Analytics Row 2: Daily Trend Graph + HR Ticket Status Donut */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {isEmployeeOnly ? 'My Daily Work Hours Trend' : 'Daily Active Workforce Trend'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEmployeeOnly ? 'Logged daily shift hours over recent workdays' : 'Employees clocked in per day across studio shifts'}
              </p>
            </div>
            <Badge tone="emerald">Live Turso Feed</Badge>
          </div>
          <AreaTrendChart data={trendData} color="#0ea5e9" height={165} />
        </Card>

        <Card className="lg:col-span-5 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {isEmployeeOnly ? 'My Support Tickets' : 'HR Helpdesk Status'}
              </h2>
              <p className="text-xs text-slate-500">Ticket lifecycle distribution</p>
            </div>
            <button
              onClick={() => navigateTo('growth', 'tickets')}
              className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
            >
              View All
            </button>
          </div>
          <DonutChart
            data={ticketMixData}
            centerLabel="Tickets"
            centerValue={visibleTickets.length}
            size={156}
          />
        </Card>
      </div>

      {/* Actionable Feed + Leave Balances & Holidays */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {isEmployeeOnly ? 'My Leave Requests' : 'Pending Leave Approvals'}
              </h2>
              <p className="text-xs text-slate-500">
                {isEmployeeOnly
                  ? 'Status of your personal leave applications'
                  : 'Approving deducts balance & logs On Leave automatically'}
              </p>
            </div>
            <button
              onClick={() => navigateTo('time', 'attendance')}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Open Time &amp; Leave <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isEmployeeOnly ? visibleLeaves : pendingLeaves).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {isEmployeeOnly ? 'You have no leave requests logged.' : 'No pending leave requests right now.'}
            </p>
          ) : (
            <div className="space-y-3">
              {(isEmployeeOnly ? visibleLeaves : pendingLeaves).map((req) => {
                const emp = employees.find((e) => e.id === req.employeeId);
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-150 hover:-translate-y-0.5 ${
                      isDark
                        ? 'bg-[#081528] border-[#1c3963] hover:border-blue-400/50'
                        : 'bg-blue-50/55 border-blue-100 hover:bg-white hover:border-blue-300 shadow-2xs'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={emp?.name} color={emp?.avatarColor} src={emp?.profileImage} size="sm" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{emp?.name}</span>
                          <Badge tone="amber">{req.type}</Badge>
                          <span className="text-xs text-slate-500">
                            {req.from} → {req.to} ({req.days}d)
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{req.reason}</p>
                      </div>
                    </div>

                    {req.status === 'Pending' && can('attendance', 'approve') && req.employeeId !== currentUser.id ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button size="sm" variant="success" onClick={() => handleLeaveDecision(req.id, 'Approved')}>
                          <Check className="w-3.5 h-3.5" /> Approve
                        </Button>
                        <Button size="sm" variant="danger" onClick={() => handleLeaveDecision(req.id, 'Rejected')}>
                          <X className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    ) : (
                      <Badge tone={req.status === 'Approved' ? 'emerald' : req.status === 'Rejected' ? 'rose' : 'amber'}>
                        {req.status}
                      </Badge>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Your Leave Balance</h2>
              <Badge tone="terracotta">{currentUser.id}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Casual', val: currentUser.leaveBalance.casual, accent: 'border-l-4 border-l-sky-500' },
                { label: 'Sick', val: currentUser.leaveBalance.sick, accent: 'border-l-4 border-l-emerald-500' },
                { label: 'Earned', val: currentUser.leaveBalance.earned, accent: 'border-l-4 border-l-amber-500' },
                { label: 'Comp-Off', val: currentUser.leaveBalance.compOff, accent: 'border-l-4 border-l-indigo-500' },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`p-3 rounded-xl border ${b.accent} transition-all duration-150 hover:-translate-y-0.5 ${
                    isDark
                      ? 'bg-[#081528] border-[#1c3963] hover:border-blue-400/50'
                      : 'bg-blue-50/55 border-blue-100 hover:bg-white hover:border-blue-300'
                  }`}
                >
                  <p className={`text-[11px] ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>{b.label}</p>
                  <p className="text-xl font-bold mt-0.5">
                    {b.val} <span className={`text-xs font-normal ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>days</span>
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <h2 className="text-base font-semibold">Upcoming Studio Holidays</h2>
              </div>
              <button
                onClick={() => navigateTo('holidays')}
                className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
              >
                Calendar
              </button>
            </div>
            <div className="space-y-2.5">
              {holidays.slice(0, 4).map((h) => (
                <div key={h.id || h.date} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium">{h.name}</p>
                    <p className="text-[11px] text-slate-500">{h.type}</p>
                  </div>
                  <Badge tone={h.type === 'Declared Holiday' ? 'purple' : 'sky'}>{h.date}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Personal To-Do List for everyone except Owner */}
      <TodoWidget compact />
    </div>
  );
}
