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
} from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { api } from '../api/client';
import { COMPANY_INFO } from '../data/mockData';
import { Avatar, Badge, Modal, InputField, Button } from './UI';

const SPACES = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard, permMod: 'dashboard' },
  { id: 'people', label: 'People & Profiles', icon: Users, permMod: 'directory' },
  { id: 'time', label: 'Time & Tracking', icon: CalendarClock, permMod: 'attendance' },
  { id: 'payroll', label: 'Payroll & Vault', icon: Landmark, permMod: 'payroll' },
  { id: 'growth', label: 'Goals & Support', icon: Target, permMod: 'performance' },
  { id: 'security', label: 'Security & RBAC', icon: ShieldCheck, permMod: 'rbac' },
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
    <div className="flex flex-col h-full">
      <div
        className={`px-6 py-5 border-b flex items-center justify-between ${
          isDark ? 'border-[#22242b]' : 'border-stone-200/80'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#ea580c] text-white font-serif text-xl font-bold flex items-center justify-center shadow-xs">
            T
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className={`font-bold text-sm tracking-tight ${isDark ? 'text-white' : 'text-zinc-900'}`}>
                Trilumina
              </span>
              <span className="font-serif italic text-xs text-[#ea580c]">PeopleOS</span>
            </div>
            <p className="text-[10px] tracking-wider uppercase text-zinc-400">
              SQLite Connected
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-zinc-400"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {SPACES.map((space) => {
          const Icon = space.icon;
          const allowed = can(space.permMod, 'view');
          const active = activeSpace === space.id;
          const label =
            space.id === 'people' && !isPrivileged ? 'My Profile' : space.label;

          let badge = null;
          if (space.id === 'time' && pendingLeavesCount > 0) badge = pendingLeavesCount;
          if (space.id === 'growth' && openTicketsCount > 0) badge = openTicketsCount;

          return (
            <button
              key={space.id}
              disabled={!allowed}
              onClick={() => {
                setActiveSpace(space.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                active
                  ? 'bg-[#ea580c] text-white shadow-xs'
                  : isDark
                  ? 'text-zinc-400 hover:bg-[#1b1d23] hover:text-white'
                  : 'text-zinc-600 hover:bg-stone-100 hover:text-zinc-900'
              }`}
            >
              <span className="flex items-center gap-3 truncate">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{label}</span>
              </span>
              {!allowed ? (
                <Lock className="w-3.5 h-3.5 opacity-60 shrink-0" />
              ) : badge !== null ? (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    active ? 'bg-white/25 text-white' : 'bg-orange-100 text-[#ea580c]'
                  }`}
                >
                  {badge}
                </span>
              ) : null}
            </button>
          );
        })}
      </nav>

      {/* Authenticated User Footer */}
      <div className={`p-4 border-t space-y-3 ${isDark ? 'border-[#22242b]' : 'border-stone-200/80'}`}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] uppercase tracking-wider font-semibold text-zinc-400">
            Signed In Role
          </span>
          <Badge tone="terracotta">{activeRole}</Badge>
        </div>

        <div className="flex items-center gap-2.5">
          <Avatar name={currentUser.name} color={currentUser.avatarColor} src={currentUser.profileImage} size="sm" />
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-semibold truncate ${isDark ? 'text-white' : 'text-zinc-900'}`}>
              {currentUser.name}
            </p>
            <p className="text-[11px] text-zinc-400 truncate">
              {currentUser.email}
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => setPwdModal(true)}
            className={`flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${
              isDark
                ? 'border-[#2b2d36] text-zinc-300 hover:bg-[#1c1e24]'
                : 'border-stone-200 text-zinc-600 hover:bg-stone-50'
            }`}
          >
            <KeyRound className="w-3 h-3" /> Password
          </button>
          <button
            onClick={logout}
            className="flex-1 inline-flex items-center justify-center gap-1.5 py-1.5 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 text-[11px] font-semibold cursor-pointer"
          >
            <Power className="w-3 h-3" /> Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className={`min-h-screen flex ${isDark ? 'bg-[#0e0f12] text-zinc-100' : 'bg-[#faf9f6] text-zinc-900'}`}>
      <aside
        className={`hidden lg:block w-64 shrink-0 border-r sticky top-0 h-screen ${
          isDark ? 'bg-[#121317] border-[#22242b]' : 'bg-white border-stone-200/80'
        }`}
      >
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileOpen(false)} />
          <aside
            className={`relative z-10 w-72 max-w-[85vw] h-full border-r ${
              isDark ? 'bg-[#121317] border-[#22242b]' : 'bg-white border-stone-200'
            }`}
          >
            <SidebarContent />
          </aside>
        </div>
      )}

      <div className="flex-1 min-w-0 flex flex-col">
        <header
          className={`no-print sticky top-0 z-30 border-b backdrop-blur-md px-4 sm:px-8 h-16 flex items-center justify-between gap-4 ${
            isDark
              ? 'bg-[#0e0f12]/90 border-[#22242b]'
              : 'bg-[#faf9f6]/90 border-stone-200/80'
          }`}
        >
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              onClick={() => setMobileOpen(true)}
              className={`lg:hidden p-2 rounded-xl border ${
                isDark ? 'bg-[#16181d] border-[#262830] text-zinc-300' : 'bg-white border-stone-200 text-zinc-700'
              }`}
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder="Search workspace..."
                className={`w-full pl-10 pr-4 py-2 rounded-xl border text-xs sm:text-sm outline-none transition-colors focus:border-[#ea580c] ${
                  isDark
                    ? 'bg-[#141519] border-[#25272e] text-zinc-100 placeholder:text-zinc-500'
                    : 'bg-white border-stone-200 text-zinc-900 placeholder:text-zinc-400'
                }`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleToggleClock}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                clockedInToday
                  ? isDark
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  : isDark
                  ? 'bg-[#ea580c]/15 border-[#ea580c]/30 text-[#fb923c]'
                  : 'bg-orange-50 border-orange-200 text-[#ea580c]'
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
                  ? 'bg-[#141519] border-[#25272e] text-zinc-300'
                  : 'bg-white border-stone-200 text-zinc-600 hover:bg-stone-50'
              }`}
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {isOwner && (
              <button
                onClick={resetDemoData}
                title="Reset SQLite database to defaults"
                className={`p-2 rounded-xl border cursor-pointer ${
                  isDark
                    ? 'bg-[#141519] border-[#25272e] text-zinc-300'
                    : 'bg-white border-stone-200 text-zinc-600 hover:bg-stone-50'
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
            isDark ? 'border-[#22242b] text-zinc-500' : 'border-stone-200/80 text-zinc-400'
          }`}
        >
          <span>{COMPANY_INFO.name} • CIN {COMPANY_INFO.cin}</span>
          <span>Trilumina PeopleOS • SQLite + JWT Authenticated</span>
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
