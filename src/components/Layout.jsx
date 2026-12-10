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
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { api } from '../api/client';
import { COMPANY_INFO } from '../data/mockData';
import { Avatar, Badge, Modal, InputField, Button } from './UI';

const NAV_GROUPS = [
  {
    title: 'MAIN MENU',
    items: [
      { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, permMod: 'dashboard' },
      { id: 'people', label: 'Employees', icon: Users, permMod: 'directory' },
    ],
  },
  {
    title: 'HRM',
    items: [
      { id: 'holidays', label: 'Holidays', icon: CalendarDays, permMod: 'attendance' },
      { id: 'attendance', label: 'Attendance & Leave', icon: CalendarClock, permMod: 'attendance' },
      { id: 'tracking', label: 'Working Hours', icon: Clock, permMod: 'tracking' },
      { id: 'screentime', label: 'WFH Screen Time', icon: Monitor, permMod: 'tracking', privilegedOnly: true, pill: 'Live' },
      { id: 'performance', label: 'Performance & Goals', icon: Target, permMod: 'performance' },
      { id: 'tickets', label: 'HR Tickets', icon: LifeBuoy, permMod: 'tickets' },
    ],
  },
  {
    title: 'FINANCE & VAULT',
    items: [
      { id: 'payroll', label: 'Payroll & Payslips', icon: Landmark, permMod: 'payroll' },
      { id: 'vault', label: 'Statutory & Vault', icon: FolderLock, permMod: 'vault' },
    ],
  },
  {
    title: 'ADMINISTRATION',
    items: [
      { id: 'security', label: 'Security & RBAC', icon: ShieldCheck, permMod: 'rbac', privilegedOnly: true, hideIfDenied: true },
    ],
  },
];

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
    leaveRequests,
    tickets,
    clockedInToday,
    clockInTime,
    wfhLive,
    navigateTo,
    refreshData,
    logout,
    notify,
    toast,
    resetDemoData,
  } = useHrms();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [pwdModal, setPwdModal] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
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

  const handleToggleClock = async () => {
    try {
      const res = await api('/api/attendance/clock', {
        method: 'POST',
        body: JSON.stringify({ action: clockedInToday ? 'out' : 'in' }),
      });
      await refreshData();
      notify(
        clockedInToday
          ? `Clocked out at ${res.clockOutTime} IST`
          : `Clocked in at ${res.clockInTime} IST`
      );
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

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      <div className={`px-5 h-16 border-b flex items-center justify-between ${isDark ? 'border-[#272B36]' : 'border-[#E5E7EB]'}`}>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-[#F26522] text-white text-base font-bold flex items-center justify-center shadow-xs">
            T
          </div>
          <div className="flex items-baseline gap-1">
            <span className={`font-bold text-lg tracking-tight ${isDark ? 'text-white' : 'text-[#111827]'}`}>
              Trilumina
            </span>
            <span className="font-bold text-xs text-[#F26522]">HRMS</span>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => {
            if (item.privilegedOnly && !isPrivileged) return false;
            if (item.hideIfDenied && !can(item.permMod, 'view')) return false;
            return true;
          });
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.title} className="space-y-1">
              <p className="px-3 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 mb-1.5">
                {group.title}
              </p>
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

                return (
                  <button
                    key={space.id}
                    disabled={!allowed}
                    onClick={() => {
                      setActiveSpace(space.id);
                      setMobileOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed border-l-[3px] ${
                      active
                        ? isDark
                          ? 'bg-[#222733] text-[#F26522] border-[#F26522] font-semibold'
                          : 'bg-[#F3F4F6] text-[#F26522] border-[#F26522] font-semibold'
                        : isDark
                        ? 'border-transparent text-slate-300 hover:bg-[#1E222D] hover:text-white'
                        : 'border-transparent text-slate-600 hover:bg-[#F7F8FA] hover:text-[#111827]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#F26522]' : 'text-slate-400'}`} />
                      <span className="truncate">{label}</span>
                    </span>
                    {!allowed ? (
                      <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    ) : badge !== null ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#E70D0D] text-white text-[10px] font-bold">
                        {badge}
                      </span>
                    ) : space.pill ? (
                      <span className="px-1.5 py-0.5 rounded bg-[#03C95A] text-white text-[9px] font-bold uppercase">
                        {space.pill}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Authenticated User Footer */}
      <div className={`p-3.5 border-t space-y-3 ${isDark ? 'border-[#272B36] bg-[#12151C]' : 'border-[#E5E7EB] bg-[#F9FAFB]'}`}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">
            Role
          </span>
          <Badge tone="terracotta">{activeRole}</Badge>
        </div>

        <div className="flex items-center gap-2.5">
          <Avatar name={currentUser.name} color={currentUser.avatarColor} src={currentUser.profileImage} size="sm" />
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-semibold truncate ${isDark ? 'text-white' : 'text-[#111827]'}`}>
              {currentUser.name}
            </p>
            <p className="text-[11px] text-slate-500 truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setPwdModal(true)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
              isDark
                ? 'border-[#2E3443] bg-[#1F232D] text-slate-200 hover:bg-[#272C38]'
                : 'border-[#E5E7EB] bg-white text-slate-700 hover:bg-[#F3F4F6]'
            }`}
          >
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button
            onClick={logout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-[#E70D0D] hover:bg-rose-100 text-[11px] font-semibold cursor-pointer"
          >
            <Power className="w-3 h-3" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen flex ${isDark ? 'bg-[#0F1218] text-slate-100' : 'bg-[#F7F8FA] text-[#111827]'}`}>
      <aside className={`hidden lg:block w-64 shrink-0 sticky top-0 h-screen border-r ${isDark ? 'bg-[#14171F] border-[#272B36]' : 'bg-white border-[#E5E7EB]'}`}>
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside className={`relative z-10 w-72 max-w-[85vw] h-full border-r ${isDark ? 'bg-[#14171F] border-[#272B36]' : 'bg-white border-[#E5E7EB]'}`}>
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`no-print sticky top-0 z-30 border-b px-4 sm:px-7 h-16 flex items-center justify-between gap-4 ${
            isDark
              ? 'bg-[#14171F] border-[#272B36]'
              : 'bg-white border-[#E5E7EB]'
          }`}
        >
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setMobileOpen(true)}
              className={`lg:hidden p-2 rounded-lg border ${
                isDark ? 'bg-[#1F232D] border-[#2E3443] text-slate-300' : 'bg-white border-[#E5E7EB] text-slate-700'
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                ref={searchInputRef}
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search in HRMS"
                className={`w-full pl-9 pr-20 py-1.5 rounded-lg border text-xs sm:text-sm outline-none transition-colors focus:border-[#F26522] ${
                  isDark
                    ? 'bg-[#10131A] border-[#2B303D] text-slate-100 placeholder:text-slate-500'
                    : 'bg-[#F9FAFB] border-[#E5E7EB] text-[#111827] placeholder:text-slate-400 focus:bg-white'
                }`}
              />
              <span className="hidden sm:inline-block absolute right-2.5 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded border border-[#E5E7EB] text-[10px] font-mono text-slate-400 bg-white/80">
                CTRL + /
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {wfhLive?.isWfhEligible && (
              <button
                onClick={() => navigateTo(isPrivileged ? 'screentime' : 'tracking')}
                title="WFH Screen & Activity Monitoring is active for your Remote/Hybrid mode"
                className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                  wfhLive.status === 'Idle'
                    ? 'bg-amber-50 border-amber-200 text-amber-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>WFH: {wfhLive.status}</span>
              </button>
            )}

            <button
              onClick={handleToggleClock}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                clockedInToday
                  ? 'bg-[#03C95A] text-white hover:bg-[#02b14f]'
                  : 'bg-[#F26522] text-white hover:bg-[#dc5616]'
              }`}
            >
              {clockedInToday ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                  <span className="hidden sm:inline">Clocked in {clockInTime}</span>
                  <LogOut className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Clock In</span>
                </>
              )}
            </button>

            <button
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
              title="Toggle Light / Dark Theme"
              className={`p-2 rounded-lg border cursor-pointer ${
                isDark
                  ? 'bg-[#1F232D] border-[#2E3443] text-amber-300'
                  : 'bg-white border-[#E5E7EB] text-slate-600 hover:bg-[#F3F4F6]'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isOwner && (
              <button
                onClick={resetDemoData}
                title="Reset Turso Cloud database to defaults"
                className={`p-2 rounded-lg border cursor-pointer ${
                  isDark
                    ? 'bg-[#1F232D] border-[#2E3443] text-slate-300'
                    : 'bg-white border-[#E5E7EB] text-slate-600 hover:bg-[#F3F4F6]'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-6 lg:p-8 max-w-[1360px] w-full mx-auto">
          {children}
        </main>

        <footer
          className={`no-print border-t px-6 sm:px-8 py-3.5 text-xs flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'bg-[#14171F] border-[#272B36] text-slate-400' : 'bg-white border-[#E5E7EB] text-slate-500'
          }`}
        >
          <span>2015 - 2026 © {COMPANY_INFO.name}</span>
          <span>
            Trilumina PeopleOS • <span className="text-[#F26522] font-medium">Where thoughtful teams do their best work</span>
          </span>
        </footer>
      </div>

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

      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-zinc-900 text-white text-xs font-medium shadow-xl border border-zinc-700">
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
