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
      className={`min-h-screen relative overflow-hidden flex items-center justify-center p-4 sm:p-8 ${
        isDark
          ? 'bg-gradient-to-br from-[#0b0f19] via-[#131836] to-[#1a1033] text-slate-100'
          : 'bg-gradient-to-br from-indigo-50 via-[#f3f5fb] to-rose-50 text-slate-900'
      }`}
    >
      <div className="pointer-events-none absolute -top-24 -left-24 w-96 h-96 rounded-full bg-indigo-500/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 w-96 h-96 rounded-full bg-pink-500/15 blur-3xl" />

      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand & Info */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-pink-500 text-white font-serif text-2xl font-bold flex items-center justify-center shadow-lg shadow-indigo-500/25">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xl tracking-tight">Trilumina</span>
                <span className="font-serif italic text-lg bg-gradient-to-r from-indigo-600 to-pink-600 bg-clip-text text-transparent font-semibold">
                  PeopleOS
                </span>
              </div>
              <p className="text-[11px] uppercase tracking-widest text-slate-500">
                Employee & HR Portal • Hyderabad
              </p>
            </div>
          </div>

          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-indigo-500/15 via-violet-500/15 to-pink-500/15 border border-indigo-400/30 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300 mb-3">
              ✨ Bright Teams • Clear Rhythm • Zero Clutter
            </div>
            <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight leading-tight">
              Where brilliant people do their{' '}
              <span className="italic bg-gradient-to-r from-indigo-600 via-violet-600 to-pink-600 bg-clip-text text-transparent">
                best work.
              </span>
            </h1>
            <p className="text-sm text-slate-500 mt-3 leading-relaxed">
              Sign in to your Trilumina PeopleOS studio workspace. Attendance, WFH rhythm, payslips, OKRs, and private records — thoughtfully organized and secured by role.
            </p>
          </div>

          {/* Quick Directory Reference for Testing */}
          <div
            className={`p-4 rounded-2xl border space-y-3 backdrop-blur-sm ${
              isDark ? 'bg-[#121826]/90 border-[#252f44]' : 'bg-white/90 border-slate-200/90 shadow-sm'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Employee Accounts (Click to Fill)
              </span>
              <span className="text-[11px] font-mono text-slate-500">Pass: Trilumina@2026</span>
            </div>

            <div className="space-y-1.5">
              {SAMPLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                    email === acc.email
                      ? 'border-indigo-500 bg-indigo-500/10 shadow-xs'
                      : isDark
                      ? 'border-[#252f44] hover:border-indigo-500/50'
                      : 'border-slate-200/80 hover:bg-indigo-50/50'
                  }`}
                >
                  <div>
                    <span className="font-semibold">{acc.name}</span>
                    <span className="text-slate-500 ml-1.5">({acc.email})</span>
                  </div>
                  <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${acc.badge}`}>
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div
          className={`lg:col-span-6 p-7 sm:p-8 rounded-2xl border shadow-xl space-y-6 relative overflow-hidden ${
            isDark ? 'bg-[#121826]/95 border-[#252f44]' : 'bg-white/95 border-slate-200'
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-violet-500 to-pink-500" />
          <div>
            <h2 className="text-xl font-serif font-medium">Employee Sign In</h2>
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
