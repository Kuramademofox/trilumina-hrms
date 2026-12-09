import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, getToken, setToken } from '../api/client';

const HrmsContext = createContext(null);

export function HrmsProvider({ children }) {
  const [authLoading, setAuthLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState(null);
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
  const [holidays, setHolidays] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [payslips, setPayslips] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [objectives, setObjectives] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [timesheets, setTimesheets] = useState([]);
  const [onboarding, setOnboarding] = useState([]);
  const [assets, setAssets] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, type = 'success') => {
    setToast({ id: Date.now(), message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 2900 ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    document.body.classList.toggle('dark-mode', theme === 'dark');
    localStorage.setItem('trilumina_theme', theme);
  }, [theme]);

  const applyBootstrap = useCallback((data) => {
    setCurrentUser(data.user);
    setEmployees(data.employees || []);
    setAttendanceLogs(data.attendanceLogs || []);
    setLeaveRequests(data.leaveRequests || []);
    setHolidays(data.holidays || []);
    setDocuments(data.documents || []);
    setPayslips(data.payslips || []);
    setTickets(data.tickets || []);
    setObjectives(data.objectives || []);
    setReviews(data.reviews || []);
    setTimesheets(data.timesheets || []);
    setOnboarding(data.onboarding || []);
    setAssets(data.assets || []);
    setRolesConfig(data.rolesConfig || {});
    setSecuritySettings(data.securitySettings || {});
    setAuditLogs(data.auditLogs || []);
  }, []);

  const refreshData = useCallback(async () => {
    const data = await api('/api/bootstrap');
    applyBootstrap(data);
    return data;
  }, [applyBootstrap]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }
    refreshData()
      .catch(() => {
        setToken(null);
        setCurrentUser(null);
      })
      .finally(() => setAuthLoading(false));
  }, [refreshData]);

  const login = useCallback(
    async (email, password) => {
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      setActiveSpace('overview');
      await refreshData();
      notify(`Welcome back, ${res.user.name}`);
      return res.user;
    },
    [refreshData, notify]
  );

  const logout = useCallback(() => {
    setToken(null);
    setCurrentUser(null);
    setEmployees([]);
    setActiveSpace('overview');
    notify('Signed out safely');
  }, [notify]);

  useEffect(() => {
    const handler = (e) => {
      setToken(null);
      setCurrentUser(null);
      setEmployees([]);
      setActiveSpace('overview');
      notify(e.detail || 'Session ended. Please sign in again.', 'error');
    };
    window.addEventListener('trilumina:unauthorized', handler);
    return () => window.removeEventListener('trilumina:unauthorized', handler);
  }, [notify]);

  const activeRole = currentUser?.rbacRole || 'Employee';
  const currentRoleDef = rolesConfig[activeRole] || { badge: activeRole, permissions: {} };

  // Only Owner & HR access ALL employees' private info; Manager accesses team workflows (accept/deny) + own private info; Employee accesses ONLY self
  const isOwner = activeRole === 'Owner';
  const isHr = activeRole === 'HR';
  const isManager = activeRole === 'Manager';
  const isAdminOrHr = isOwner || isHr;
  const isPrivileged = isOwner || isHr || isManager;

  const canAccessPrivate = useCallback(
    (targetEmpId) => isAdminOrHr || targetEmpId === currentUser?.id,
    [isAdminOrHr, currentUser?.id]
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

  const navigateTo = useCallback((space, subTab) => {
    setActiveSpace(space);
    if (subTab) {
      setSubTabs((prev) => ({ ...prev, [space]: subTab }));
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
    notify('SQLite database reset to Trilumina sample dataset');
  }, [refreshData, notify]);

  const openShiftLog = attendanceLogs.find(
    (a) => a.employeeId === currentUser?.id && a.date === '2026-12-10' && a.clockOut === '—'
  );
  const clockedInToday = Boolean(openShiftLog);
  const clockInTime = openShiftLog?.clockIn || '—';

  return (
    <HrmsContext.Provider
      value={{
        authLoading,
        authenticated: Boolean(currentUser),
        login,
        logout,
        refreshData,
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
        canAccessPrivate,
        canViewTeamRecord,
        theme,
        setTheme,
        rolesConfig,
        setRolesConfig,
        securitySettings,
        setSecuritySettings,
        employees,
        setEmployees,
        updateEmployee,
        attendanceLogs,
        setAttendanceLogs,
        leaveRequests,
        setLeaveRequests,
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
        auditLogs,
        logAudit,
        clockedInToday,
        clockInTime,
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
