import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { api, getToken, setToken } from '../api/client';
import { getTodayIst } from '../utils/istDate';

const HrmsContext = createContext(null);

export const DEFAULT_MANAGER_POLICY = {
  rosterScope: 'employees_only',
  allowedSpaces: {
    overview: true,
    people: true,
    todos: true,
    attdashboard: true,
    tasksheet: true,
    leads: true,
    itadmin: true,
    holidays: true,
    attendance: true,
    tracking: true,
    screentime: true,
    payroll: true,
    vault: true,
    performance: true,
    tickets: true,
  },
  canViewPersonalDetails: false,
  canEditPersonalDetails: false,
  canViewSalaries: false,
  canEditSalariesAndPayroll: false,
  canChangeWorkMode: false,
  canMarkAttendance: true,
  canApproveEarlyLogout: true,
  canApproveLeaves: false,
  canManagePerformance: true,
};

export const SPACE_PERM_MAP = {
  overview: 'dashboard',
  people: 'directory',
  todos: 'dashboard',
  leads: 'dashboard',
  tasksheet: 'dashboard',
  attdashboard: 'attendance',
  ownersheet: 'attendance',
  itadmin: 'tracking',
  holidays: 'attendance',
  attendance: 'attendance',
  tracking: 'tracking',
  screentime: 'tracking',
  payroll: 'payroll',
  vault: 'vault',
  performance: 'performance',
  tickets: 'tickets',
  security: 'rbac',
};

