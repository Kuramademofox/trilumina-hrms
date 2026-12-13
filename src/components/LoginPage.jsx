import React, { useRef, useState } from 'react';
import { Eye, EyeOff, ArrowRight, Mail, Lock, CheckCircle2 } from 'lucide-react';
import { useHrms } from '../context/HrmsContext';
import { COMPANY_INFO } from '../data/mockData';
import { Button } from './UI';

export default function LoginPage() {
  const { login, theme } = useHrms();
  const isDark = theme === 'dark';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const passwordInputRef = useRef(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your password to sign in.');
      passwordInputRef.current?.focus();
      return;
    }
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

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 sm:p-8 ${
        isDark
          ? 'bg-gradient-to-br from-[#07111e] via-[#0c1c2e] to-[#0a2a3b] text-slate-100'
          : 'bg-gradient-to-br from-[#0e2a47] via-[#134268] to-[#0d627a] text-slate-900'
      }`}
    >
      <div className="w-full max-w-md space-y-5">
        {/* Top Floating Brand Mark */}
        <div className="flex items-center justify-center gap-3 text-white">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-sky-400 to-teal-400 text-[#092138] font-bold text-xl flex items-center justify-center shadow-lg shadow-sky-900/40">
            T
          </div>
          <div>
            <p className="font-bold text-lg tracking-tight leading-tight">{COMPANY_INFO.shortName} HRMS</p>
            <p className="text-xs text-sky-200/80">Workforce, Attendance &amp; Payroll</p>
          </div>
        </div>

        {/* Crisp Centered Card */}
        <div
          className={`rounded-2xl border p-7 sm:p-8 shadow-2xl space-y-5 ${
            isDark
              ? 'bg-[#131b26] border-[#253347] text-slate-100'
              : 'bg-[#fcf9f2] border-[#e8decb] text-slate-900'
          }`}
        >
          <div>
            <h1 className="text-xl font-bold tracking-tight">Sign in to your account</h1>
            <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Enter your <span className="font-semibold">@techinfo.co</span> credentials
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-xl border bg-rose-500/10 border-rose-500/30 text-xs text-rose-500 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <label className="block">
              <span className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Work Email
              </span>
              <div className="relative">
                <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPassword('');
                  }}
                  placeholder="name@techinfo.co"
                  className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-sky-500/25 focus:border-sky-600 ${
                    isDark
                      ? 'bg-[#0b1018] border-[#253347] text-white placeholder:text-slate-500'
                      : 'bg-[#f5f0e6] border-[#ddd3c1] text-slate-900 placeholder:text-slate-400 focus:bg-[#fcf9f2]'
                  }`}
                />
              </div>
            </label>

            <label className="block">
              <span className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Password
              </span>
              <div className="relative">
                <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={passwordInputRef}
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm outline-none transition-all focus:ring-2 focus:ring-sky-500/25 focus:border-sky-600 ${
                    isDark
                      ? 'bg-[#0b1018] border-[#253347] text-white placeholder:text-slate-500'
                      : 'bg-[#f5f0e6] border-[#ddd3c1] text-slate-900 placeholder:text-slate-400 focus:bg-[#fcf9f2]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-sky-600 cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <Button type="submit" disabled={loading} className="w-full py-2.5">
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <div className={`pt-4 border-t flex flex-wrap items-center justify-between gap-2 text-[11px] ${isDark ? 'border-[#253347] text-slate-400' : 'border-slate-200 text-slate-500'}`}>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> Role-scoped secure access
            </span>
            <span>Need help? Contact HR or Owner</span>
          </div>
        </div>
      </div>
    </div>
  );
}
