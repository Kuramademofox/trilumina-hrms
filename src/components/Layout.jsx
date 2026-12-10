import React, { useState } from 'react';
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
    ],
  },
  {
    title: 'Time & Activity',
    items: [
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
  const isDark = theme === 'dark';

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
    <div className="flex flex-col h-full text-slate-100">
      <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-pink-500 text-white font-serif text-xl font-bold flex items-center justify-center shadow-md shadow-indigo-500/30">
            T
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-sm tracking-tight text-white">
                Trilumina
              </span>
              <span className="font-serif italic text-xs text-cyan-300">PeopleOS</span>
            </div>
            <p className="text-[10px] tracking-wider uppercase text-indigo-300/80 flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
              Turso Cloud Live
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-indigo-200 hover:bg-white/10"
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
              <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-300/60">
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
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-xl text-[13px] font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      active
                        ? `bg-gradient-to-r ${space.activeBg} text-white shadow-md`
                        : 'text-indigo-100/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : space.iconBg}`} />
                      <span className="truncate">{label}</span>
                    </span>
                    {!allowed ? (
                      <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
                    ) : badge !== null ? (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          active ? 'bg-white/25 text-white' : 'bg-pink-500/25 text-pink-200 border border-pink-400/30'
                        }`}
                      >
                        {badge}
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
      <div className="p-4 border-t border-white/10 bg-black/20 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-indigo-300/80">
            Signed In Role
          </span>
          <Badge tone="terracotta">{activeRole}</Badge>
        </div>

        <div className="flex items-center gap-2.5">
          <Avatar name={currentUser.name} color={currentUser.avatarColor} src={currentUser.profileImage} size="sm" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold truncate text-white">
              {currentUser.name}
            </p>
            <p className="text-[11px] text-indigo-200/70 truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setPwdModal(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-white/15 bg-white/5 text-indigo-100 hover:bg-white/15 text-[11px] font-semibold cursor-pointer"
          >
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button
            onClick={logout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 text-rose-100 hover:bg-rose-500/30 text-[11px] font-semibold cursor-pointer"
          >
            <Power className="w-3 h-3" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen flex ${isDark ? 'text-slate-100' : 'text-slate-900'}`}>
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen bg-gradient-to-b from-[#13152a] via-[#181936] to-[#0f1221] border-r border-indigo-950/60 shadow-xl">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-gradient-to-b from-[#13152a] via-[#181936] to-[#0f1221] border-r border-indigo-950/60">
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`no-print sticky top-0 z-30 border-b px-4 sm:px-8 h-16 flex items-center justify-between gap-4 ${
            isDark
              ? 'bg-gradient-to-r from-[#0e1326] via-[#131530] to-[#0f172a] border-indigo-400/15'
              : 'bg-gradient-to-r from-[#eef1fa] via-[#f1edf9] to-[#e9f2f7] border-indigo-200/70'
          }`}
        >
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setMobileOpen(true)}
              className={`lg:hidden p-2 rounded-xl border ${
                isDark ? 'bg-[#121826] border-[#252f44] text-slate-300' : 'bg-white border-slate-200 text-slate-700'
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search workspace..."
                className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm outline-none transition-colors focus:border-indigo-500 ${
                  isDark
                    ? 'bg-[#121826] border-[#252f44] text-slate-100 placeholder:text-slate-500'
                    : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:bg-white'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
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

            <button
              onClick={handleToggleClock}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                clockedInToday
                  ? isDark
                    ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : isDark
                  ? 'bg-indigo-500/15 border-indigo-500/30 text-indigo-300'
                  : 'bg-indigo-50 border-indigo-200 text-indigo-700 hover:bg-indigo-100'
              }`}
            >
              {clockedInToday ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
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
              className={`p-2 rounded-xl border cursor-pointer ${
                isDark
                  ? 'bg-[#121826] border-[#252f44] text-amber-300'
                  : 'bg-white border-slate-200 text-indigo-600 hover:bg-indigo-50'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isOwner && (
              <button
                onClick={resetDemoData}
                title="Reset Turso Cloud database to defaults"
                className={`p-2 rounded-xl border cursor-pointer ${
                  isDark
                    ? 'bg-[#121826] border-[#252f44] text-slate-300'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-5 sm:p-8 lg:p-10 max-w-6xl w-full mx-auto">
          {children}
        </main>

        <footer
          className={`no-print border-t px-6 sm:px-10 py-4 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
            isDark ? 'border-[#1e2638] text-slate-400' : 'border-slate-200/70 text-slate-500'
          }`}
        >
          <span>{COMPANY_INFO.name} • CIN {COMPANY_INFO.cin}</span>
          <span className="font-serif italic text-xs">
            Trilumina PeopleOS • Where thoughtful teams do their best work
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