const CACHED_USER_KEY = 'trilumina_cached_user';
function readCachedUser() {
  try {
    if (!getToken()) return null;
    const raw = localStorage.getItem(CACHED_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
function writeCachedUser(user) {
  try {
    if (user) localStorage.setItem(CACHED_USER_KEY, JSON.stringify(user));
    else localStorage.removeItem(CACHED_USER_KEY);
  } catch {}
}

export function HrmsProvider({ children }) {
  const [authLoading, setAuthLoading] = useState(() => Boolean(getToken() && !readCachedUser()));
  const [currentUser, setCurrentUser] = useState(() => readCachedUser());
  const [activeSpace, setActiveSpace] = useState('overview');
  const [subTabs, setSubTabs] = useState({
    time: 'attendance',
    payroll: 'payslips',
    growth: 'okrs',
    security: 'rbac',
  });
  const [theme, setTheme] = useState(() => localStorage.getItem('trilumina_theme') || 'light');

  const [rolesConfig, setRolesConfig] = useState({});
  const [securitySettings, setSecuritySettings] = useState({});
  const [employees, setEmployees] = useState([]);
  const [attendanceLogs, setAttendanceLogs] = useState([]);
  const [leaveRequests, setLeaveRequests] = useState([]);
  const [earlyLogoutRequests, setEarlyLogoutRequests] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [objectives, setObjectives] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [onboarding, setOnboarding] = useState([]);
  const [assets, setAssets] = useState([]);
  const [wfhActivity, setWfhActivity] = useState([]);
  const [todos, setTodos] = useState([]);
  const [leads, setLeads] = useState([]);
  const [taskSheet, setTaskSheet] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState('');
  const syncInFlightRef = useRef(null);
  const [toast, setToast] = useState(null);
  const [wfhLive, setWfhLive] = useState({
    isWfhEligible: false,
    status: 'Active',
    activeDelta: 0,
    idleDelta: 0,
    mouseDelta: 0,
    keyDelta: 0,
  });

  const notify = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    const isDarkTheme = theme === 'dark';
    document.documentElement.classList.toggle('dark-mode', isDarkTheme);
    document.documentElement.classList.toggle('dark', isDarkTheme);
    document.body.classList.toggle('dark-mode', isDarkTheme);
    document.body.classList.toggle('dark', isDarkTheme);
    document.documentElement.style.colorScheme = isDarkTheme ? 'dark' : 'light';
    localStorage.setItem('trilumina_theme', theme);
  }, [theme]);

  const applyBootstrap = useCallback((data) => {
    setCurrentUser(data.user);
    writeCachedUser(data.user);
    setEmployees(data.employees || []);
    setAttendanceLogs(data.attendanceLogs || []);
    setLeaveRequests(data.leaveRequests || []);
    setEarlyLogoutRequests(data.earlyLogoutRequests || []);
    setHolidays(data.holidays || []);
    setDocuments(data.documents || []);
    setPayslips(data.payslips || []);
    setTickets(data.tickets || []);
    setObjectives(data.objectives || []);
    setReviews(data.reviews || []);
    setTimesheets(data.timesheets || []);
    setOnboarding(data.onboarding || []);
    setAssets(data.assets || []);
    setWfhActivity(data.wfhActivity || []);
    setTodos(data.todos || []);
    setLeads(data.leads || []);
    setTaskSheet(data.taskSheet || []);
    setRolesConfig(data.rolesConfig || {});
    setSecuritySettings(data.securitySettings || {});
    setAuditLogs(data.auditLogs || []);
    setLastSyncedAt(
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Etc/GMT+5',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(new Date())
    );
  }, []);

  const refreshData = useCallback(async () => {
    if (syncInFlightRef.current) return syncInFlightRef.current;
    setSyncing(true);
    const reqPromise = api('/api/bootstrap')
      .then((data) => {
        applyBootstrap(data);
        return data;
      })
      .finally(() => {
        syncInFlightRef.current = null;
        setSyncing(false);
      });
    syncInFlightRef.current = reqPromise;
    return reqPromise;
  }, [applyBootstrap]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      writeCachedUser(null);
      setCurrentUser(null);
      setAuthLoading(false);
      return;
    }
    let cancelled = false;
    refreshData()
      .catch(async (err) => {
        if (cancelled) return;
        if (err?.status === 401 || err?.status === 403) {
          setToken(null);
          writeCachedUser(null);
          setCurrentUser(null);
          return;
        }
        // Transient cold-start / network error: retry once before giving up, never wipe valid JWT
        await new Promise((r) => setTimeout(r, 900));
        if (cancelled) return;
        try {
          await refreshData();
        } catch (retryErr) {
          if (!cancelled && (retryErr?.status === 401 || retryErr?.status === 403)) {
            setToken(null);
            writeCachedUser(null);
            setCurrentUser(null);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshData]);

  const clearPendingTelemetry = useCallback((ownerId = null) => {
    pendingRef.current = {
      ownerId,
      activeSecondsDelta: 0,
      idleSecondsDelta: 0,
      mouseEventsDelta: 0,
      keyEventsDelta: 0,
      lastInputAt: Date.now(),
      lastMousePulseAt: 0,
      status: 'Active',
    };
  }, []);

  const login = useCallback(
    async (email, password) => {
      clearPendingTelemetry(null);
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      writeCachedUser(res.user);
      setCurrentUser(res.user);
      clearPendingTelemetry(res.user?.id || null);
      setActiveSpace('overview');
      await refreshData();
      notify(`Welcome back, ${res.user.name}`);
      return res.user;
    },
    [refreshData, notify, clearPendingTelemetry]
  );

  const logout = useCallback(() => {
    clearPendingTelemetry(null);
    setToken(null);
    writeCachedUser(null);
    setCurrentUser(null);
    setEmployees([]);
    setWfhActivity([]);
    setActiveSpace('overview');
    notify('Signed out safely');
  }, [notify, clearPendingTelemetry]);

  useEffect(() => {
    const handler = (e) => {
      clearPendingTelemetry(null);
      setToken(null);
      writeCachedUser(null);
      setCurrentUser(null);
      setEmployees([]);
      setWfhActivity([]);
      setActiveSpace('overview');
      notify(e.detail || 'Session ended. Please sign in again.', 'error');
    };
    const storageHandler = (e) => {
      if (e.key === 'trilumina_auth_token') {
        clearPendingTelemetry(null);
        if (!e.newValue) {
          writeCachedUser(null);
          setCurrentUser(null);
          setEmployees([]);
          setWfhActivity([]);
        } else {
          refreshData().catch(() => {});
        }
      }
    };
    window.addEventListener('trilumina:unauthorized', handler);
    window.addEventListener('storage', storageHandler);
    return () => {
      window.removeEventListener('trilumina:unauthorized', handler);
      window.removeEventListener('storage', storageHandler);
    };
  }, [notify, refreshData, clearPendingTelemetry]);

  const activeRole = currentUser?.rbacRole || 'Employee';
  const currentRoleDef = rolesConfig[activeRole] || { badge: activeRole, permissions: {} };

  // Owner controls what Manager sees & accesses via managerPolicy (default = strictly locked to Owner-only).
  const isOwner = activeRole === 'Owner';
  const isHr = activeRole === 'HR';
  const isManager = activeRole === 'Manager';
  const isAdminOrHr = isOwner || isHr;
  const isPrivileged = isOwner || isHr || isManager;

  const managerPolicy = {
    ...DEFAULT_MANAGER_POLICY,
    ...(securitySettings?.managerPolicy || {}),
    allowedSpaces: {
      ...DEFAULT_MANAGER_POLICY.allowedSpaces,
      ...(securitySettings?.managerPolicy?.allowedSpaces || {}),
    },
  };

  const canViewPersonal = isOwner || (isManager && Boolean(managerPolicy.canViewPersonalDetails));
  const canEditPersonal = isOwner || (isManager && Boolean(managerPolicy.canEditPersonalDetails));
  const canViewSalaries = isOwner || (isManager && Boolean(managerPolicy.canViewSalaries));
  const canEditPayroll = isOwner || (isManager && Boolean(managerPolicy.canEditSalariesAndPayroll));
  const canEditWorkMode = isOwner || (isManager && Boolean(managerPolicy.canChangeWorkMode));
  const canMarkAttendance = isOwner || isHr || (isManager && Boolean(managerPolicy.canMarkAttendance));
  const canApproveEarlyLogout = isOwner || (isManager && Boolean(managerPolicy.canApproveEarlyLogout));
  const canApproveLeaves = isOwner || (isManager && Boolean(managerPolicy.canApproveLeaves));
  const canManagePerformance = isOwner || isHr || (isManager && Boolean(managerPolicy.canManagePerformance));

  const staffEmployees = isManager
    ? employees.filter((e) => {
        if (e.rbacRole === 'Owner') return false;
        if (managerPolicy.rosterScope === 'all_non_owners') return true;
        if (managerPolicy.rosterScope === 'department_only') {
          return e.rbacRole === 'Employee' && e.department === currentUser?.department;
        }
        return e.rbacRole === 'Employee';
      })
    : employees.filter((e) => e.rbacRole !== 'Owner');

  const canAccessPrivate = useCallback(
    (targetEmpId) => canViewPersonal || targetEmpId === currentUser?.id,
    [canViewPersonal, currentUser?.id]
  );

  const canViewTeamRecord = useCallback(
    (targetEmpId) => isPrivileged || targetEmpId === currentUser?.id,
    [isPrivileged, currentUser?.id]
  );

  const can = useCallback(
    (moduleId, action = 'view') => {
      return Boolean(currentRoleDef?.permissions?.[moduleId]?.[action]);
    },
    [currentRoleDef]
  );

  const canAccessSpace = useCallback(
    (spaceId) => {
      if (spaceId === 'ownersheet' && !isOwner) return false;
      const permMod = SPACE_PERM_MAP[spaceId] || 'dashboard';
      if (!can(permMod, 'view')) return false;
      if (isManager && Object.prototype.hasOwnProperty.call(managerPolicy.allowedSpaces, spaceId)) {
        return managerPolicy.allowedSpaces[spaceId] !== false;
      }
      return true;
    },
    [can, isManager, isOwner, managerPolicy.allowedSpaces]
  );

  const navigateTo = useCallback((space, subTab) => {
    let nextSpace = space;
    if (space === 'time') nextSpace = subTab === 'tracking' ? 'tracking' : subTab === 'wfh' ? 'screentime' : 'attendance';
    if (space === 'growth') nextSpace = subTab === 'tickets' ? 'tickets' : 'performance';
    if (space === 'payroll' && (subTab === 'vault' || subTab === 'statutory')) nextSpace = 'vault';
    setActiveSpace(nextSpace);
    if (subTab) {
      setSubTabs((prev) => ({ ...prev, [nextSpace]: subTab, [space]: subTab }));
    }
  }, []);

  const logAudit = useCallback(async (action, target, severity = 'Info') => {
    try {
      await api('/api/audit', {
        method: 'POST',
        body: JSON.stringify({ action, target, severity }),
      });
    } catch {
      // non-fatal
    }
  }, []);

  const updateEmployee = useCallback(
    async (empId, updater) => {
      const currentTarget = employees.find((e) => e.id === empId);
      const nextObj =
        typeof updater === 'function'
          ? updater(currentTarget)
          : { ...currentTarget, ...updater };
      await api(`/api/employees/${empId}`, {
        method: 'PUT',
        body: JSON.stringify(nextObj),
      });
      await refreshData();
    },
    [employees, refreshData]
  );

  const resetDemoData = useCallback(async () => {
    await api('/api/admin/reset', { method: 'POST' });
    await refreshData();
    notify('Turso Cloud workspace restored cleanly');
  }, [refreshData, notify]);

  const todayIst = getTodayIst();
  const todayLogs = attendanceLogs.filter(
    (a) => a.employeeId === currentUser?.id && a.date === todayIst
  );
  // Open shift tracking (09:00 AM - 06:00 PM EST / 7:30 PM - 4:30 AM IST)
  const openShiftLog = attendanceLogs.find((a) => a.employeeId === currentUser?.id && a.clockOut === '—') || null;
  const todayShiftLog = openShiftLog || todayLogs[0] || null;
  const clockedInToday = Boolean(openShiftLog);
  const clockInTime = openShiftLog?.clockIn || '—';
  const onBreakToday = Boolean(openShiftLog?.breakStartedAt);
  const breakStartedAt = openShiftLog?.breakStartedAt || '';
  const breakMinutesToday = Number(openShiftLog?.breakMinutes || 0);

  const clockAction = useCallback(
    async (action) => {
      const res = await api('/api/attendance/clock', {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await refreshData();
      if (action === 'in') {
        notify(`Clocked in at ${res.clockInTime} EST (${res.status})`);
      } else if (action === 'break_start') {
        notify(`Break started at ${res.breakStartedAt} EST (shift paused)`);
      } else if (action === 'break_end') {
        notify(`Resumed work at ${res.resumedAt} EST • Total break: ${res.totalBreakMinutes}m`);
      } else {
        notify(
          `Shift ended at ${res.clockOutTime} EST • Net worked: ${res.worked}${
            res.lunchExempted ? ' (1h lunch exempted)' : ''
          }`
        );
      }
      return res;
    },
    [refreshData, notify]
  );

  // Global privacy-safe screen & activity tracker (live across On-Site, Hybrid & Remote)
  const wfhEligible = Boolean(currentUser);
  const pendingRef = useRef({
    ownerId: null,
    activeSecondsDelta: 0,
    idleSecondsDelta: 0,
    mouseEventsDelta: 0,
    keyEventsDelta: 0,
    lastInputAt: Date.now(),
    lastMousePulseAt: 0,
    status: 'Active',
  });

  useEffect(() => {
    if (!wfhEligible || !currentUser?.id) {
      clearPendingTelemetry(null);
      setWfhLive({
        isWfhEligible: false,
        status: currentUser?.workMode || 'On-Site',
        activeDelta: 0,
        idleDelta: 0,
        mouseDelta: 0,
        keyDelta: 0,
      });
      return;
    }

    const activeUid = currentUser.id;
    clearPendingTelemetry(activeUid);
    const IDLE_THRESHOLD_MS = 45000;

    const onMouseActivity = (throttled) => {
      const now = Date.now();
      pendingRef.current.lastInputAt = now;
      if (!throttled || now - pendingRef.current.lastMousePulseAt >= 500) {
        pendingRef.current.mouseEventsDelta += 1;
        pendingRef.current.lastMousePulseAt = now;
      }
      pendingRef.current.status = 'Active';
    };

    const handleMouseMove = () => onMouseActivity(true);
    const handleMouseClick = () => onMouseActivity(false);
    // Count distinct keypress presence only — never read event.key or held-key repeats
    const handleKeyActivity = (e) => {
      if (e?.repeat) return;
      pendingRef.current.lastInputAt = Date.now();
      pendingRef.current.keyEventsDelta += 1;
      pendingRef.current.status = 'Active';
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseClick, { passive: true });
    window.addEventListener('wheel', handleMouseMove, { passive: true });
    window.addEventListener('touchstart', handleMouseClick, { passive: true });
    window.addEventListener('keydown', handleKeyActivity, { passive: true });

    const tickId = setInterval(() => {
      if (pendingRef.current.ownerId !== activeUid) return;
      const now = Date.now();
      const hidden = document.visibilityState === 'hidden';
      const isIdle = hidden || now - pendingRef.current.lastInputAt > IDLE_THRESHOLD_MS;
      if (isIdle) {
        pendingRef.current.idleSecondsDelta += 1;
        pendingRef.current.status = 'Idle';
      } else {
        pendingRef.current.activeSecondsDelta += 1;
        pendingRef.current.status = 'Active';
      }
      setWfhLive({
        isWfhEligible: true,
        status: pendingRef.current.status,
        activeDelta: pendingRef.current.activeSecondsDelta,
        idleDelta: pendingRef.current.idleSecondsDelta,
        mouseDelta: pendingRef.current.mouseEventsDelta,
        keyDelta: pendingRef.current.keyEventsDelta,
      });
    }, 1000);

    const flushHeartbeat = async () => {
      if (pendingRef.current.ownerId !== activeUid) return;
      const snap = { ...pendingRef.current };
      if (
        snap.activeSecondsDelta === 0 &&
        snap.idleSecondsDelta === 0 &&
        snap.mouseEventsDelta === 0 &&
        snap.keyEventsDelta === 0
      ) {
        return;
      }
      pendingRef.current.activeSecondsDelta = 0;
      pendingRef.current.idleSecondsDelta = 0;
      pendingRef.current.mouseEventsDelta = 0;
      pendingRef.current.keyEventsDelta = 0;

      try {
        const res = await api('/api/wfh/heartbeat', {
          method: 'POST',
          body: JSON.stringify({
            employeeId: activeUid,
            activeSecondsDelta: snap.activeSecondsDelta,
            idleSecondsDelta: snap.idleSecondsDelta,
            mouseEventsDelta: snap.mouseEventsDelta,
            keyEventsDelta: snap.keyEventsDelta,
            status: snap.status,
            activeApp: 'Chrome Tab',
            windowTitle: typeof document !== 'undefined' ? document.title : 'Trilumina HRMS',
            screenInfo:
              typeof window !== 'undefined'
                ? `Browser (${window.screen?.width || 0}x${window.screen?.height || 0})`
                : 'Browser',
            trackerSource: 'Web Tab',
          }),
        });
        if (res?.tracked && res.activity && res.activity.employeeId === activeUid) {
          setWfhActivity((prev) => {
            const idx = prev.findIndex((item) => item.id === res.activity.id);
            if (idx >= 0) {
              const next = [...prev];
              next[idx] = res.activity;
              return next;
            }
            return [res.activity, ...prev];
          });
          setWfhLive({
            isWfhEligible: true,
            status: res.activity.status,
            activeDelta: pendingRef.current.activeSecondsDelta,
            idleDelta: pendingRef.current.idleSecondsDelta,
            mouseDelta: pendingRef.current.mouseEventsDelta,
            keyDelta: pendingRef.current.keyEventsDelta,
          });
        }
      } catch (err) {
        if (err?.status !== 409 && pendingRef.current.ownerId === activeUid) {
          // restore unsent deltas only if same user session and not account-switch conflict
          pendingRef.current.activeSecondsDelta += snap.activeSecondsDelta;
          pendingRef.current.idleSecondsDelta += snap.idleSecondsDelta;
          pendingRef.current.mouseEventsDelta += snap.mouseEventsDelta;
          pendingRef.current.keyEventsDelta += snap.keyEventsDelta;
        }
      }
    };

    const syncId = setInterval(flushHeartbeat, 4000);
    const onHide = () => {
      if (document.visibilityState === 'hidden') flushHeartbeat();
    };
    document.addEventListener('visibilitychange', onHide);

    return () => {
      clearInterval(tickId);
      clearInterval(syncId);
      clearPendingTelemetry(null);
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseClick);
      window.removeEventListener('wheel', handleMouseMove);
      window.removeEventListener('touchstart', handleMouseClick);
      window.removeEventListener('keydown', handleKeyActivity);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [wfhEligible, currentUser?.id, currentUser?.workMode, clearPendingTelemetry]);

  // High-frequency live pulse (3s screen time / mouse / keys / clock-in) + 30s full bootstrap sync
  useEffect(() => {
    if (!currentUser?.id) return;
    let pulseInFlight = false;
    const pollPulse = async () => {
      if (document.visibilityState !== 'visible' || pulseInFlight || syncInFlightRef.current) return;
      pulseInFlight = true;
      try {
        const res = await api('/api/live-pulse');
        if (Array.isArray(res?.wfhActivity)) {
          setWfhActivity((prev) => {
            const byId = new Map(prev.map((w) => [w.id, w]));
            for (const row of res.wfhActivity) byId.set(row.id, row);
            return Array.from(byId.values());
          });
        }
        if (Array.isArray(res?.attendanceLogs)) {
          setAttendanceLogs((prev) => {
            const byId = new Map(prev.map((a) => [a.id, a]));
            for (const row of res.attendanceLogs) byId.set(row.id, row);
            return Array.from(byId.values());
          });
        }
        setLastSyncedAt(
          new Intl.DateTimeFormat('en-GB', {
            timeZone: 'Etc/GMT+5',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        // non-fatal transient poll error
      } finally {
        pulseInFlight = false;
      }
    };

    const pollFull = () => {
      if (document.visibilityState === 'visible') {
        refreshData().catch(() => {});
      }
    };
    const pulseId = setInterval(pollPulse, 3000);
    const fullId = setInterval(pollFull, 30000);
    window.addEventListener('focus', pollFull);
    document.addEventListener('visibilitychange', pollFull);
    return () => {
      clearInterval(pulseId);
      clearInterval(fullId);
      window.removeEventListener('focus', pollFull);
      document.removeEventListener('visibilitychange', pollFull);
    };
  }, [currentUser?.id, refreshData]);

  return (
    <HrmsContext.Provider
      value={{
        authLoading,
        authenticated: Boolean(currentUser),
        login,
        logout,
        refreshData,
        syncing,
        lastSyncedAt,
        activeSpace,
        setActiveSpace,
        subTabs,
        setSubTabs,
        navigateTo,
        activeRole,
        currentRoleDef,
        currentUser,
        isOwner,
        isHr,
        isManager,
        isAdminOrHr,
        isPrivileged,
        managerPolicy,
        canViewPersonal,
        canEditPersonal,
        canViewSalaries,
        canEditPayroll,
        canEditWorkMode,
        canMarkAttendance,
        canApproveEarlyLogout,
        canApproveLeaves,
        canManagePerformance,
        canAccessSpace,
        canAccessPrivate,
        canViewTeamRecord,
        theme,
        setTheme,
        rolesConfig,
        setRolesConfig,
        securitySettings,
        setSecuritySettings,
        employees,
        staffEmployees,
        setEmployees,
        updateEmployee,
        attendanceLogs,
        setAttendanceLogs,
        leaveRequests,
        setLeaveRequests,
        earlyLogoutRequests,
        setEarlyLogoutRequests,
        holidays,
        setHolidays,
        documents,
        setDocuments,
        payslips,
        setPayslips,
        tickets,
        setTickets,
        objectives,
        setObjectives,
        reviews,
        setReviews,
        timesheets,
        setTimesheets,
        onboarding,
        setOnboarding,
        assets,
        setAssets,
        wfhActivity,
        wfhLive,
        todos,
        leads,
        taskSheet,
        auditLogs,
        logAudit,
        clockedInToday,
        clockInTime,
        todayShiftLog,
        onBreakToday,
        breakStartedAt,
        breakMinutesToday,
        clockAction,
        can,
        notify,
        toast,
        resetDemoData,
      }}
    >
      {children}
    </HrmsContext.Provider>
  );
}

export function useHrms() {
  const ctx = useContext(HrmsContext);
  if (!ctx) throw new Error('useHrms must be used inside HrmsProvider');
  return ctx;
}
