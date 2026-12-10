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
import { Card, StatCard, Badge, Button, Avatar } from '../components/UI';
import { DonutChart, BarChart, AreaTrendChart } from '../components/Charts';

const DEPT_COLORS = [
  'linear-gradient(135deg, #6366f1, #8b5cf6)',
  'linear-gradient(135deg, #06b6d4, #3b82f6)',
  'linear-gradient(135deg, #10b981, #14b8a6)',
  'linear-gradient(135deg, #f59e0b, #f97316)',
  'linear-gradient(135deg, #ec4899, #f43f5e)',
  'linear-gradient(135deg, #a855f7, #ec4899)',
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
    vibe,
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
    (a) => a.date === '2026-12-10' && a.status !== 'On Leave' && a.status !== 'Absent'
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
      { label: 'Grace (15m)', value: counts['Grace Period'], color: '#06b6d4' },
      { label: 'Late', value: counts.Late, color: '#f59e0b' },
      { label: 'On Leave', value: counts['On Leave'], color: '#8b5cf6' },
      { label: 'Absent', value: counts.Absent, color: '#f43f5e' },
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
      { label: 'Open', value: map.Open, color: '#f43f5e' },
      { label: 'In Progress', value: map['In Progress'], color: '#f59e0b' },
      { label: 'Pending', value: map['Pending Approval'], color: '#6366f1' },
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

  const heroGradient =
    vibe === 'sunset'
      ? 'from-rose-600 via-orange-500 to-amber-500 shadow-rose-500/25'
      : vibe === 'ocean'
      ? 'from-cyan-600 via-teal-600 to-indigo-600 shadow-cyan-500/25'
      : 'from-indigo-600 via-violet-600 to-fuchsia-600 shadow-indigo-500/25';

  return (
    <div className="space-y-7">
      {/* Vibrant Good-Vibe Studio Hero Banner */}
      <div className={`relative overflow-hidden rounded-3xl bg-gradient-to-r ${heroGradient} p-6 sm:p-7 text-white shadow-xl transition-all duration-300`}>
        <div className="pointer-events-none absolute -right-12 -top-12 w-56 h-56 rounded-full bg-white/15 blur-2xl" />
        <div className="pointer-events-none absolute right-24 -bottom-16 w-48 h-48 rounded-full bg-amber-300/20 blur-2xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-[11px] font-semibold tracking-wider uppercase">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              Trilumina PeopleOS • Bright Teams, Clear Rhythm
            </div>
            <h1 className="text-2xl sm:text-3xl font-serif font-medium tracking-tight">
              Good day, {currentUser.name.split(' ')[0]}
            </h1>
            <p className="text-sm font-serif italic text-white/95">
              &ldquo;Where brilliant people do their best work.&rdquo;
            </p>
            <p className="text-xs text-white/80">
              {activeRole} • {currentUser.role} • {currentUser.location}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isAdminOrHr && can('directory', 'create') ? (
              <button
                onClick={() => navigateTo('people')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-xs transition-all cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" /> Add Employee
              </button>
            ) : (
              <button
                onClick={() => navigateTo('people')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-xs transition-all cursor-pointer"
              >
                <User className="w-3.5 h-3.5" /> My Profile
              </button>
            )}
            <button
              onClick={() => navigateTo('payroll', 'payslips')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-xs transition-all cursor-pointer"
            >
              <ReceiptIndianRupee className="w-3.5 h-3.5" /> My Payslips
            </button>
            <button
              onClick={() => navigateTo('time', 'leaves')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white text-indigo-700 hover:bg-indigo-50 shadow-md transition-all cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" /> Apply Leave
            </button>
          </div>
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
          <AreaTrendChart data={trendData} color="#6366f1" height={165} />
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
              className="text-xs font-semibold text-indigo-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Open Time & Leave <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isEmployeeOnly ? visibleLeaves : pendingLeaves).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              {isEmployeeOnly ? 'You have no leave requests logged.' : 'No pending leave requests right now.'}
            </p>
          ) : (
            <div className="space-y-3">
              {(isEmployeeOnly ? visibleLeaves : pendingLeaves).map((req) => {
                const emp = employees.find((e) => e.id === req.employeeId);
                return (
                  <div
                    key={req.id}
                    className={`p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                      isDark ? 'bg-[#10131e] border-[#242a3d]' : 'bg-slate-50/70 border-slate-200/80'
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
                { label: 'Casual', val: currentUser.leaveBalance.casual, accent: 'border-l-4 border-l-indigo-500' },
                { label: 'Sick', val: currentUser.leaveBalance.sick, accent: 'border-l-4 border-l-cyan-500' },
                { label: 'Earned', val: currentUser.leaveBalance.earned, accent: 'border-l-4 border-l-emerald-500' },
                { label: 'Comp-Off', val: currentUser.leaveBalance.compOff, accent: 'border-l-4 border-l-fuchsia-500' },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`p-3 rounded-xl border ${b.accent} ${
                    isDark ? 'bg-[#10131e] border-[#242a3d]' : 'bg-slate-50/70 border-slate-200/80'
                  }`}
                >
                  <p className="text-[11px] text-slate-500">{b.label}</p>
                  <p className="text-xl font-bold mt-0.5">
                    {b.val} <span className="text-xs font-normal text-slate-400">days</span>
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-indigo-600" />
                <h2 className="text-base font-semibold">Upcoming Studio Holidays</h2>
              </div>
              <button
                onClick={() => navigateTo('time', 'attendance')}
                className="text-xs font-semibold text-indigo-600 hover:underline cursor-pointer"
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
    </div>
  );
}
