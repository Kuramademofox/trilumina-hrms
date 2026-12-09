import React, { useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight, ShieldCheck, KeyRound } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import { Button } from './UI';

const SAMPLE_ACCOUNTS = [
  { role: 'Owner', name: 'Vikram Sharma', email: 'vikram@trilumina.in', access: 'Full Admin & Private Info' },
  { role: 'HR', name: 'Pooja Verma', email: 'pooja@trilumina.in', access: 'HR, Payroll & Private Info' },
  { role: 'Manager', name: 'Arjun Rao', email: 'arjun@trilumina.in', access: 'Accept/Deny Team Requests' },
  { role: 'Employee', name: 'Karthikeya Nair', email: 'karthik@trilumina.in', access: 'Own Profile Only' },
  { role: 'Employee', name: 'Divya Menon', email: 'divya@trilumina.in', access: 'Own Profile Only' },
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
      className={`min-h-screen flex items-center justify-center p-4 sm:p-8 ${
        isDark ? 'bg-[#0e0f12] text-zinc-100' : 'bg-[#faf9f6] text-zinc-900'
      }`}
    >
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand & Info */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-[#ea580c] text-white font-serif text-2xl font-bold flex items-center justify-center shadow-sm">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-lg tracking-tight">Trilumina</span>
                <span className="font-serif italic text-base text-[#ea580c]">PeopleOS</span>
              </div>
              <p className="text-[11px] uppercase tracking-widest text-zinc-500">
                Employee & HR Portal • Hyderabad
              </p>
            </div>
          </div>

          <div>
            <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight leading-tight">
              Sign in to your Trilumina workspace
            </h1>
            <p className="text-sm text-zinc-500 mt-3 leading-relaxed">
              Every team member logs in with their own credentials. Access to employee records and private statutory/bank information is strictly enforced by role (<strong>Owner</strong>, <strong>HR</strong>, <strong>Manager</strong>, or <strong>Self-Only Employee</strong>).
            </p>
          </div>

          {/* Quick Directory Reference for Testing */}
          <div
            className={`p-4 rounded-2xl border space-y-3 ${
              isDark ? 'bg-[#141519] border-[#25272e]' : 'bg-white border-stone-200/90'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#ea580c] inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" /> Employee Accounts (Click to Fill)
              </span>
              <span className="text-[11px] font-mono text-zinc-500">Pass: Trilumina@2026</span>
            </div>

            <div className="space-y-1.5">
              {SAMPLE_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className={`w-full text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    email === acc.email
                      ? 'border-[#ea580c] bg-[#ea580c]/10'
                      : isDark
                      ? 'border-[#24262f] hover:border-zinc-600'
                      : 'border-stone-200/80 hover:bg-stone-50'
                  }`}
                >
                  <div>
                    <span className="font-semibold">{acc.name}</span>
                    <span className="text-zinc-500 ml-1.5">({acc.email})</span>
                  </div>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-orange-50 text-[#ea580c] border border-orange-200 shrink-0">
                    {acc.role}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div
          className={`lg:col-span-6 p-7 sm:p-8 rounded-2xl border shadow-sm space-y-6 ${
            isDark ? 'bg-[#141519] border-[#25272e]' : 'bg-white border-stone-200'
          }`}
        >
          <div>
            <h2 className="text-xl font-serif font-medium">Employee Sign In</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Authenticated against Trilumina SQLite HR Database
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-500 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <label className="block">
              <span className="block text-xs font-medium mb-1.5 text-zinc-500">Work Email</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@trilumina.in"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm outline-none focus:border-[#ea580c] ${
                    isDark
                      ? 'bg-[#0e0f12] border-[#282a32] text-white'
                      : 'bg-stone-50/70 border-stone-200 text-zinc-900 focus:bg-white'
                  }`}
                />
              </div>
            </label>

            <label className="block">
              <span className="block text-xs font-medium mb-1.5 text-zinc-500">Password</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPwd ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none focus:border-[#ea580c] ${
                    isDark
                      ? 'bg-[#0e0f12] border-[#282a32] text-white'
                      : 'bg-stone-50/70 border-stone-200 text-zinc-900 focus:bg-white'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 cursor-pointer"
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

          <div className="pt-4 border-t border-stone-200/70 flex items-center justify-between text-[11px] text-zinc-500">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" /> JWT + Bcrypt Secured
            </span>
            <span>{COMPANY_INFO.shortName} • Est. 2015</span>
          </div>
        </div>
      </div>
    </div>
  );
}
