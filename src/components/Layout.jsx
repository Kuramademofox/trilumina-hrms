import React, { useState, useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarClock,
  Landmark,
  Target,
  ShieldCheck,
  Search,
  Sun,
  Moon,
  Menu,
  X,
  LogIn,
  LogOut,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Lock,
  Power,
  KeyRound,
  Monitor,
  Clock,
  FolderLock,
  LifeBuoy,
  CalendarDays,
  ListTodo,
  Briefcase,
  BarChart2,
  Cpu,
  Table2,
  ClipboardList,
  Coffee,
  Play,
  RefreshCw,
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { api } from '../api/client';
import { COMPANY_INFO } from '../data/mockData';
import { Avatar, Badge, Modal, InputField, Button } from './UI';

const NAV_GROUPS = [
  {
    title: 'Core',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard, permMod: 'dashboard', activeBg: 'from-indigo-500 to-violet-500 shadow-indigo-500/30', iconBg: 'text-indigo-300' },
      { id: 'people', label: 'Employee Directory', icon: Users, permMod: 'directory', activeBg: 'from-cyan-500 to-blue-600 shadow-cyan-500/30', iconBg: 'text-cyan-300' },
      { id: 'todos', label: 'My To-Do List', icon: ListTodo, permMod: 'dashboard', nonOwnerOnly: true, activeBg: 'from-emerald-500 to-cyan-500 shadow-emerald-500/30', iconBg: 'text-emerald-300' },
    ],
  },
  {
    title: 'Dashboards & CRM',
    items: [
      { id: 'attdashboard', label: 'Attendance Dashboard', icon: BarChart2, permMod: 'attendance', activeBg: 'from-violet-500 to-indigo-600 shadow-violet-500/30', iconBg: 'text-violet-300' },
      { id: 'ownersheet', label: 'Attendance Sheet', icon: Table2, permMod: 'attendance', ownerOnly: true, activeBg: 'from-teal-500 to-emerald-600 shadow-teal-500/30', iconBg: 'text-teal-300' },
      { id: 'tasksheet', label: 'Task Sheet', icon: ClipboardList, permMod: 'dashboard', activeBg: 'from-cyan-500 to-teal-500 shadow-cyan-500/30', iconBg: 'text-cyan-300' },
      { id: 'leads', label: 'Leads DB', icon: Briefcase, permMod: 'dashboard', activeBg: 'from-sky-500 to-indigo-600 shadow-sky-500/30', iconBg: 'text-sky-300' },
      { id: 'itadmin', label: 'IT Admin', icon: Cpu, permMod: 'tracking', privilegedOnly: true, activeBg: 'from-cyan-500 to-teal-600 shadow-cyan-500/30', iconBg: 'text-cyan-300' },
    ],
  },
  {
    title: 'Time & Activity',
    items: [
      { id: 'holidays', label: 'Holidays', icon: CalendarDays, permMod: 'attendance', activeBg: 'from-amber-500 to-pink-500 shadow-amber-500/30', iconBg: 'text-amber-300' },
      { id: 'attendance', label: 'Attendance & Leave', icon: CalendarClock, permMod: 'attendance', activeBg: 'from-amber-500 to-orange-500 shadow-amber-500/30', iconBg: 'text-amber-300' },
      { id: 'tracking', label: 'Working Hours', icon: Clock, permMod: 'tracking', activeBg: 'from-emerald-500 to-teal-500 shadow-emerald-500/30', iconBg: 'text-emerald-300' },
      { id: 'screentime', label: 'Screen Time (WFH)', icon: Monitor, permMod: 'tracking', privilegedOnly: true, activeBg: 'from-cyan-500 to-indigo-500 shadow-cyan-500/30', iconBg: 'text-cyan-300' },
    ],
  },
  {
    title: 'Compensation & Docs',
    items: [
      { id: 'payroll', label: 'Payroll & Tax', icon: Landmark, permMod: 'payroll', activeBg: 'from-emerald-500 to-indigo-600 shadow-emerald-500/30', iconBg: 'text-emerald-300' },
      { id: 'vault', label: 'Statutory & Vault', icon: FolderLock, permMod: 'vault', activeBg: 'from-violet-500 to-purple-600 shadow-violet-500/30', iconBg: 'text-violet-300' },
    ],
  },
  {
    title: 'Growth & Support',
    items: [
      { id: 'performance', label: 'Goals & Performance', icon: Target, permMod: 'performance', activeBg: 'from-fuchsia-500 to-pink-500 shadow-fuchsia-500/30', iconBg: 'text-fuchsia-300' },
      { id: 'tickets', label: 'HR Helpdesk', icon: LifeBuoy, permMod: 'tickets', activeBg: 'from-sky-500 to-blue-600 shadow-sky-500/30', iconBg: 'text-sky-300' },
      { id: 'security', label: 'Security & RBAC', icon: ShieldCheck, permMod: 'rbac', privilegedOnly: true, hideIfDenied: true, activeBg: 'from-rose-500 to-pink-600 shadow-rose-500/30', iconBg: 'text-rose-300' },
    ],
  },
];

