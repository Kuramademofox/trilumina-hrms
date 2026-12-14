import React, { useState, useMemo, useEffect } from 'react';
import {
  Clock,
  CheckSquare,
  Laptop,
  Plus,
  Check,
  Square,
  Monitor,
  MousePointerClick,
  Keyboard,
  ShieldCheck,
  Download,
  Copy,
  Terminal,
} from 'lucide-react';
import { api } from '../api/client';
import { useHrms } from '../context/HrmsContext';
import {
  Card,
  SectionHeader,
  Badge,
  Button,
  Modal,
  InputField,
  SelectField,
  Avatar,
} from '../components/UI';
import { DonutChart, BarChart } from '../components/Charts';
import { getTodayIst, getCurrentEstMinutes, addDaysIso } from '../utils/istDate';

function getEstWeekRange(todayIso) {
  const safe = /^\d{4}-\d{2}-\d{2}$/.test(todayIso || '') ? todayIso : getTodayIst();
  const dow = new Date(`${safe}T00:00:00Z`).getUTCDay(); // 0=Sun..6=Sat
  const offsetToMon = dow === 0 ? -6 : 1 - dow;
  const weekStart = addDaysIso(safe, offsetToMon);
  const weekEnd = addDaysIso(weekStart, 6);
  const prevStart = addDaysIso(weekStart, -7);
  const prevEnd = addDaysIso(weekStart, -1);
  return { weekStart, weekEnd, prevStart, prevEnd };
}

