import React from 'react';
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
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import { Card, StatCard, SectionHeader, Badge, Button, Avatar } from '../components/UI';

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

  const visibleEmployees = employees.filter((e) => canViewTeamRecord(e.id));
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

  const presentToday = attendanceLogs.filter(
    (a) => a.date === '2026-12-10' && a.status !== 'On Leave' && canViewTeamRecord(a.employeeId)
  ).length;
  const pendingKycCount = employees.filter((e) => !e.statutory.kycVerified).length;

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
    <div className="space-y-8">
      <SectionHeader
        eyebrow={`Trilumina PeopleOS • ${activeRole}`}
        title={`Good day, ${currentUser.name.split(' ')[0]}`}
        subtitle={`${currentUser.role} • ${currentUser.location}`}
        actions={
          <>
            {isAdminOrHr && can('directory', 'create') ? (
              <Button variant="secondary" size="sm" onClick={() => navigateTo('people')}>
                <UserPlus className="w-3.5 h-3.5" /> Add Employee
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={() => navigateTo('people')}>
                <User className="w-3.5 h-3.5" /> My Profile
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => navigateTo('payroll', 'payslips')}>
              <ReceiptIndianRupee className="w-3.5 h-3.5" /> My Payslips
            </Button>
            <Button size="sm" onClick={() => navigateTo('time', 'leaves')}>
              <CalendarPlus className="w-3.5 h-3.5" /> Apply Leave
            </Button>
          </>
        }
      />

      {/* 4 Role-Scoped KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {isAdminOrHr ? (
          <StatCard
            label="Team Size"
            value={employees.length}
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

      {/* 2 Clean Balanced Columns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7 p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">
                {isEmployeeOnly ? 'My Leave Requests' : 'Pending Leave Approvals'}
              </h2>
              <p className="text-xs text-zinc-500">
                {isEmployeeOnly
                  ? 'Status of your personal leave applications'
                  : 'Requests awaiting manager or HR sign-off'}
              </p>
            </div>
            <button
              onClick={() => navigateTo('time', 'attendance')}
              className="text-xs font-semibold text-[#ea580c] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              Open Time & Leave <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {(isEmployeeOnly ? visibleLeaves : pendingLeaves).length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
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
                      isDark ? 'bg-[#101115] border-[#24262f]' : 'bg-stone-50/70 border-stone-200/80'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={emp?.name} color={emp?.avatarColor} size="sm" />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{emp?.name}</span>
                          <Badge tone="amber">{req.type}</Badge>
                          <span className="text-xs text-zinc-500">
                            {req.from} → {req.to} ({req.days}d)
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 mt-1">{req.reason}</p>
                      </div>
                    </div>

                    {req.status === 'Pending' && can('attendance', 'approve') && req.employeeId !== currentUser.id ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <Button size="sm" variant="success" onClick={() => handleLeaveDecision(req.id, 'Approved')}>
                          <Check className="w-3.5 h-3.5" /> Approve
                        </Button>
                        <Button size="sm" variant="secondary" onClick={() => handleLeaveDecision(req.id, 'Rejected')}>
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
                  className={`p-3 rounded-xl border ${
                    isDark ? 'bg-[#101115] border-[#24262f]' : 'bg-stone-50/70 border-stone-200/80'
                  }`}
                >
                  <p className="text-[11px] text-zinc-500">{b.label}</p>
                  <p className="text-xl font-bold mt-0.5">
                    {b.val} <span className="text-xs font-normal text-zinc-400">days</span>
                  </p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#ea580c]" />
                <h2 className="text-base font-semibold">Upcoming Studio Holidays</h2>
              </div>
              <button
                onClick={() => navigateTo('time', 'attendance')}
                className="text-xs font-semibold text-[#ea580c] hover:underline cursor-pointer"
              >
                Calendar
              </button>
            </div>
            <div className="space-y-2.5">
              {holidays.slice(0, 4).map((h) => (
                <div key={h.id || h.date} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-medium">{h.name}</p>
                    <p className="text-[11px] text-zinc-500">{h.type}</p>
                  </div>
                  <Badge tone={h.type === 'Declared Holiday' ? 'terracotta' : 'neutral'}>{h.date}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
