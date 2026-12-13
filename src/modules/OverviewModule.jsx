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
  '#2c4940',
  '#4f6b5e',
  '#8a6b3e',
  '#734444',
  '#5a554c',
  '#3e5760',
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
      { label: 'Present', value: counts.Present, color: '#4d6b57' },
      { label: 'Grace (15m)', value: counts['Grace Period'], color: '#4d6575' },
      { label: 'Late', value: counts.Late, color: '#8a6f3d' },
      { label: 'On Leave', value: counts['On Leave'], color: '#6b6078' },
      { label: 'Absent', value: counts.Absent, color: '#7c4444' },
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
      { label: 'Open', value: map.Open, color: '#7c4444' },
      { label: 'In Progress', value: map['In Progress'], color: '#8a6b3e' },
      { label: 'Pending', value: map['Pending Approval'], color: '#3e5760' },
      { label: 'Resolved', value: map.Resolved, color: '#2c4940' },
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
      <div className="rounded-lg bg-gradient-to-r from-[#233831] to-[#1a2924] text-[#f3efe7] p-5 sm:p-6 border border-[#314a41] shadow-[0_12px_28px_-10px_rgba(24,20,16,0.35),inset_0_1px_0_rgba(255,255,255,0.08)] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#b4c4bc]">
            {getTodayIst()} • Shift 19:30 – 04:30 IST • {activeRole}
          </p>
          <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-white mt-0.5">
            {currentUser.name} — Workspace Overview
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdminOrHr && can('directory', 'create') ? (
            <button
              onClick={() => navigateTo('people')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white/10 hover:bg-white/20 text-[#f3efe7] border border-white/15 transition-all hover:-translate-y-[1px] cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" /> Add Employee
            </button>
          ) : (
            <button
              onClick={() => navigateTo('people')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white/10 hover:bg-white/20 text-[#f3efe7] border border-white/15 transition-all hover:-translate-y-[1px] cursor-pointer"
            >
              <User className="w-3.5 h-3.5" /> My Profile
            </button>
          )}
          <button
            onClick={() => navigateTo('payroll', 'payslips')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-white/10 hover:bg-white/20 text-[#f3efe7] border border-white/15 transition-all hover:-translate-y-[1px] cursor-pointer"
          >
            <ReceiptIndianRupee className="w-3.5 h-3.5" /> Payslips
          </button>
          <button
            onClick={() => navigateTo('time', 'leaves')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#f1eee8] hover:bg-[#e7e2d8] text-[#1f302b] border border-[#d3cbbd] shadow-xs transition-all hover:-translate-y-[1px] cursor-pointer"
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
          hint={clockedInToday ? `Active since ${clockInTime} IST` : 'Currently clocked out'}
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
          <AreaTrendChart data={trendData} color="#465b68" height={165} />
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
              className="text-xs font-semibold text-[#2c4940] dark:text-[#8eb5a7] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Open Time &amp; Leave <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isEmployeeOnly ? visibleLeaves : pendingLeaves).length === 0 ? (
            <p className="py-8 text-center text-xs text-[#5c564e] dark:text-[#a8a299]">
              {isEmployeeOnly ? 'You have no leave requests logged.' : 'No pending leave requests right now.'}
            </p>
          ) : (
            <div className="space-y-3">
              {(isEmployeeOnly ? visibleLeaves : pendingLeaves).map((req) => {
                const emp = employees.find((e) => e.id === req.employeeId);
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all duration-150 hover:-translate-y-0.5 ${
                      isDark
                        ? 'bg-[#171615] border-[#33302c] hover:border-[#4c6159] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]'
                        : 'bg-[#e7e2d8] border-[#c4bcb0] hover:border-[#8a9e96] shadow-[inset_0_1px_2px_rgba(38,32,24,0.06)]'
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
                { label: 'Casual', val: currentUser.leaveBalance.casual },
                { label: 'Sick', val: currentUser.leaveBalance.sick },
                { label: 'Earned', val: currentUser.leaveBalance.earned },
                { label: 'Comp-Off', val: currentUser.leaveBalance.compOff },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`p-3 rounded-md border transition-all duration-150 hover:-translate-y-0.5 ${
                    isDark
                      ? 'bg-[#171615] border-[#33302c] hover:border-[#4c6159] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)]'
                      : 'bg-[#e7e2d8] border-[#c4bcb0] hover:border-[#8a9e96] shadow-[inset_0_1px_2px_rgba(38,32,24,0.06)]'
                  }`}
                >
                  <p className={`text-[11px] ${isDark ? 'text-[#a8a299]' : 'text-[#5c564e]'}`}>{b.label}</p>
                  <p className="text-xl font-semibold mt-0.5">
                    {b.val} <span className={`text-xs font-normal ${isDark ? 'text-[#969087]' : 'text-[#635c52]'}`}>days</span>
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#2c4940] dark:text-[#8eb5a7]" />
                <h2 className="text-base font-semibold">Upcoming Studio Holidays</h2>
              </div>
              <button
                onClick={() => navigateTo('holidays')}
                className="text-xs font-semibold text-[#2c4940] dark:text-[#8eb5a7] hover:underline cursor-pointer"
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