function formatHrsMins(hoursFloat) {
  const totalMins = Math.max(0, Math.round((hoursFloat || 0) * 60));
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

function formatScreenDuration(totalSecs) {
  const s = Math.max(0, Math.round(totalSecs || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const remS = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${String(remS).padStart(2, '0')}s`;
  return `${remS}s`;
}

export default function TrackingModule({ initialTab = 'timesheets' }) {
  const {
    timesheets,
    taskSheet,
    attendanceLogs,
    onboarding,
    assets,
    wfhActivity,
    wfhLive,
    employees,
    staffEmployees,
    currentUser,
    isOwner,
    canEditWorkMode,
    isPrivileged,
    canViewTeamRecord,
    canAccessPrivate,
    can,
    notify,
    refreshData,
    theme,
  } = useHrms();

  const isLight = theme === 'light';
  const visibleTimesheets = timesheets.filter((t) => canViewTeamRecord(t.employeeId));
  const visibleTasks = (taskSheet || []).filter(
    (t) => isPrivileged || t.assigneeId === currentUser.id || t.createdBy === currentUser.id
  );
  const visibleOnboarding = onboarding.filter((o) => canAccessPrivate(o.employeeId));
  const visibleAssets = assets.filter((a) => canAccessPrivate(a.assignedTo));
  const [tab, setTab] = useState(initialTab);

  useEffect(() => {
    setTab(initialTab || 'timesheets');
  }, [initialTab]);

  const todayDate = getTodayIst();
  const agentApiBase =
    typeof window !== 'undefined'
      ? window.location.port === '5173'
        ? `${window.location.protocol}//${window.location.hostname}:4000`
        : window.location.origin
      : 'http://localhost:4000';
  const emailParam = currentUser?.email ? `&email=${encodeURIComponent(currentUser.email)}` : '';
  const trackerDownloadUrl = `/api/agent/tracker.ps1?server=${encodeURIComponent(agentApiBase)}${emailParam}`;
  const trackerInstallUrl = `${agentApiBase}/api/agent/install.ps1?server=${encodeURIComponent(agentApiBase)}${emailParam}`;
  const trackerInstallCmd = `powershell -NoProfile -ExecutionPolicy Bypass -Command "irm '${trackerInstallUrl}' | iex"`;

  // Merge DB screen telemetry with live unsent local deltas (whole-PC agent + browser fallback)
  const wfhRows = useMemo(() => {
    const nowMs = Date.now();
    return staffEmployees
      .filter((e) => canViewTeamRecord(e.id))
      .map((emp) => {
        const dbRec = wfhActivity.find(
          (w) => w.employeeId === emp.id && w.date === todayDate
        );
        const pcFresh = dbRec?.trackerSource === 'PC Agent' && nowMs - Number(dbRec?.updatedAtMs || 0) < 60000;
        const isSelf = emp.id === currentUser.id && wfhLive?.isWfhEligible && !pcFresh;
        const activeSec = (dbRec?.activeSeconds || 0) + (isSelf ? wfhLive.activeDelta || 0 : 0);
        const idleSec = (dbRec?.idleSeconds || 0) + (isSelf ? wfhLive.idleDelta || 0 : 0);
        const mouseCnt = (dbRec?.mouseEvents || 0) + (isSelf ? wfhLive.mouseDelta || 0 : 0);
        const keyCnt = (dbRec?.keyEvents || 0) + (isSelf ? wfhLive.keyDelta || 0 : 0);
        const isWfh = true;
        const total = activeSec + idleSec;
        const focusPct = total > 0 ? Math.round((activeSec / total) * 100) : 100;
        const liveStatus = isSelf ? wfhLive.status : dbRec?.status || 'Waiting';
        return {
          emp,
          isWfh,
          activeSec,
          idleSec,
          mouseCnt,
          keyCnt,
          focusPct,
          lastActiveAt: dbRec?.lastActiveAt || (isSelf ? 'Live now' : '—'),
          status: liveStatus,
          activeApp: dbRec?.activeApp || (isSelf ? 'Chrome Tab' : ''),
          windowTitle: dbRec?.windowTitle || '',
          screenInfo: dbRec?.screenInfo || '',
          deviceHost: dbRec?.deviceHost || '',
          trackerSource: dbRec?.trackerSource || (isSelf ? 'Web Tab' : ''),
        };
      });
  }, [staffEmployees, wfhActivity, wfhLive, currentUser.id, canViewTeamRecord, todayDate]);

  const wfhAssignedList = wfhRows.filter((r) => r.isWfh);
  const myWfhRow = wfhRows.find((r) => r.emp.id === currentUser.id);
  const totalWfhActiveSec = wfhAssignedList.reduce((s, r) => s + r.activeSec, 0);
  const totalWfhIdleSec = wfhAssignedList.reduce((s, r) => s + r.idleSec, 0);
  const totalWfhEvents = wfhAssignedList.reduce((s, r) => s + r.mouseCnt + r.keyCnt, 0);
  const avgWfhFocus =
    totalWfhActiveSec + totalWfhIdleSec > 0
      ? Math.round((totalWfhActiveSec / (totalWfhActiveSec + totalWfhIdleSec)) * 100)
      : 100;

  const handleWorkModeChange = async (empId, nextMode) => {
    try {
      await api(`/api/employees/${empId}/work-mode`, {
        method: 'PATCH',
        body: JSON.stringify({ workMode: nextMode }),
      });
      await refreshData();
      notify(
        `Switched work mode to ${nextMode === 'Remote' ? 'WFH' : nextMode} — live screen tracking remains active`
      );
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  // Calculate how long the logged-in employee (or visible team) has worked from attendance logs
  const parseHoursString = (str) => {
    if (!str || !str.includes('h')) return 0;
    const m = str.match(/(\d+)h\s*(\d+)m/);
    return m ? Number(m[1]) + Number(m[2]) / 60 : 0;
  };
  const myAttLogs = attendanceLogs.filter((a) => a.employeeId === currentUser.id);
  const myTotalAttHours = myAttLogs.reduce((acc, l) => acc + parseHoursString(l.hours), 0);
  const myOpenLog = myAttLogs.find((l) => l.clockOut === '—' && l.clockIn !== '—');
  const myTodayLog = myOpenLog || myAttLogs.find((l) => l.date === todayDate);
  const computeLiveHoursNumber = (log) => {
    if (!log || !log.clockIn || log.clockIn === '—') return 0;
    if (log.clockOut && log.clockOut !== '—') return parseHoursString(log.hours);
    const [sh, sm] = log.clockIn.split(':').map(Number);
    if (Number.isNaN(sh) || Number.isNaN(sm)) return 0;
    let endMins = getCurrentEstMinutes();
    if (log.breakStartedAt && log.breakStartedAt.includes(':')) {
      const [bh, bm] = log.breakStartedAt.split(':').map(Number);
      if (!Number.isNaN(bh) && !Number.isNaN(bm)) endMins = bh * 60 + bm;
    }
    let gross = endMins - (sh * 60 + sm);
    if (gross < 0) gross += 1440;
    const manualBreak = Number(log.breakMinutes || 0);
    const netMins = manualBreak > 0
      ? Math.max(0, gross - manualBreak)
      : gross > 300
      ? Math.max(0, gross - 60)
      : Math.max(0, gross);
    return netMins / 60;
  };
  const activeShiftElapsed = (() => {
    if (!myTodayLog || myTodayLog.clockIn === '—') return '0h 00m';
    if (myTodayLog.clockOut !== '—') return myTodayLog.hours;
    const mins = Math.round(computeLiveHoursNumber(myTodayLog) * 60);
    return `${Math.floor(mins / 60)}h ${String(mins % 60).padStart(2, '0')}m (live net)`;
  })();
  const [logModal, setLogModal] = useState(false);
  const [assetModal, setAssetModal] = useState(false);
  const [pcSetupModal, setPcSetupModal] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const handleCopyInstallCmd = async () => {
    try {
      await navigator.clipboard.writeText(trackerInstallCmd);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2500);
    } catch {
      setCopiedCmd(false);
    }
  };

  const [tsForm, setTsForm] = useState({
    project: 'Meridian FinTech Core v3',
    task: '',
    hours: 4.0,
    date: todayDate,
    billable: true,
  });

  const [assetForm, setAssetForm] = useState({
    name: '',
    category: 'Laptop',
    serial: '',
    assignedTo: currentUser.id,
    condition: 'New',
  });

  const weekBounds = getEstWeekRange(todayDate);
  const sumRangeHours = (logs, startIso, endIso) =>
    logs.reduce((acc, l) => {
      if (!l.date || l.date < startIso || l.date > endIso) return acc;
      if (l.clockOut === '—' && l.clockIn !== '—') return acc + computeLiveHoursNumber(l);
      return acc + parseHoursString(l.hours);
    }, 0);
  const myWeeklyAttHours = sumRangeHours(myAttLogs, weekBounds.weekStart, weekBounds.weekEnd);
  const myLastWeekAttHours = sumRangeHours(myAttLogs, weekBounds.prevStart, weekBounds.prevEnd);
  const myTodayLiveHoursNum = computeLiveHoursNumber(myTodayLog);
  const myLiveTotalIncludingToday =
    myTotalAttHours + (myTodayLog?.clockOut === '—' ? myTodayLiveHoursNum : 0);

  const taskHoursSum = visibleTasks.reduce((a, t) => a + Number(t.hoursSpent || 0), 0);
  const billableHours = visibleTimesheets
    .filter((t) => t.billable)
    .reduce((a, b) => a + Number(b.hours || 0), 0);
  const totalHours = visibleTimesheets.reduce((a, b) => a + Number(b.hours || 0), 0) + taskHoursSum;
  const dailyTasksTotalCount = visibleTimesheets.length + visibleTasks.length;

  // Per-employee Today Live Working Hours Summary (Live shift + Weekly Time + remaining of 8h shift + Screen Time)
  const teamHoursSummary = useMemo(() => {
    return staffEmployees
      .filter((e) => canViewTeamRecord(e.id))
      .map((emp) => {
        const logs = attendanceLogs.filter((a) => a.employeeId === emp.id);
        const monthlyAttHours = logs.reduce(
          (acc, l) => acc + (l.clockOut === '—' && l.clockIn !== '—' ? computeLiveHoursNumber(l) : parseHoursString(l.hours)),
          0
        );
        const weeklyAttHours = sumRangeHours(logs, weekBounds.weekStart, weekBounds.weekEnd);
        const lastWeekAttHours = sumRangeHours(logs, weekBounds.prevStart, weekBounds.prevEnd);
        const tsList = timesheets.filter((t) => t.employeeId === emp.id);
        const tsHours = tsList.reduce((acc, t) => acc + Number(t.hours || 0), 0);
        const billHours = tsList.filter((t) => t.billable).reduce((acc, t) => acc + Number(t.hours || 0), 0);
        const wfhRow = wfhRows.find((w) => w.emp.id === emp.id);
        const wfhHrs = wfhRow?.isWfh ? wfhRow.activeSec / 3600 : 0;
        const openLog =
          logs.find((l) => l.date === todayDate && l.clockOut === '—' && l.clockIn !== '—') ||
          logs.find((l) => l.clockOut === '—' && l.clockIn !== '—');
        const todayLog = openLog || logs.find((l) => l.date === todayDate);
        const todayAttHours = computeLiveHoursNumber(todayLog);
        const rest8h = Math.max(0, 8 - todayAttHours);
        const shiftLive = Boolean(openLog);
        const onBreak = Boolean(openLog?.breakStartedAt);
        const shiftDone = !openLog && todayAttHours > 0;
        return {
          emp,
          attHours: todayAttHours,
          rest8h,
          weeklyAttHours,
          lastWeekAttHours,
          monthlyAttHours,
          tsHours,
          billHours,
          wfhHrs,
          totalCombined: Number(todayAttHours.toFixed(1)),
          shiftLive,
          onBreak,
          shiftDone,
          todayClockIn: todayLog?.clockIn || '—',
        };
      });
  }, [staffEmployees, attendanceLogs, timesheets, wfhRows, canViewTeamRecord, todayDate, weekBounds.weekStart, weekBounds.weekEnd, weekBounds.prevStart, weekBounds.prevEnd]);

  const handleAddTimesheet = async (e) => {
    e.preventDefault();
    if (!tsForm.task.trim()) return;
    try {
      await api('/api/timesheets', {
        method: 'POST',
        body: JSON.stringify(tsForm),
      });
      await refreshData();
      notify(`Logged ${tsForm.hours}h timesheet entry`);
      setLogModal(false);
      setTsForm({ project: 'Meridian FinTech Core v3', task: '', hours: 4.0, date: todayDate, billable: true });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleApproveTimesheet = async (id) => {
    try {
      await api(`/api/timesheets/${id}/approve`, { method: 'PATCH' });
      await refreshData();
      notify(`Timesheet ${id} approved`);
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const toggleOnboardingStep = async (trackId, stepId) => {
    try {
      await api(`/api/onboarding/${trackId}/steps/${stepId}`, { method: 'PATCH' });
      await refreshData();
      notify('Updated lifecycle milestone');
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleAddAsset = async (e) => {
    e.preventDefault();
    if (!assetForm.name.trim()) return;
    try {
      const res = await api('/api/assets', {
        method: 'POST',
        body: JSON.stringify(assetForm),
      });
      await refreshData();
      notify(`Assigned ${assetForm.name} (${res.id})`);
      setAssetModal(false);
      setAssetForm({ name: '', category: 'Laptop', serial: '', assignedTo: currentUser.id, condition: 'New' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={
          tab === 'wfh'
            ? 'All Work Modes Telemetry'
            : isPrivileged
            ? 'Workforce Time & Productivity'
            : 'Daily Work & Duration'
        }
        title={
          tab === 'wfh'
            ? 'Screen Time & Activity Monitor'
            : isPrivileged
            ? 'Employee Working Hours & Tasks'
            : 'Daily Work & Hours'
        }
        subtitle={
          tab === 'wfh'
            ? 'Live mouse & keyboard screen activity tracking for On-Site, Hybrid, and WFH staff'
            : isPrivileged
            ? 'Track each employee’s attendance hours worked, project timesheets, onboarding, and hardware assets'
            : 'Track your daily tasks, hours worked, and live screen activity'
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setPcSetupModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-[#0a2342] via-[#134074] to-[#1d5fa7] text-white shadow-sm hover:-translate-y-[1px] transition-all cursor-pointer"
            >
              <Terminal className="w-3.5 h-3.5" /> Install Windows PC Tracker
            </button>
            {tab === 'timesheets' && can('tracking', 'create') && (
              <Button onClick={() => setLogModal(true)}>
                <Plus className="w-4 h-4" /> Log Daily Work
              </Button>
            )}
            {isPrivileged && tab === 'assets' && can('tracking', 'approve') && (
              <Button onClick={() => setAssetModal(true)}>
                <Plus className="w-4 h-4" /> Assign Asset
              </Button>
            )}
          </div>
        }
      />

      {/* Sub-tabs (Employees see ONLY Daily Work Tracking) */}
      {isPrivileged && (
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'timesheets', label: `Working Hours (${totalHours.toFixed(1)}h logged)`, icon: Clock },
            { id: 'wfh', label: `Screen Time (${wfhAssignedList.length})`, icon: Monitor },
            { id: 'onboarding', label: `Onboarding (${visibleOnboarding.length})`, icon: CheckSquare },
            { id: 'assets', label: `Assets (${visibleAssets.length})`, icon: Laptop },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                  tab === t.id
                    ? 'bg-[#2f4550] text-[#f4f1ea] border border-[#22333b] shadow-2xs'
                    : isLight
                    ? 'bg-[#ebe7de] border border-[#c6c0b2] text-[#45484c] hover:bg-[#e1dcd1]'
                    : 'bg-[#202328] border border-[#343840] text-[#9ca1a7] hover:text-[#e2e4e8]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {/* 1. Daily Work / Timesheets */}
      {(tab === 'timesheets' || !isPrivileged) && (
        <div className="space-y-4">
          {/* Live WFH Screen & Activity Card for WFH (Remote/Hybrid) Employees */}
          {myWfhRow && (
            <Card
              className={`p-5 border-l-4 ${
                myWfhRow.isWfh
                  ? myWfhRow.status === 'Idle'
                    ? 'border-l-amber-500'
                    : 'border-l-cyan-500'
                  : 'border-l-slate-400'
              }`}
            >
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Monitor className="w-4 h-4 text-cyan-500" />
                    <span className="text-sm font-semibold">
                      Screen Time & Activity Monitor ({currentUser.workMode})
                    </span>
                    <Badge
                      tone={myWfhRow.status === 'Idle' ? 'amber' : 'emerald'}
                    >
                      {`Live: ${myWfhRow.status}`}
                    </Badge>
                  </div>
                  <p className="text-xs text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                    {myWfhRow.trackerSource === 'PC Agent'
                      ? `Whole-PC Background Tracker active on ${myWfhRow.deviceHost || 'Windows PC'} (${myWfhRow.screenInfo || 'Primary Screen'}) • App: ${myWfhRow.activeApp || 'Desktop'}.`
                      : 'Browser-tab tracking runs while open; click "Install Windows PC Tracker" above to track the entire PC screen & background apps.'}
                  </p>
                </div>

                {myWfhRow.isWfh && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs shrink-0">
                    <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
                      <p className="text-[10px] text-slate-500 uppercase">Active Screen</p>
                      <p className="font-bold text-sm text-emerald-600">
                        {formatScreenDuration(myWfhRow.activeSec)}
                      </p>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-500/25">
                      <p className="text-[10px] text-slate-500 uppercase">Idle Time</p>
                      <p className="font-bold text-sm text-amber-600">
                        {formatScreenDuration(myWfhRow.idleSec)}
                      </p>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-indigo-500/10 border border-indigo-500/25">
                      <p className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                        <MousePointerClick className="w-3 h-3" /> Mouse
                      </p>
                      <p className="font-bold text-sm text-indigo-600">
                        {myWfhRow.mouseCnt.toLocaleString()}
                      </p>
                    </div>
                    <div className="px-3 py-2 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/25">
                      <p className="text-[10px] text-slate-500 uppercase flex items-center gap-1">
                        <Keyboard className="w-3 h-3" /> Keys
                      </p>
                      <p className="font-bold text-sm text-fuchsia-600">
                        {myWfhRow.keyCnt.toLocaleString()}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card className="p-4">
              <p className="text-xs text-zinc-500">{isPrivileged ? 'Total Logged Hours' : 'Today’s Shift Worked'}</p>
              <p className="text-2xl font-bold mt-1">
                {isPrivileged ? `${totalHours.toFixed(1)} hrs` : activeShiftElapsed}
              </p>
              {!isPrivileged && myTodayLog && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Clock-In: {myTodayLog.clockIn} EST • Target: 8h net (1h lunch ex.)
                </p>
              )}
            </Card>
            <Card className="p-4">
              <p className="text-xs text-zinc-500">{isPrivileged ? 'Billable Client Hours' : 'Completed Attendance Hours'}</p>
              <p className="text-2xl font-bold mt-1 text-emerald-500">
                {isPrivileged ? `${billableHours.toFixed(1)} hrs` : `${myTotalAttHours.toFixed(1)} hrs`}
              </p>
              {!isPrivileged && myTodayLog?.clockOut === '—' && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Live w/ today: {myLiveTotalIncludingToday.toFixed(1)} hrs
                </p>
              )}
            </Card>
            <Card className="p-4 border-l-4 border-l-indigo-500">
              <p className="text-xs text-zinc-500">{isPrivileged ? 'Billable Utilization' : 'Daily Tasks Logged'}</p>
              <p className="text-2xl font-bold mt-1 text-indigo-500">
                {isPrivileged
                  ? `${totalHours > 0 ? Math.round((billableHours / totalHours) * 100) : 0}%`
                  : `${totalHours.toFixed(1)} hrs`}
              </p>
              {!isPrivileged && (
                <p className="text-[11px] text-slate-400 mt-1">
                  {dailyTasksTotalCount} logged work/task {dailyTasksTotalCount === 1 ? 'entry' : 'entries'}
                </p>
              )}
            </Card>
          </div>

          {/* Separate Weekly Time Row (Current EST Week + Previous Week) */}
          <Card className="p-4 border-l-4 border-l-sky-500">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-sky-600">
                  Weekly Working Time ({weekBounds.weekStart} to {weekBounds.weekEnd} EST)
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isPrivileged
                    ? 'Current-week team live net hours across Mon–Sun (including today’s active shifts vs 40h/employee weekly target)'
                    : `Your live net hours this week: ${formatHrsMins(myWeeklyAttHours)} / 40h 00m • Last week (${weekBounds.prevStart} to ${weekBounds.prevEnd}): ${formatHrsMins(myLastWeekAttHours)}`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs shrink-0">
                {isPrivileged ? (
                  <>
                    <div className="px-3 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25">
                      <span className="text-[10px] uppercase text-slate-500 block">This Week (Team)</span>
                      <span className="font-bold text-sm text-sky-600">
                        {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.weeklyAttHours, 0))}
                      </span>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-slate-500/10 border border-slate-500/20">
                      <span className="text-[10px] uppercase text-slate-500 block">Last Week</span>
                      <span className="font-bold text-sm">
                        {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.lastWeekAttHours, 0))}
                      </span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="px-3 py-1.5 rounded-lg bg-sky-500/10 border border-sky-500/25">
                      <span className="text-[10px] uppercase text-slate-500 block">This Week (Live)</span>
                      <span className="font-bold text-sm text-sky-600">{formatHrsMins(myWeeklyAttHours)}</span>
                    </div>
                    <div className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/25">
                      <span className="text-[10px] uppercase text-slate-500 block">Rest of 40h Week</span>
                      <span className="font-bold text-sm text-amber-600">
                        {formatHrsMins(Math.max(0, 40 - myWeeklyAttHours))}
                      </span>
                    </div>
                  </>
                )}
              </div>
            </div>
          </Card>

          {isPrivileged && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <Card className="lg:col-span-5 p-6 space-y-3">
                <h3 className="text-sm font-semibold">Today’s Live Hours by Employee</h3>
                <p className="text-xs text-slate-500">Live today shift hours worked toward 8.0h daily target</p>
                <BarChart
                  height={165}
                  formatValue={(v) => `${v}h`}
                  data={teamHoursSummary.slice(0, 8).map((r) => ({
                    label: r.emp.name.split(' ')[0],
                    value: r.totalCombined,
                    gradient: r.shiftLive
                      ? 'linear-gradient(135deg, #10b981, #14b8a6)'
                      : r.shiftDone
                      ? 'linear-gradient(135deg, #0ea5e9, #6366f1)'
                      : 'linear-gradient(135deg, #64748b, #475569)',
                  }))}
                />
              </Card>

              <Card className="lg:col-span-7 overflow-x-auto">
                <div className="px-5 py-4 border-b border-slate-200/70 dark:border-slate-800/70 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold">Today’s Live Working Hours (8h Shift)</h3>
                    <p className="text-xs text-slate-500">Live today attendance active hours, remaining of 8h shift, and active screen time</p>
                  </div>
                  <Badge tone="terracotta">{teamHoursSummary.length} Employees</Badge>
                </div>
                <table className="w-full text-left text-xs">
                  <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#101115] border-[#25272e]'}`}>
                    <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                      <th className="px-4 py-2.5">Employee</th>
                      <th className="px-4 py-2.5">Work Mode</th>
                      <th className="px-4 py-2.5">Today Active</th>
                      <th className="px-4 py-2.5">Rest of 8h</th>
                      <th className="px-4 py-2.5">This Week</th>
                      <th className="px-4 py-2.5">Screen Active</th>
                      <th className="px-4 py-2.5">Shift</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                    {teamHoursSummary.map((r) => (
                      <tr key={r.emp.id} className="hover:bg-indigo-500/5">
                        <td className="px-4 py-2.5 font-semibold">{r.emp.name}</td>
                        <td className="px-4 py-2.5">
                          <Badge tone={r.emp.workMode === 'Remote' ? 'sky' : r.emp.workMode === 'Hybrid' ? 'terracotta' : 'neutral'}>
                            {r.emp.workMode === 'Remote' ? 'WFH' : r.emp.workMode}
                          </Badge>
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-bold text-emerald-600">{formatHrsMins(r.attHours)}</span>
                          <span className="block text-[10px] text-slate-400">Month: {r.monthlyAttHours.toFixed(1)}h</span>
                        </td>
                        <td className="px-4 py-2.5 font-semibold">
                          {r.rest8h <= 0.02 ? (
                            <span className="text-emerald-600">8h Complete</span>
                          ) : (
                            <span className="text-amber-600">{formatHrsMins(r.rest8h)} left</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5">
                          <span className="font-bold text-sky-600">{formatHrsMins(r.weeklyAttHours)}</span>
                          <span className="block text-[10px] text-slate-400">Prev: {formatHrsMins(r.lastWeekAttHours)}</span>
                        </td>
                        <td className="px-4 py-2.5 font-mono">
                          {r.wfhHrs > 0 ? `${r.wfhHrs.toFixed(1)}h` : '—'}
                        </td>
                        <td className="px-4 py-2.5">
                          <Badge tone={r.onBreak ? 'amber' : r.shiftLive ? 'emerald' : r.shiftDone ? 'sky' : 'neutral'}>
                            {r.onBreak
                              ? `Break (${r.todayClockIn})`
                              : r.shiftLive
                              ? `In (${r.todayClockIn})`
                              : r.shiftDone
                              ? 'Completed'
                              : 'Off Duty'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className={`border-t-2 font-semibold ${isLight ? 'bg-sky-50/70 border-sky-200 text-slate-800' : 'bg-sky-950/30 border-sky-800/60 text-slate-100'}`}>
                    <tr>
                      <td className="px-4 py-3" colSpan={2}>
                        Weekly Team Summary ({weekBounds.weekStart} – {weekBounds.weekEnd})
                      </td>
                      <td className="px-4 py-3 text-emerald-600">
                        {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.attHours, 0))} today
                      </td>
                      <td className="px-4 py-3 text-amber-600">
                        {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.rest8h, 0))} left
                      </td>
                      <td className="px-4 py-3 text-sky-600">
                        {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.weeklyAttHours, 0))} week
                      </td>
                      <td className="px-4 py-3 font-mono">
                        {teamHoursSummary.reduce((s, r) => s + r.wfhHrs, 0).toFixed(1)}h
                      </td>
                      <td className="px-4 py-3 text-[11px] text-slate-500">
                        Last Wk: {formatHrsMins(teamHoursSummary.reduce((s, r) => s + r.lastWeekAttHours, 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </Card>
            </div>
          )}

          <Card className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Client / Project</th>
                  <th className="px-4 py-3">Task</th>
                  <th className="px-4 py-3">Hours</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/40">
                {visibleTimesheets.map((ts) => {
                  const emp = employees.find((e) => e.id === ts.employeeId);
                  return (
                    <tr key={ts.id} className="hover:bg-indigo-500/5">
                      <td className="px-4 py-3 font-medium">{emp?.name || ts.employeeId}</td>
                      <td className="px-4 py-3 font-mono">{ts.date}</td>
                      <td className="px-4 py-3 font-medium">{ts.project}</td>
                      <td className="px-4 py-3 text-zinc-400">{ts.task}</td>
                      <td className="px-4 py-3 font-bold">{ts.hours}h</td>
                      <td className="px-4 py-3">
                        <Badge tone={ts.billable ? 'emerald' : 'neutral'}>
                          {ts.billable ? 'Billable' : 'Internal'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={ts.status === 'Approved' ? 'emerald' : ts.status === 'Submitted' ? 'sky' : 'amber'}>
                          {ts.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {ts.status !== 'Approved' && can('tracking', 'approve') && (
                          <Button size="sm" variant="success" onClick={() => handleApproveTimesheet(ts.id)}>
                            <Check className="w-3.5 h-3.5" /> Approve
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* 2. WFH Screen Time & Mouse/Keyboard Activity Monitor (Owner, HR, Manager) */}
      {isPrivileged && tab === 'wfh' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4 border-t-4 border-t-cyan-500">
              <p className="text-xs text-slate-500">Tracked Team Members</p>
              <p className="text-2xl font-bold mt-1">{wfhAssignedList.length}</p>
              <p className="text-[11px] text-slate-400 mt-1">All On-Site, Hybrid & Remote staff</p>
            </Card>
            <Card className="p-4 border-t-4 border-t-emerald-500">
              <p className="text-xs text-slate-500">Total Active Screen Time</p>
              <p className="text-2xl font-bold mt-1 text-emerald-500">
                {formatScreenDuration(totalWfhActiveSec)}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Idle: {formatScreenDuration(totalWfhIdleSec)}</p>
            </Card>
            <Card className="p-4 border-t-4 border-t-indigo-500">
              <p className="text-xs text-slate-500">Mouse & Key Activity Pulses</p>
              <p className="text-2xl font-bold mt-1 text-indigo-500">
                {totalWfhEvents.toLocaleString()}
              </p>
              <p className="text-[11px] text-slate-400 mt-1">Event counts only (zero keylogging)</p>
            </Card>
            <Card className="p-4 border-t-4 border-t-fuchsia-500">
              <p className="text-xs text-slate-500">Team Focus Engagement</p>
              <p className="text-2xl font-bold mt-1 text-fuchsia-500">{avgWfhFocus}%</p>
              <p className="text-[11px] text-slate-400 mt-1">45s idle threshold detection</p>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-5 p-6 space-y-3">
              <h3 className="text-sm font-semibold">Team Active vs Idle Screen Time</h3>
              <p className="text-xs text-slate-500">Real-time mouse/keyboard engagement ratio</p>
              <DonutChart
                size={156}
                centerLabel="Focus"
                centerValue={`${avgWfhFocus}%`}
                formatValue={(v) => `${Math.round(v / 60)}m`}
                data={[
                  { label: 'Active Screen', value: totalWfhActiveSec, color: '#10b981' },
                  { label: 'Idle / Away', value: totalWfhIdleSec, color: '#f59e0b' },
                ]}
              />
            </Card>
            <Card className="lg:col-span-7 p-6 space-y-3">
              <h3 className="text-sm font-semibold">Active Screen Minutes by Employee</h3>
              <p className="text-xs text-slate-500">Tracked across On-Site, Hybrid, and Remote staff</p>
              <BarChart
                height={156}
                formatValue={(v) => `${v}m`}
                data={wfhAssignedList.slice(0, 8).map((r) => ({
                  label: r.emp.name.split(' ')[0],
                  value: Math.round(r.activeSec / 60),
                  gradient:
                    r.status === 'Idle'
                      ? 'linear-gradient(135deg, #f59e0b, #fbbf24)'
                      : 'linear-gradient(135deg, #06b6d4, #6366f1)',
                }))}
              />
            </Card>
          </div>

          <Card className="overflow-x-auto">
            <div className="px-6 py-4 border-b border-slate-200/60 dark:border-slate-800/60 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold">Work Mode & Live Screen Time Telemetry</h3>
                <p className="text-xs text-slate-500">
                  Live mouse & keyboard screen activity monitoring runs across On-Site, Hybrid, and Remote work modes
                </p>
              </div>
              <Badge tone="sky">Live Turso Telemetry</Badge>
            </div>
            <table className="w-full text-left text-xs">
              <thead className={`border-b ${isLight ? 'bg-slate-50 border-slate-200' : 'bg-[#101115] border-[#25272e]'}`}>
                <tr className="text-slate-500 uppercase tracking-wider text-[10px]">
                  <th className="px-4 py-3">Employee</th>
                  <th className="px-4 py-3">Work Mode</th>
                  <th className="px-4 py-3">PC &amp; Logged-In Screen</th>
                  <th className="px-4 py-3">Active App / Window</th>
                  <th className="px-4 py-3">Active Screen</th>
                  <th className="px-4 py-3">Idle Time</th>
                  <th className="px-4 py-3">Mouse / Keys</th>
                  <th className="px-4 py-3">Focus %</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/60 dark:divide-slate-800/60">
                {wfhRows.map((row) => (
                  <tr key={row.emp.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={row.emp.name} color={row.emp.avatarColor} src={row.emp.profileImage} size="sm" />
                        <div>
                          <p className="font-semibold">{row.emp.name}</p>
                          <p className="text-[11px] text-slate-500">{row.emp.id} • {row.emp.department}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {canEditWorkMode ? (
                        <div className="inline-flex rounded-lg border border-slate-200/80 dark:border-slate-700 overflow-hidden">
                          {[
                            { val: 'Remote', label: 'WFH' },
                            { val: 'Hybrid', label: 'Hybrid' },
                            { val: 'On-Site', label: 'On-Site' },
                          ].map((opt) => {
                            const active = row.emp.workMode === opt.val;
                            return (
                              <button
                                key={opt.val}
                                type="button"
                                onClick={() => handleWorkModeChange(row.emp.id, opt.val)}
                                className={`px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition-colors ${
                                  active
                                    ? opt.val === 'Remote'
                                      ? 'bg-cyan-600 text-white'
                                      : opt.val === 'Hybrid'
                                      ? 'bg-indigo-600 text-white'
                                      : 'bg-slate-700 text-white'
                                    : isLight
                                    ? 'bg-white text-slate-600 hover:bg-slate-100'
                                    : 'bg-[#101115] text-slate-400 hover:text-white'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <Badge tone={row.emp.workMode === 'Remote' ? 'sky' : row.emp.workMode === 'Hybrid' ? 'indigo' : 'neutral'}>
                          {row.emp.workMode === 'Remote' ? 'WFH' : row.emp.workMode}
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[200px]">
                      {row.screenInfo || row.deviceHost ? (
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5">
                            <Badge tone={row.trackerSource === 'PC Agent' ? 'sky' : 'neutral'}>
                              {row.trackerSource || 'Web Tab'}
                            </Badge>
                            {row.deviceHost && <span className="font-mono text-[10px] truncate">{row.deviceHost}</span>}
                          </div>
                          {row.screenInfo && <p className="text-[11px] text-slate-500 truncate" title={row.screenInfo}>{row.screenInfo}</p>}
                        </div>
                      ) : (
                        <span className="text-slate-400">Not connected</span>
                      )}
                    </td>
                    <td className="px-4 py-3 max-w-[220px]">
                      {row.activeApp ? (
                        <div>
                          <p className="font-semibold truncate">{row.activeApp}</p>
                          {row.windowTitle && (
                            <p className="text-[11px] text-slate-500 truncate" title={row.windowTitle}>
                              {row.windowTitle}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-500">
                      {row.isWfh ? formatScreenDuration(row.activeSec) : '—'}
                    </td>
                    <td className="px-4 py-3 font-medium text-amber-500">
                      {row.isWfh ? formatScreenDuration(row.idleSec) : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono whitespace-nowrap">
                      {row.mouseCnt.toLocaleString()} / {row.keyCnt.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 font-bold text-indigo-500">
                      {row.isWfh ? `${row.focusPct}%` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          row.status === 'Active'
                            ? 'emerald'
                            : row.status === 'Idle'
                            ? 'amber'
                            : 'neutral'
                        }
                      >
                        {row.status}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {/* 3. Onboarding & Lifecycle */}
      {isPrivileged && tab === 'onboarding' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {visibleOnboarding.length === 0 ? (
            <Card className="p-8 text-center text-xs text-zinc-500 lg:col-span-2">
              No active onboarding checklists assigned to your profile.
            </Card>
          ) : (
            visibleOnboarding.map((track) => {
            const emp = employees.find((e) => e.id === track.employeeId);
            const doneCount = track.steps.filter((s) => s.done).length;
            const pct = Math.round((doneCount / track.steps.length) * 100);
            return (
              <Card key={track.id} className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={emp?.name} color={emp?.avatarColor} size="md" />
                    <div>
                      <h3 className="font-semibold text-base">{emp?.name}</h3>
                      <p className="text-xs text-zinc-400">{track.trackName} • Target {track.targetDate}</p>
                    </div>
                  </div>
                  <Badge tone={pct === 100 ? 'emerald' : 'terracotta'}>{pct}% Complete</Badge>
                </div>

                <div className={`h-2 rounded overflow-hidden ${isLight ? 'bg-[#dcd6c8]' : 'bg-[#282b32]'}`}>
                  <div className="h-full bg-[#465b68] transition-all" style={{ width: `${pct}%` }} />
                </div>

                <div className="space-y-2">
                  {track.steps.map((step) => (
                    <button
                      key={step.id}
                      onClick={() => toggleOnboardingStep(track.id, step.id)}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                        isLight
                          ? 'bg-zinc-50 border-zinc-200 hover:border-zinc-300'
                          : 'bg-[#101115] border-[#24262f] hover:border-[#373a46]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        {step.done ? (
                          <CheckSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-500 shrink-0" />
                        )}
                        <span className={`text-xs ${step.done ? 'line-through text-zinc-500' : 'font-medium'}`}>
                          {step.title}
                        </span>
                      </div>
                      <span className="text-[11px] text-zinc-500 shrink-0">{step.owner}</span>
                    </button>
                  ))}
                </div>
              </Card>
            );
          })
          )}
        </div>
      )}

      {/* 3. Hardware & Asset Tracker */}
      {tab === 'assets' && (
        <Card className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={`border-b ${isLight ? 'bg-zinc-50 border-zinc-200' : 'bg-[#101115] border-[#25272e]'}`}>
              <tr className="text-zinc-500 uppercase tracking-wider text-[10px]">
                <th className="px-4 py-3">Asset ID & Device</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Serial Number</th>
                <th className="px-4 py-3">Assigned To</th>
                <th className="px-4 py-3">Assigned Date</th>
                <th className="px-4 py-3">Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/40">
              {visibleAssets.map((ast) => {
                const owner = employees.find((e) => e.id === ast.assignedTo);
                return (
                  <tr key={ast.id} className="hover:bg-indigo-500/5">
                    <td className="px-4 py-3">
                      <p className="font-semibold">{ast.name}</p>
                      <p className="text-[11px] font-mono text-zinc-500">{ast.id}</p>
                    </td>
                    <td className="px-4 py-3"><Badge tone="neutral">{ast.category}</Badge></td>
                    <td className="px-4 py-3 font-mono text-zinc-400">{ast.serial}</td>
                    <td className="px-4 py-3 font-medium">{owner?.name || ast.assignedTo}</td>
                    <td className="px-4 py-3 font-mono">{ast.assignedDate}</td>
                    <td className="px-4 py-3"><Badge tone="emerald">{ast.condition}</Badge></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {/* Log Hours Modal */}
      <Modal
        open={logModal}
        onClose={() => setLogModal(false)}
        title="Log Project Timesheet"
        subtitle={`Recording work hours for ${currentUser.name}`}
      >
        <form onSubmit={handleAddTimesheet} className="space-y-4">
          <SelectField
            label="Project / Engagement"
            value={tsForm.project}
            onChange={(e) => setTsForm({ ...tsForm, project: e.target.value })}
            options={[
              'Meridian FinTech Core v3',
              'HealthBridge Patient Portal',
              'Trilumina Internal PeopleOS',
              'Cloud FinOps Optimization',
            ]}
          />
          <InputField
            label="Task Description"
            required
            placeholder="e.g., Implemented RBAC middleware unit tests"
            value={tsForm.task}
            onChange={(e) => setTsForm({ ...tsForm, task: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <InputField
              label="Date"
              type="date"
              value={tsForm.date}
              onChange={(e) => setTsForm({ ...tsForm, date: e.target.value })}
            />
            <InputField
              label="Hours"
              type="number"
              step="0.5"
              min="0.5"
              max="16"
              value={tsForm.hours}
              onChange={(e) => setTsForm({ ...tsForm, hours: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <input
              type="checkbox"
              checked={tsForm.billable}
              onChange={(e) => setTsForm({ ...tsForm, billable: e.target.checked })}
              className="accent-indigo-600"
            />
            <span>Billable client hours</span>
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setLogModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Submit Hours</Button>
          </div>
        </form>
      </Modal>

      {/* Assign Asset Modal */}
      <Modal
        open={assetModal}
        onClose={() => setAssetModal(false)}
        title="Assign Studio Asset"
        subtitle="Register laptop, monitor, security key, or studio badge"
      >
        <form onSubmit={handleAddAsset} className="space-y-4">
          <InputField
            label="Device / Asset Name"
            required
            placeholder="e.g., Dell UltraSharp 27 4K"
            value={assetForm.name}
            onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Category"
              value={assetForm.category}
              onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
              options={['Laptop', 'Monitor', 'Security Key', 'Access Badge', 'Mobile Device']}
            />
            <InputField
              label="Serial Number"
              placeholder="Auto-generated if blank"
              value={assetForm.serial}
              onChange={(e) => setAssetForm({ ...assetForm, serial: e.target.value })}
            />
          </div>
          <SelectField
            label="Assign To Employee"
            value={assetForm.assignedTo}
            onChange={(e) => setAssetForm({ ...assetForm, assignedTo: e.target.value })}
            options={employees.map((e) => ({ value: e.id, label: `${e.name} (${e.id})` }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setAssetModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Assign Asset</Button>
          </div>
        </form>
      </Modal>

      {/* Windows PC Tracker Setup Modal */}
      <Modal
        open={pcSetupModal}
        onClose={() => setPcSetupModal(false)}
        title="Install Windows PC Tracker"
        subtitle="Whole-PC screen time & active app monitor for Windows 10 / 11 (no unsafe .bat download)"
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                Recommended: One-Line PowerShell Install (No Browser Block / SmartScreen)
              </span>
              <Badge tone="emerald">Works on All PCs</Badge>
            </div>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
              <li>Click <strong>Copy Install Command</strong> below.</li>
              <li>Press <strong>Win + R</strong> on Windows, paste (<strong>Ctrl + V</strong>), and press <strong>Enter</strong>.</li>
              <li>Sign in once in the popup window. A <strong>Trilumina PC Tracker</strong> shortcut is added to your Desktop.</li>
            </ol>
            <div className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] break-all select-all">
              {trackerInstallCmd}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" onClick={handleCopyInstallCmd}>
                {copiedCmd ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCmd ? 'Copied! Now press Win + R and paste' : 'Copy Install Command'}
              </Button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl border border-slate-300/60 dark:border-white/10 space-y-2">
            <p className="font-semibold">Alternative: Direct PowerShell Script (.ps1)</p>
            <p className="text-slate-500">
              If Win + R is disabled by IT, download the plain PowerShell script, right-click it in Downloads, and choose <strong>Run with PowerShell</strong>.
            </p>
            <a
              href={trackerDownloadUrl}
              download="Trilumina-PC-Tracker.ps1"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-white/15 hover:bg-slate-100 dark:hover:bg-white/5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" /> Download Trilumina-PC-Tracker.ps1
            </a>
          </div>

          <div className="flex justify-end">
            <Button type="button" variant="secondary" onClick={() => setPcSetupModal(false)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
