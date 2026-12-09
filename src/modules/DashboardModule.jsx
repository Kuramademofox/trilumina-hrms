import React from 'react';
import {
  Users,
  CalendarCheck,
  LifeBuoy,
  Target,
  Clock,
  ArrowUpRight,
  Check,
  X,
  CalendarDays,
  ShieldAlert,
  ReceiptIndianRupee,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { HOLIDAYS_2026 } from '../data/mockData';
import { Card, StatCard, SectionHeader, Badge, Button, Avatar } from '../components/UI';

export default function DashboardModule() {
  const {
    currentUser,
    activeRole,
    employees,
    attendanceLogs,
    leaveRequests,
    setLeaveRequests,
    tickets,
    objectives,
    timesheets,
    setActiveModule,
    can,
    notify,
    logAudit,
    clockedInToday,
    clockInTime,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const activeCount = employees.filter((e) => e.status !== 'Exited').length;
  const onLeaveCount = employees.filter((e) => e.status === 'On Leave').length;
  const presentToday = attendanceLogs.filter((a) => a.date === '2026-12-10' && a.status !== 'On Leave').length;
  const pendingLeaves = leaveRequests.filter((l) => l.status === 'Pending');
  const openTickets = tickets.filter((t) => t.status !== 'Resolved');
  const avgOkr = Math.round(
    objectives.reduce((acc, o) => acc + o.progress, 0) / Math.max(objectives.length, 1)
  );
  const totalLoggedHours = timesheets.reduce((acc, t) => acc + Number(t.hours || 0), 0);

  const deptCounts = employees.reduce((acc, emp) => {
    acc[emp.department] = (acc[emp.department] || 0) + 1;
    return acc;
  }, {});

  const handleLeaveDecision = (leaveId, decision) => {
    setLeaveRequests((prev) =>
      prev.map((l) => (l.id === leaveId ? { ...l, status: decision } : l))
    );
    logAudit(`${decision} Leave Request ${leaveId}`, 'Attendance & Leave', 'Info');
    notify(`Leave ${leaveId} marked ${decision}`);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={`Welcome back • ${activeRole}`}
        title={`Good day, ${currentUser.name.split(' ')[0]}`}
        subtitle={`${currentUser.role} • ${currentUser.location} • Studio Pulse for Dec 10, 2026`}
        actions={
          <>
            <Button variant="secondary" size="sm" onClick={() => setActiveModule('payroll')}>
              <ReceiptIndianRupee className="w-3.5 h-3.5" />
              Latest Payslip
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setActiveModule('tickets')}>
              <LifeBuoy className="w-3.5 h-3.5" />
              Raise HR Ticket
            </Button>
            <Button size="sm" onClick={() => setActiveModule('attendance')}>
              <CalendarDays className="w-3.5 h-3.5" />
              Apply Leave
            </Button>
          </>
        }
      />

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          label="Total Trilumina Headcount"
          value={activeCount}
          hint={`${onLeaveCount} on leave • ${employees.filter((e) => e.status === 'Probation').length} in probation`}
          icon={Users}
          tone="terracotta"
          onClick={() => setActiveModule('directory')}
        />
        <StatCard
          label="Present Today (Dec 10)"
          value={`${presentToday}/${activeCount}`}
          hint={clockedInToday ? `Your shift active since ${clockInTime}` : 'You are currently clocked out'}
          icon={CalendarCheck}
          tone="emerald"
          onClick={() => setActiveModule('attendance')}
        />
        <StatCard
          label="Open HR Tickets"
          value={openTickets.length}
          hint={`${openTickets.filter((t) => t.priority === 'Urgent' || t.priority === 'High').length} high/urgent SLA items`}
          icon={LifeBuoy}
          tone="sky"
          onClick={() => setActiveModule('tickets')}
        />
        <StatCard
          label="Q4 OKR Completion"
          value={`${avgOkr}%`}
          hint={`${totalLoggedHours.toFixed(1)}h tracked in active timesheets`}
          icon={Target}
          tone="purple"
          onClick={() => setActiveModule('performance')}
        />
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Pending Leave Approvals / Leave Queue */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-semibold">Pending Leave Approvals</h2>
                <p className="text-xs text-zinc-500">
                  {can('attendance', 'approve')
                    ? 'Actionable leave queue across your reporting pods'
                    : 'Your team & self leave requests awaiting review'}
                </p>
              </div>
              <button
                onClick={() => setActiveModule('attendance')}
                className="text-xs font-semibold text-[#fb923c] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                Open Attendance <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {pendingLeaves.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500">
                All leave requests are caught up. Zero pending items.
              </div>
            ) : (
              <div className="space-y-3">
                {pendingLeaves.map((req) => {
                  const emp = employees.find((e) => e.id === req.employeeId);
                  return (
                    <div
                      key={req.id}
                      className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <Avatar name={emp?.name} color={emp?.avatarColor} size="sm" />
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold">{emp?.name || req.employeeId}</span>
                            <Badge tone="amber">{req.type}</Badge>
                            <span className="text-xs text-zinc-500">
                              {req.from} → {req.to} ({req.days}d)
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 mt-1">{req.reason}</p>
                        </div>
                      </div>
                      {can('attendance', 'approve') ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => handleLeaveDecision(req.id, 'Approved')}
                          >
                            <Check className="w-3.5 h-3.5" /> Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleLeaveDecision(req.id, 'Rejected')}
                          >
                            <X className="w-3.5 h-3.5" /> Reject
                          </Button>
                        </div>
                      ) : (
                        <Badge tone="amber">Awaiting Manager</Badge>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          {/* Department Breakdown & Active Tickets */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="p-6">
              <h2 className="text-base font-semibold mb-1">Department Distribution</h2>
              <p className="text-xs text-zinc-500 mb-4">Headcount across Trilumina practices</p>
              <div className="space-y-3">
                {Object.entries(deptCounts).map(([dept, count]) => {
                  const pct = Math.round((count / activeCount) * 100);
                  return (
                    <div key={dept}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-medium">{dept}</span>
                        <span className="text-zinc-400">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className={`h-2 rounded-full overflow-hidden ${isLight ? 'bg-zinc-100' : 'bg-[#22242c]'}`}>
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#ea580c] to-[#fb923c]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold">Priority HR Tickets</h2>
                  <p className="text-xs text-zinc-500">Live support SLA queue</p>
                </div>
                <button
                  onClick={() => setActiveModule('tickets')}
                  className="text-xs font-semibold text-[#fb923c] hover:underline cursor-pointer"
                >
                  View all
                </button>
              </div>
              <div className="space-y-2.5">
                {openTickets.slice(0, 3).map((t) => (
                  <div
                    key={t.id}
                    onClick={() => setActiveModule('tickets')}
                    className={`p-3 rounded-xl border cursor-pointer hover:border-[#ea580c]/50 transition-colors ${
                      isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-mono text-zinc-500">{t.id}</span>
                      <Badge tone={t.priority === 'Urgent' ? 'rose' : t.priority === 'High' ? 'amber' : 'sky'}>
                        {t.priority}
                      </Badge>
                    </div>
                    <p className="text-xs font-medium line-clamp-1">{t.title}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* My Leave Wallet */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold">Your Leave Wallet</h2>
              <Badge tone="terracotta">{currentUser.id}</Badge>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: 'Casual Leave', val: currentUser.leaveBalance.casual, tone: 'sky' },
                { label: 'Sick Leave', val: currentUser.leaveBalance.sick, tone: 'emerald' },
                { label: 'Earned Leave', val: currentUser.leaveBalance.earned, tone: 'terracotta' },
                { label: 'Comp-Off', val: currentUser.leaveBalance.compOff, tone: 'purple' },
              ].map((b) => (
                <div
                  key={b.label}
                  className={`p-3 rounded-xl border ${
                    isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#24262f]'
                  }`}
                >
                  <p className="text-[11px] text-zinc-500">{b.label}</p>
                  <p className="text-xl font-bold mt-1">{b.val} <span className="text-xs font-normal text-zinc-500">days</span></p>
                </div>
              ))}
            </div>
          </Card>

          {/* Compliance & Alerts */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <ShieldAlert className="w-4 h-4 text-[#fb923c]" />
              <h2 className="text-base font-semibold">Action & Compliance Alerts</h2>
            </div>
            <div className="space-y-2.5 text-xs">
              <div
                onClick={() => setActiveModule('statutory')}
                className={`p-3 rounded-xl border cursor-pointer hover:border-[#ea580c]/50 ${
                  isLight ? 'bg-amber-50/70 border-amber-200' : 'bg-amber-500/10 border-amber-500/25'
                }`}
              >
                <p className="font-semibold text-amber-400">1 Employee Bank & ESIC KYC Pending</p>
                <p className="text-zinc-400 mt-0.5">Divya Menon (TRI-010) before Dec payroll cut-off</p>
              </div>
              <div
                onClick={() => setActiveModule('vault')}
                className={`p-3 rounded-xl border cursor-pointer hover:border-[#ea580c]/50 ${
                  isLight ? 'bg-orange-50/70 border-orange-200' : 'bg-[#ea580c]/10 border-[#ea580c]/25'
                }`}
              >
                <p className="font-semibold text-[#fb923c]">Client NDA Renewal Due Dec 31</p>
                <p className="text-zinc-400 mt-0.5">Meridian FinTech engagement NDA expiring soon</p>
              </div>
            </div>
          </Card>

          {/* Upcoming Holidays */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-4">
              <Clock className="w-4 h-4 text-[#fb923c]" />
              <h2 className="text-base font-semibold">Upcoming Studio Holidays</h2>
            </div>
            <div className="space-y-3">
              {HOLIDAYS_2026.map((h) => (
                <div key={h.date} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium">{h.name}</p>
                    <p className="text-[11px] text-zinc-500">{h.type}</p>
                  </div>
                  <Badge tone="neutral">{h.date}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