// Extracted outside Layout so re-renders (e.g., 2s WFH ticks or search) never reset sidebar scrollTop
function SidebarRail({
  isMobileDrawer = false,
  activeSpace,
  setActiveSpace,
  setMobileOpen,
  can,
  canAccessSpace,
  isPrivileged,
  isOwner,
  pendingLeavesCount,
  openTicketsCount,
  pendingTodosCount,
  currentUser,
  activeRole,
  onOpenPassword,
  onLogout,
}) {
  return (
    <div className="flex flex-col h-full text-slate-100 select-none">
      {/* Brand Header */}
      <div
        className={`h-16 px-4 border-b border-white/10 flex items-center shrink-0 ${
          isMobileDrawer ? 'justify-between' : 'justify-center group-hover/sidebar:justify-between'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-pink-500 text-white font-serif text-xl font-bold flex items-center justify-center shadow-md shadow-indigo-500/30 shrink-0">
            T
          </div>
          <div
            className={
              isMobileDrawer
                ? 'block'
                : 'hidden group-hover/sidebar:block whitespace-nowrap overflow-hidden'
            }
          >
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-tight text-white">Trilumina</span>
              <span className="font-serif italic text-xs text-cyan-300">PeopleOS</span>
            </div>
            <p className="text-[10px] tracking-wider uppercase text-indigo-300/80 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Turso Cloud Live
            </p>
          </div>
        </div>
        {isMobileDrawer && (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-lg text-indigo-200 hover:bg-white/10 cursor-pointer"
            aria-label="Close mobile menu"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Nav Items (preserves scroll position cleanly across renders) */}
      <nav className="flex-1 px-2.5 py-4 space-y-4 overflow-y-auto overflow-x-hidden">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.ownerOnly && !isOwner) return false;
            if (item.privilegedOnly && !isPrivileged) return false;
            if (item.nonOwnerOnly && isOwner) return false;
            if (!canAccessSpace(item.id)) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title} className="space-y-1">
              <p
                className={`px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-300/60 whitespace-nowrap ${
                  isMobileDrawer ? 'block' : 'hidden group-hover/sidebar:block'
                }`}
              >
                {group.title}
              </p>
              {!isMobileDrawer && (
                <div className="mx-3 my-1.5 h-px bg-white/10 group-hover/sidebar:hidden" />
              )}
              {visibleItems.map((space) => {
                const Icon = space.icon;
                const allowed = can(space.permMod, 'view');
                const active = activeSpace === space.id;
                const label =
                  space.id === 'people' && !isPrivileged
                    ? 'My Profile'
                    : space.id === 'tracking' && !isPrivileged
                    ? 'Work Hours & Screen'
                    : space.label;

                let badge = null;
                if (space.id === 'attendance' && pendingLeavesCount > 0) badge = pendingLeavesCount;
                if (space.id === 'tickets' && openTicketsCount > 0) badge = openTicketsCount;
                if (space.id === 'todos' && pendingTodosCount > 0) badge = pendingTodosCount;

                return (
                  <button
                    key={space.id}
                    disabled={!allowed}
                    title={label}
                    onClick={() => {
                      setActiveSpace(space.id);
                      setMobileOpen(false);
                    }}
                    className={`relative w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      isMobileDrawer
                        ? 'justify-between'
                        : 'justify-center group-hover/sidebar:justify-between'
                    } ${
                      active
                        ? `bg-gradient-to-r ${space.activeBg} text-white shadow-md`
                        : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : space.iconBg}`} />
                      <span
                        className={`truncate whitespace-nowrap ${
                          isMobileDrawer ? 'inline' : 'hidden group-hover/sidebar:inline'
                        }`}
                      >
                        {label}
                      </span>
                    </span>

                    {!isMobileDrawer && badge !== null && (
                      <span className="w-2 h-2 rounded-full bg-pink-400 absolute top-2 right-2.5 group-hover/sidebar:hidden" />
                    )}

                    <span className={isMobileDrawer ? 'inline-flex' : 'hidden group-hover/sidebar:inline-flex'}>
                      {!allowed ? (
                        <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                      ) : badge !== null ? (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            active
                              ? 'bg-white/25 text-white'
                              : 'bg-pink-500/25 text-pink-200 border border-pink-400/30'
                          }`}
                        >
                          {badge}
                        </span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Authenticated User Footer */}
      <div className="p-3 border-t border-white/10 bg-black/20 space-y-3 shrink-0">
        <div
          className={`flex items-center gap-2.5 ${
            isMobileDrawer ? 'justify-start' : 'justify-center group-hover/sidebar:justify-start'
          }`}
        >
          <Avatar name={currentUser.name} color={currentUser.avatarColor} src={currentUser.profileImage} size="sm" />
          <div
            className={`min-w-0 flex-1 ${
              isMobileDrawer ? 'block' : 'hidden group-hover/sidebar:block'
            }`}
          >
            <div className="flex items-center justify-between gap-1.5">
              <p className="text-xs font-semibold truncate text-white">{currentUser.name}</p>
              <Badge tone="terracotta">{activeRole}</Badge>
            </div>
            <p className="text-[11px] text-indigo-200/70 truncate">{currentUser.email}</p>
          </div>
        </div>

        <div className={`gap-2 ${isMobileDrawer ? 'flex' : 'hidden group-hover/sidebar:flex'}`}>
          <button
            onClick={() => {
              setMobileOpen(false);
              onOpenPassword();
            }}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-white/15 bg-white/5 text-indigo-100 hover:bg-white/15 text-[11px] font-semibold cursor-pointer"
          >
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button
            onClick={onLogout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-[11px] font-semibold cursor-pointer"
          >
            <Power className="w-3 h-3" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Layout({ children, globalSearch, setGlobalSearch }) {
  const {
    activeSpace,
    setActiveSpace,
    activeRole,
    currentUser,
    isOwner,
    isPrivileged,
    canAccessPrivate,
    canViewTeamRecord,
    theme,
    setTheme,
    can,
    canAccessSpace,
    leaveRequests,
    tickets,
    todos,
    clockedInToday,
    clockInTime,
    todayShiftLog,
    onBreakToday,
    breakStartedAt,
    clockAction,
    wfhLive,
    navigateTo,
    refreshData,
    syncing,
    lastSyncedAt,
    logout,
    notify,
    toast,
    resetDemoData,
  } = useHrms();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdModal, setPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [earlyModal, setEarlyModal] = useState(false);
  const [earlyForm, setEarlyForm] = useState({ requestedTime: '', reason: '', shiftDate: '' });
  const searchInputRef = useRef(null);
  const isDark = theme === 'dark';

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const pendingLeavesCount = leaveRequests.filter(
    (l) => l.status === 'Pending' && canViewTeamRecord(l.employeeId)
  ).length;
  const openTicketsCount = tickets.filter(
    (t) => t.status !== 'Resolved' && canAccessPrivate(t.requesterId)
  ).length;
  const pendingTodosCount = isOwner ? 0 : todos.filter((td) => !td.done).length;

  const shiftCompletedToday = Boolean(todayShiftLog && todayShiftLog.clockOut && todayShiftLog.clockOut !== '—');

  const runClockAction = async (action) => {
    try {
      await clockAction(action);
    } catch (err) {
      if (action === 'out' && err.data?.requiresEarlyLogoutApproval) {
        setEarlyForm({
          requestedTime: err.data.currentTime || '02:00',
          shiftDate: err.data.shiftDate || todayShiftLog?.date || '',
          reason: '',
        });
        setEarlyModal(true);
      }
      notify(err.message, 'error');
    }
  };

  const handleSubmitEarlyLogout = async (e) => {
    e.preventDefault();
    if (!earlyForm.reason.trim()) return;
    try {
      await api('/api/early-logout-requests', {
        method: 'POST',
        body: JSON.stringify(earlyForm),
      });
      await refreshData();
      notify('Early logout request sent to Manager / Owner (salary deduction applies upon approval)');
      setEarlyModal(false);
      setEarlyForm({ requestedTime: '', reason: '', shiftDate: '' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(pwdForm),
      });
      notify('Password updated in database');
      setPwdModal(false);
      setPwdForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      notify(err.message, 'error');
    }
  };

  const sidebarProps = {
    activeSpace,
    setActiveSpace,
    setMobileOpen,
    can,
    canAccessSpace,
    isPrivileged,
    isOwner,
    pendingLeavesCount,
    openTicketsCount,
    pendingTodosCount,
    currentUser,
    activeRole,
    onOpenPassword: () => setPwdModal(true),
    onLogout: logout,
  };

  const mobileQuickItems = [
    { id: 'overview', label: 'Home', icon: LayoutDashboard },
    { id: 'people', label: isPrivileged ? 'Team' : 'Profile', icon: Users },
    { id: 'attdashboard', label: 'Attendance', icon: BarChart2 },
    { id: isOwner ? 'leads' : 'todos', label: isOwner ? 'Leads' : 'To-Do', icon: isOwner ? Briefcase : ListTodo },
  ].filter((item) => canAccessSpace(item.id));

  return (
    <div className={`min-h-screen flex ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      {/* Desktop Left Hover-Expandable Navbar */}
      <aside className="hidden lg:block w-[74px] hover:w-64 group/sidebar shrink-0 sticky top-0 h-screen bg-gradient-to-b from-[#13152a] via-[#181936] to-[#0f1221] border-r border-indigo-950/60 shadow-xl transition-[width] duration-300 ease-out overflow-hidden z-40">
        <SidebarRail isMobileDrawer={false} {...sidebarProps} />
      </aside>

      {/* Mobile Full Slide-Over Menu Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/55" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-gradient-to-b from-[#13152a] via-[#181936] to-[#0f1221] border-r border-indigo-950/60 shadow-2xl">
            <SidebarRail isMobileDrawer={true} {...sidebarProps} />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`no-print sticky top-0 z-30 border-b px-4 sm:px-8 h-16 flex items-center justify-between gap-3 ${
            isDark
              ? 'bg-gradient-to-r from-[#0e1326] via-[#131530] to-[#0f172a] border-indigo-400/15'
              : 'bg-gradient-to-r from-[#eef1fa] via-[#f1edf9] to-[#e9f2f7] border-indigo-200/70'
          }`}
        >
          <div className="flex items-center gap-2.5 flex-1 max-w-md">
            <button
              onClick={() => setMobileOpen(true)}
              className={`lg:hidden inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                isDark
                  ? 'bg-[#121826] border-[#252f44] text-slate-200'
                  : 'bg-white border-indigo-200 text-slate-800'
              }`}
              aria-label="Open mobile menu"
            >
              <Menu className="w-4 h-4 text-indigo-500" />
              <span className="sm:inline hidden">Menu</span>
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search workspace..."
                className={`w-full pl-10 pr-16 py-2 rounded-xl border text-xs sm:text-sm outline-none transition-colors focus:border-indigo-500 ${
                  isDark
                    ? 'bg-[#121826] border-[#252f44] text-slate-100 placeholder:text-slate-500'
                    : 'bg-white/90 border-indigo-200/80 text-slate-900 placeholder:text-slate-400 focus:bg-white'
                }`}
              />
              <span className="hidden md:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded border border-indigo-200/60 text-[10px] font-mono text-slate-400">
                Ctrl+/
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => refreshData().catch(() => {})}
              title={`Turso Cloud auto-sync every 12s${lastSyncedAt ? ` (last synced ${lastSyncedAt} IST)` : ''} • Click to sync now`}
              className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border cursor-pointer transition-all ${
                isDark
                  ? 'bg-[#121826] border-[#252f44] text-emerald-300 hover:border-emerald-400/50'
                  : 'bg-white border-indigo-200 text-slate-700 hover:bg-indigo-50'
              }`}
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <RefreshCw className={`w-3 h-3 ${syncing ? 'animate-spin text-indigo-500' : 'text-emerald-500'}`} />
              <span className="hidden lg:inline">{syncing ? 'Syncing…' : lastSyncedAt ? `Live ${lastSyncedAt}` : 'Live'}</span>
            </button>

            {wfhLive?.isWfhEligible && (
              <button
                onClick={() => navigateTo(isPrivileged ? 'screentime' : 'tracking')}
                title="WFH Screen & Activity Monitoring is active for your Remote/Hybrid mode"
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  wfhLive.status === 'Idle'
                    ? isDark
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                      : 'bg-amber-50 border-amber-200 text-amber-700'
                    : isDark
                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                    : 'bg-cyan-50 border-cyan-200 text-cyan-700 hover:bg-cyan-100'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>WFH: {wfhLive.status}</span>
              </button>
            )}

            {clockedInToday ? (
              <div className="flex items-center gap-1.5">
                {onBreakToday ? (
                  <button
                    onClick={() => runClockAction('break_end')}
                    title="Resume work from break"
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                      isDark
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300 hover:bg-amber-500/25'
                        : 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Resume ({breakStartedAt})</span>
                    <span className="sm:hidden">Resume</span>
                  </button>
                ) : (
                  <button
                    onClick={() => runClockAction('break_start')}
                    title={`Clocked in ${clockInTime} IST — Click to pause for break`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                      isDark
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="hidden md:inline">{clockInTime} •</span>
                    <Coffee className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Break</span>
                  </button>
                )}
                <button
                  onClick={() => runClockAction('out')}
                  title="End shift / Check out"
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-all ${
                    isDark
                      ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 hover:bg-rose-500/25'
                      : 'bg-rose-50 border-rose-200 text-rose-700 hover:bg-rose-100'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clock Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => runClockAction('in')}
                title={shiftCompletedToday ? `Last session: ${todayShiftLog.clockIn}–${todayShiftLog.clockOut} (${todayShiftLog.hours}) • Click to Clock In again` : 'Clock In for your shift'}
                className={`inline-flex items-center gap-2 px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                  isDark
                    ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/25'
                    : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Clock In</span>
              </button>
            )}

            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              title="Toggle Light / Dark Theme"
              className={`p-2 rounded-xl border cursor-pointer ${
                isDark
                  ? 'bg-[#121826] border-[#252f44] text-amber-300'
                  : 'bg-white border-indigo-200 text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 lg:p-10 pb-24 lg:pb-10 max-w-6xl w-full mx-auto">
          {children}
        </main>

        <footer
          className={`no-print border-t px-6 sm:px-10 py-4 pb-20 lg:pb-4 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-[#1e2638] text-slate-400' : 'border-indigo-200/70 text-slate-500'
          }`}
        >
          <span>{COMPANY_INFO.name} • CIN {COMPANY_INFO.cin}</span>
          <span className="font-serif italic text-xs">
            Trilumina PeopleOS • Where thoughtful teams do their best work
          </span>
        </footer>
      </div>

      {/* Mobile Bottom App Menu Bar */}
      <nav
        className={`no-print lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t px-2 py-1.5 grid grid-cols-5 gap-1 ${
          isDark
            ? 'bg-[#0e1326]/95 border-indigo-400/20 text-slate-300'
            : 'bg-white/95 border-indigo-200/80 text-slate-600 shadow-[0_-4px_16px_rgba(15,23,42,0.06)]'
        }`}
      >
        {mobileQuickItems.map((item) => {
          const Icon = item.icon;
          const active = activeSpace === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveSpace(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer ${
                active
                  ? 'text-indigo-600 bg-indigo-500/10'
                  : 'hover:text-indigo-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileOpen(true)}
          className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer ${
            mobileOpen ? 'text-indigo-600 bg-indigo-500/10' : 'hover:text-indigo-500'
          }`}
        >
          <Menu className="w-4 h-4" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Change Password Modal */}
      <Modal
        open={pwdModal}
        onClose={() => setPwdModal(false)}
        title="Change Your Password"
        subtitle={`Account: ${currentUser.email}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleChangePassword} className="space-y-4">
          <InputField
            label="Current Password"
            type="password"
            required
            value={pwdForm.currentPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })}
          />
          <InputField
            label="New Password (min 6 characters)"
            type="password"
            required
            minLength={6}
            value={pwdForm.newPassword}
            onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPwdModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Update Password</Button>
          </div>
        </form>
      </Modal>

      {/* Early Logout Approval Request Modal */}
      <Modal
        open={earlyModal}
        onClose={() => setEarlyModal(false)}
        title="Early Logout Request Required"
        subtitle="Shift runs 07:30 PM – 04:30 AM IST • Early logout requires Manager or Owner approval & deducts salary (4.55% default)"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmitEarlyLogout} className="space-y-4">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-600 dark:text-amber-300">
            Once your Manager or Owner approves this request, click <strong>Clock Out</strong> again to end your shift cleanly. Approved early logouts trigger a salary LOP deduction.
          </div>
          <InputField
            label="Requested Logout Time (IST)"
            type="time"
            required
            value={earlyForm.requestedTime}
            onChange={(e) => setEarlyForm({ ...earlyForm, requestedTime: e.target.value })}
          />
          <InputField
            label="Reason for Early Logout"
            required
            placeholder="e.g., Medical emergency / personal urgency..."
            value={earlyForm.reason}
            onChange={(e) => setEarlyForm({ ...earlyForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEarlyModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Send Request to Manager / Owner</Button>
          </div>
        </form>
      </Modal>

      {toast && (
        <div className="fixed bottom-20 lg:bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-zinc-900 text-white text-xs font-medium shadow-xl border border-zinc-700">
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
