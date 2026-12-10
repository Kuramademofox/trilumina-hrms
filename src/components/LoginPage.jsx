import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight, ShieldCheck, KeyRound } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import { Button } from './UI';

const SAMPLE_ACCOUNTS = [
  { role: 'Owner', name: 'Vikram Sharma', email: 'vikram@trilumina.in', badge: 'bg-indigo-100 text-indigo-700 border-indigo-200' },
  { role: 'HR', name: 'Pooja Verma', email: 'pooja@trilumina.in', badge: 'bg-fuchsia-100 text-fuchsia-700 border-fuchsia-200' },
  { role: 'Manager', name: 'Arjun Rao', email: 'arjun@trilumina.in', badge: 'bg-amber-100 text-amber-800 border-amber-200' },
  { role: 'Employee', name: 'Karthikeya Nair', email: 'karthik@trilumina.in', badge: 'bg-emerald-100 text-emerald-700 border-emerald-200' },
  { role: 'Employee', name: 'Divya Menon', email: 'divya@trilumina.in', badge: 'bg-cyan-100 text-cyan-700 border-cyan-200' },
];

export default function LoginPage() {
  const { login, theme } = useHrms();
  const isDark = theme === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Sign in failed');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Trilumina@2026');
    setError('');
  };

  return (
    <div
      className={`min-h-screen relative flex items-center justify-center p-4 sm:p-8 ${
        isDark
          ? 'bg-[#0F1218] text-slate-100'
          : 'bg-[#F7F8FA] text-[#111827]'
      }`}
    >
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand & Info */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-full bg-[#F26522] text-white text-xl font-bold flex items-center justify-center shadow-sm">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xl tracking-tight">Trilumina</span>
                <span className="font-bold text-lg text-[#F26522]">HRMS</span>
              </div>
              <p className={`text-[11px] uppercase tracking-widest ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                PeopleOS Workspace • Hyderabad
              </p>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.16em] mb-2 text-[#F26522]">
              Trilumina Studio Portal
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight leading-[1.15]">
              Where thoughtful teams do their{' '}
              <span className="text-[#F26522]">best work.</span>
            </h1>
            <p className={`text-sm mt-3 leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              Sign in with your Trilumina credentials. Employees, attendance, holidays, WFH screen monitoring, payroll, and goals in one structured portal.
            </p>
          </div>

          {/* Quick Directory Reference for Testing */}
          <div
            className={`p-4 rounded-xl border space-y-3 ${
              isDark
                ? 'bg-[#171A21] border-[#272B36]'
                : 'bg-white border-[#E5E7EB] shadow-xs'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#F26522] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Employee Accounts (Click to Fill)
              </span>
              <span className={`text-[11px] font-mono ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Pass: Trilumina@2026</span>
            </div>

            <div className="space-y-1.5">
              {SAMPLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className={`w-full text-left px-3 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    email === acc.email
                      ? 'border-[#F26522] bg-[#FFF3ED] text-[#111827]'
                      : isDark
                      ? 'border-[#272B36] hover:border-[#F26522]/60'
                      : 'border-[#E5E7EB] bg-white hover:bg-[#F7F8FA]'
                  }`}
                >
                  <div>
                    <span className="font-semibold">{acc.name}</span>
                    <span className={`ml-1.5 ${email === acc.email ? 'text-slate-600' : isDark ? 'text-slate-400' : 'text-slate-500'}`}>({acc.email})</span>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border shrink-0 ${acc.badge}`}>
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div
          className={`lg:col-span-6 p-7 sm:p-8 rounded-xl border shadow-sm space-y-6 relative overflow-hidden ${
            isDark
              ? 'bg-[#171A21] border-[#272B36]'
              : 'bg-white border-[#E5E7EB]'
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#F26522]" />
          <div>
            <h2 className="text-xl font-bold">Employee Sign In</h2>
            <p className="text-xs text-slate-500 mt-1">
              Authenticated against Trilumina Turso Cloud HR Database
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-xs font-medium mb-1.5 text-slate-500">Work Email</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@trilumina.in"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:border-indigo-500 ${
                    isDark
                      ? 'bg-[#0b0f19] border-[#252f44] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                  }`}
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-medium mb-1.5 text-slate-500">Password</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-indigo-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none focus:border-indigo-500 ${
                    isDark
                      ? 'bg-[#0b0f19] border-[#252f44] text-white'
                      : 'bg-slate-50 border-slate-200 text-slate-900 focus:bg-white'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-indigo-500 cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <Button type="submit" disabled={loading} className="w-full py-3">
              {loading ? 'Signing in...' : 'Sign In to PeopleOS'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className="pt-4 border-t border-slate-200/70 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> Turso Cloud + JWT Secured
            </span>
            <span>{COMPANY_INFO.shortName} • Est. 2015</span>
          </div>
        </div>
      </div>
    </div>
  );
}
