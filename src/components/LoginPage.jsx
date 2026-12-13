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
      className={`min-h-screen flex flex-col justify-between p-4 sm:p-8 ${
        isDark ? 'bg-[#17191c] text-[#e2e4e8]' : 'bg-[#dcd7cc] text-[#1f2428]'
      }`}
    >
      {/* Classic Top System Bar */}
      <div
        className={`w-full max-w-3xl mx-auto rounded-t-md border border-b-0 px-4 py-2.5 flex items-center justify-between text-[11px] font-mono ${
          isDark
            ? 'bg-[#22262c] border-[#343840] text-[#a7adb4]'
            : 'bg-[#2f4550] border-[#22333b] text-[#e8e4da]'
        }`}
      >
        <span className="font-semibold tracking-wider uppercase">
          Trilumina PeopleOS • Internal HRMS Terminal
        </span>
        <span className="hidden sm:inline opacity-80">EST. 2015 • HYDERABAD</span>
      </div>

      {/* Main Classic Two-Pane Boxed Portal Window */}
      <div
        className={`w-full max-w-3xl mx-auto rounded-b-md border shadow-md overflow-hidden ${
          isDark
            ? 'bg-[#202328] border-[#343840]'
            : 'bg-[#f4f1ea] border-[#b7b0a0]'
        }`}
      >
        {/* Header Strip */}
        <div
          className={`px-6 py-4 border-b flex flex-wrap items-center justify-between gap-3 ${
            isDark
              ? 'bg-[#1b1e23] border-[#31353d]'
              : 'bg-[#ebe7de] border-[#c8c2b4]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-[#2f4550] border border-[#1f3038] text-[#f4f1ea] font-serif text-xl font-bold flex items-center justify-center">
              T
            </div>
            <div>
              <h1 className="text-lg font-serif font-semibold tracking-tight leading-tight">
                {COMPANY_INFO.name}
              </h1>
              <p className={`text-[11px] uppercase tracking-wider ${isDark ? 'text-[#9aa1a8]' : 'text-[#5b5e61]'}`}>
                Human Resource &amp; Payroll Management System
              </p>
            </div>
          </div>
          <span
            className={`px-2.5 py-1 rounded border text-[10px] font-mono uppercase tracking-wider ${
              isDark
                ? 'bg-[#282c33] border-[#3c414b] text-[#c2a878]'
                : 'bg-[#e3dfd6] border-[#bdb6a6] text-[#35464f]'
            }`}
          >
            Role-Scoped Access
          </span>
        </div>

        {/* Two-Pane Body: Left Ledger Notice, Right Credentials Form */}
        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Info Column */}
          <div
            className={`md:col-span-5 p-6 border-b md:border-b-0 md:border-r space-y-5 text-xs ${
              isDark
                ? 'bg-[#1b1e23]/70 border-[#31353d] text-[#b4b9be]'
                : 'bg-[#ebe7de]/75 border-[#c8c2b4] text-[#45484c]'
            }`}
          >
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#6f6b63] dark:text-[#8c9299] mb-1.5">
                System Notice
              </p>
              <h2 className={`text-base font-serif font-medium ${isDark ? 'text-[#edeae2]' : 'text-[#1f2428]'}`}>
                Authorized Personnel Sign-In
              </h2>
              <p className="mt-1.5 leading-relaxed">
                Access to employee records, attendance sheets, payroll registers, and statutory filings is governed strictly by your assigned account role.
              </p>
            </div>

            <div
              className={`p-3 rounded border space-y-1.5 font-mono text-[11px] ${
                isDark
                  ? 'bg-[#17191c] border-[#31353d] text-[#a7adb4]'
                  : 'bg-[#f4f1ea] border-[#c8c2b4] text-[#3e4246]'
              }`}
            >
              <div className="flex justify-between gap-2">
                <span className="opacity-70">Studio:</span>
                <span>Madhapur, HYD</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="opacity-70">Shift Window:</span>
                <span>19:30 – 04:30 IST</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="opacity-70">CIN:</span>
                <span>{COMPANY_INFO.cin}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="opacity-70">Database:</span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#4c725a]" />
                  Turso Cloud
                </span>
              </div>
            </div>
          </div>

          {/* Right Form Column */}
          <div className="md:col-span-7 p-6 sm:p-7 space-y-5">
            <div>
              <h3 className="text-base font-serif font-medium">Enter Account Credentials</h3>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-[#9aa1a8]' : 'text-[#5b5e61]'}`}>
                Sign in with your `@techinfo.co` work email and password
              </p>
            </div>

            {error && (
              <div className="p-3 rounded border bg-[#7c3a3a]/10 border-[#7c3a3a]/35 text-xs text-[#733838] dark:text-[#d99b9b] font-medium">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
              <label className="block">
                <span className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-[#c2c6cc]' : 'text-[#3a3e42]'}`}>
                  Work Email ID
                </span>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#6d747a] absolute left-3 top-1/2 -translate-y-1/2" />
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
                    className={`w-full pl-9 pr-3.5 py-2 rounded border text-sm outline-none focus:border-[#2f4550] ${
                      isDark
                        ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8]'
                        : 'bg-[#ebe7de] border-[#bfb8a9] text-[#1f2428] focus:bg-[#f9f7f2]'
                    }`}
                  />
                </div>
              </label>

              <label className="block">
                <span className={`block text-xs font-semibold mb-1.5 ${isDark ? 'text-[#c2c6cc]' : 'text-[#3a3e42]'}`}>
                  Password
                </span>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6d747a] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    ref={passwordInputRef}
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter account password"
                    className={`w-full pl-9 pr-9 py-2 rounded border text-sm outline-none focus:border-[#2f4550] ${
                      isDark
                        ? 'bg-[#16181c] border-[#343840] text-[#e2e4e8]'
                        : 'bg-[#ebe7de] border-[#bfb8a9] text-[#1f2428] focus:bg-[#f9f7f2]'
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

              <Button type="submit" disabled={loading} className="w-full py-2.5">
                {loading ? 'Verifying Credentials...' : 'Sign In to Portal'}
                <ArrowRight className="w-4 h-4" />
              </Button>
            </form>

            <div className={`pt-3 border-t flex items-center justify-between text-[11px] ${isDark ? 'border-[#31353d] text-[#8d9399]' : 'border-[#c8c2b4] text-[#5e6266]'}`}>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#4c725a]" /> JWT Session • Turso Encrypted
              </span>
              <span>{COMPANY_INFO.shortName} HRMS</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Legal Footer */}
      <p className={`text-center text-[11px] font-mono mt-4 ${isDark ? 'text-[#6c7278]' : 'text-[#67645c]'}`}>
        {COMPANY_INFO.address}
      </p>
    </div>
  );
}
