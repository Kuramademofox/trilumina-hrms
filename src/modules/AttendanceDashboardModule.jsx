import React, { useMemo } from 'react';
import { CalendarCheck, Clock, AlertTriangle, UserX, CalendarOff, ArrowRight } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { getTodayIst } from '../utils/istDate';
import { Card, StatCard, SectionHeader, Badge, Button, Avatar } from '../components/UI';
import { DonutChart, BarChart, AreaTrendChart } from '../components/Charts';

export default function AttendanceDashboardModule() {
  const {
    staffEmployees,
    attendanceLogs,
    leaveRequests,
    canViewTeamRecord,
    navigateTo,
    isPrivileged,
    currentUser,
  } = useHrms();

  const visibleStaff = useMemo(
    () =>
      isPrivileged
        ? staffEmployees.filter((e) => canViewTeamRecord(e.id))
        : [currentUser],
    [staffEmployees, canViewTeamRecord, isPrivileged, currentUser]
  );

  const visibleLogs = useMemo(
    () => attendanceLogs.filter((l) => canViewTeamRecord(l.employeeId)),
    [attendanceLogs, canViewTeamRecord]
  );

  const todayIst = getTodayIst();
  const todayLogs = visibleLogs.filter((l) => l.date === todayIst);
  const countStatus = (st) => visibleLogs.filter((l) => l.status === st).length;

  const presentTotal =
    countStatus('Present') + countStatus('Regularized') + countStatus('WFH');
  const graceTotal = countStatus('Present (Grace)');
  const lateTotal = countStatus('Late');
  const onLeaveTotal = countStatus('On Leave');
  const absentTotal = countStatus('Absent');

  const trendData = useMemo(() => {
    const byDate = {};
    visibleLogs.forEach((l) => {
      if (!byDate[l.date]) byDate[l.date] = 0;
      if (l.status !== 'Absent' && l.status !== 'On Leave') byDate[l.date] += 1;
    });
    return Object.keys(byDate)
      .sort()
      .slice(-7)
      .map((d) => ({ label: d.slice(5), value: byDate[d], suffix: ' active' }));
  }, [visibleLogs]);

  const deptPunctuality = useMemo(() => {
    const map = {};
    visibleStaff.forEach((e) => {
      const dept = e.department.split(' ')[0];
      if (!map[dept]) map[dept] = { present: 0, total: 0 };
      const empLogs = visibleLogs.filter((l) => l.employeeId === e.id);
      map[dept].total += empLogs.length;
      map[dept].present += empLogs.filter(
        (l) => l.status === 'Present' || l.status === 'Present (Grace)' || l.status === 'Regularized'
      ).length;
    });
    return Object.entries(map).map(([dept, stats]) => ({
      label: dept,
      value: stats.total > 0 ? Math.round((stats.present / stats.total) * 100) : 100,
      gradient: 'linear-gradient(135deg, #10b981, #06b6d4)',
    }));
  }, [visibleStaff, visibleLogs]);

  const pendingLeaves = leaveRequests.filter(
    (l) => l.status === 'Pending' && canViewTeamRecord(l.employeeId)
  ).length;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Dashboards • Time & Workforce"
        title="Attendance Dashboard"
        subtitle="Real-time attendance breakdown, 15-min grace tracking, late arrivals, and absenteeism analytics"
        actions={
          <Button onClick={() => navigateTo('attendance')}>
            Open Attendance & Leave Log <ArrowRight className="w-4 h-4" />
          </Button>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard label="On-Time Present" value={presentTotal} hint="By 09:00 AM EST" icon={CalendarCheck} tone="emerald" />
        <StatCard label="15m Grace Window" value={graceTotal} hint="09:01 – 09:15 AM EST" icon={Clock} tone="sky" />
        <StatCard label="Late Arrivals" value={lateTotal} hint="After 09:15 AM EST" icon={AlertTriangle} tone="amber" />
        <StatCard label="On Approved Leave" value={onLeaveTotal} hint={`${pendingLeaves} pending approvals`} icon={CalendarOff} tone="purple" />
        <StatCard label="Unexcused Absent" value={absentTotal} hint="LOP days tracked" icon={UserX} tone="rose" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 p-6 space-y-3">
          <h3 className="text-sm font-semibold">Attendance Status Distribution</h3>
          <p className="text-xs text-slate-500">All recorded shifts with 15-minute grace policy</p>
          <DonutChart
            size={164}
            centerLabel="Shifts"
            centerValue={visibleLogs.length}
            data={[
              { label: 'On Time', value: presentTotal, color: '#10b981' },
              { label: 'Grace (≤15m)', value: graceTotal, color: '#06b6d4' },
              { label: 'Late', value: lateTotal, color: '#f59e0b' },
              { label: 'On Leave', value: onLeaveTotal, color: '#8b5cf6' },
              { label: 'Absent', value: absentTotal, color: '#f43f5e' },
            ]}
          />
        </Card>

        <Card className="lg:col-span-7 p-6 space-y-3">
          <h3 className="text-sm font-semibold">7-Day Active Workforce Attendance Trend</h3>
          <p className="text-xs text-slate-500">Daily clocked-in employees across recent workdays</p>
          <AreaTrendChart data={trendData} color="#6366f1" height={165} />
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <Card className="lg:col-span-5 p-5 space-y-2 self-start">
          <h3 className="text-sm font-semibold">On-Time Punctuality % by Department</h3>
          <p className="text-xs text-slate-500">Share of shifts clocked in by 09:15 AM EST grace cutoff</p>
          <BarChart
            height={110}
            formatValue={(v) => `${v}%`}
            data={deptPunctuality}
          />
        </Card>

        <Card className="lg:col-span-7 overflow-x-auto">
          <div className="px-5 py-4 border-b border-indigo-200/60 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold">Today’s Live Clock-In / Clock-Out Board</h3>
              <p className="text-xs text-slate-500">{todayIst} • Shift: 09:00 AM – 06:00 PM EST (7:30 PM – 4:30 AM IST)</p>
            </div>
            <Badge tone="emerald">{todayLogs.length} entries</Badge>
          </div>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-indigo-200/60 bg-indigo-50/40">
              <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-2.5">Employee</th>
                <th className="px-4 py-2.5">Clock In</th>
                <th className="px-4 py-2.5">Clock Out</th>
                <th className="px-4 py-2.5">Worked</th>
                <th className="px-4 py-2.5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60">
              {todayLogs.map((log) => {
                const emp = visibleStaff.find((e) => e.id === log.employeeId) || currentUser;
                return (
                  <tr key={log.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <Avatar name={emp?.name} color={emp?.avatarColor} src={emp?.profileImage} size="sm" />
                        <span className="font-semibold">{emp?.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{log.clockIn}</td>
                    <td className="px-4 py-2.5 font-mono">{log.clockOut}</td>
                    <td className="px-4 py-2.5 font-semibold">{log.hours}</td>
                    <td className="px-4 py-2.5">
                      <Badge
                        tone={
                          log.status === 'Absent'
                            ? 'rose'
                            : log.status === 'Late'
                            ? 'amber'
                            : log.status === 'Present (Grace)'
                            ? 'sky'
                            : log.status === 'On Leave'
                            ? 'purple'
                            : 'emerald'
                        }
                      >
                        {log.status}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
