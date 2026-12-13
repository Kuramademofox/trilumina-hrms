import React, { useRef, useState } from 'react';
import { Lock, Mail, Eye, EyeOff, ArrowRight, ShieldCheck } from 'lucide-react';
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
      className={`min-h-screen relative flex items-center justify-center p-4 sm:p-8 ${
        isDark
          ? 'bg-[#17191c] text-[#e2e4e8]'
          : 'bg-[#e3dfd6] text-[#1f2428]'
      }`}
    >
      <div className="relative z-10 w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* Left Brand */}
        <div className="lg:col-span-6 space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-[#2f4550] border border-[#22343d] text-[#f4f1ea] font-serif text-2xl font-bold flex items-center justify-center shadow-sm">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-xl tracking-tight">Trilumina</span>
                <span className={`font-serif italic text-lg font-semibold ${isDark ? 'text-[#b5c2c9]' : 'text-[#2f4550]'}`}>
                  PeopleOS
                </span>
              </div>
              <p className={`text-[11px] uppercase tracking-widest ${isDark ? 'text-[#9aa1a8]' : 'text-[#555a5e]'}`}>
                Employee & HR Portal • Hyderabad
              </p>
            </div>
          </div>

          <div>
            <p className={`text-[11px] font-semibold uppercase tracking-[0.18em] mb-2.5 ${isDark ? 'text-[#a3b1b8]' : 'text-[#445660]'}`}>
              Workspace Access
            </p>
            <h1 className="text-3xl sm:text-4xl font-serif font-medium tracking-tight leading-[1.15]">
              Where thoughtful teams do their{' '}
              <span className={`italic ${isDark ? 'text-[#c2a878]' : 'text-[#2f4550]'}`}>best work.</span>
            </h1>
          </div>
        </div>

        {/* Right Sign-In Card */}
        <div
          className={`lg:col-span-6 p-7 sm:p-8 rounded-lg border shadow-sm space-y-6 relative overflow-hidden ${
            isDark
              ? 'bg-[#202328] border-[#343840]'
              : 'bg-[#f4f1ea] border-[#c8c2b4]'
          }`}
        >
          <div className="absolute top-0 left-0 right-0 h-1 bg-[#2f4550]" />
          <div>
            <h2 className="text-xl font-serif font-medium">Employee Sign In</h2>
            <p className={`text-xs mt-1 ${isDark ? 'text-[#9aa1a8]' : 'text-[#5e6266]'}`}>
              Enter your work email and personal password
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-md bg-[#7c3a3a]/10 border border-[#7c3a3a]/30 text-xs text-[#7c3a3a] dark:text-[#d99b9b] font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <label className="block">
              <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#b4b9be]' : 'text-[#4c5054]'}`}>Work Email</span>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#6d747a] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  autoComplete="off"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setPassword('');
                  }}
                  placeholder="you@techinfo.co"
                  className={`w-full pl-10 pr-4 py-2.5 rounded-md border text-sm outline-none focus:border-[#2f4550] ${
                    isDark
                      ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8]'
                      : 'bg-[#ebe7de] border-[#c8c2b4] text-[#1f2428] focus:bg-[#f9f7f2]'
                  }`}
                />
              </div>
            </label>

            <label className="block">
              <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#b4b9be]' : 'text-[#4c5054]'}`}>Password</span>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6d747a] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  ref={passwordInputRef}
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full pl-10 pr-10 py-2.5 rounded-md border text-sm outline-none focus:border-[#2f4550] ${
                    isDark
                      ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8]'
                      : 'bg-[#ebe7de] border-[#c8c2b4] text-[#1f2428] focus:bg-[#f9f7f2]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6d747a] hover:text-[#2f4550] cursor-pointer"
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
