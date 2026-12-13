import React, { useRef, useState } from 'react';
import { Eye, EyeOff, ArrowRight } from 'lucide-react';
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
      className={`min-h-screen flex items-center justify-center p-4 sm:p-6 ${
        isDark
          ? 'bg-[radial-gradient(circle_at_20%_10%,#1b1a17_0%,#121110_55%,#0c0c0b_100%)] text-[#edeae4]'
          : 'bg-[radial-gradient(circle_at_18%_12%,#e0dad0_0%,#d2cbbd_52%,#c7bfb0_100%)] text-[#22201d]'
      }`}
    >
      <div
        className={`w-full max-w-3xl rounded-xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 transition-all duration-200 ${
          isDark
            ? 'border-[#33302c] shadow-[0_24px_56px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]'
            : 'border-[#b9b0a0] shadow-[0_24px_52px_-14px_rgba(38,32,24,0.28),0_6px_16px_-4px_rgba(38,32,24,0.12)]'
        }`}
      >
        {/* Left Corporate Brand Panel */}
        <div className="md:col-span-5 bg-gradient-to-b from-[#233831] to-[#192823] text-[#f3efe7] p-7 sm:p-8 flex flex-col justify-between gap-8 border-b md:border-b-0 md:border-r border-[#314a41]">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-md bg-[#36594d] border border-[#4c7869] text-[#f6f4ef] font-semibold text-base flex items-center justify-center shadow-[0_2px_6px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.2)]">
                T
              </div>
              <div>
                <p className="font-semibold text-sm tracking-tight text-white">{COMPANY_INFO.shortName} HRMS</p>
                <p className="text-[11px] text-[#b4c4bc]">Workforce &amp; Payroll Portal</p>
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <h1 className="text-xl font-semibold tracking-tight text-[#f6f4ef]">
                Employee &amp; Management Access
              </h1>
              <p className="text-xs leading-relaxed text-[#c4d1ca]">
                Sign in with your company credentials to view attendance, shifts, leave balances, payslips, and team operations.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 space-y-1.5 text-[11px] text-[#b4c4bc]">
            <p className="font-medium text-[#e4ebe7]">{COMPANY_INFO.name}</p>
            <p>Madhapur, Hyderabad • Shift 19:30 – 04:30 IST</p>
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div
          className={`md:col-span-7 p-7 sm:p-8 flex flex-col justify-center ${
            isDark
              ? 'bg-gradient-to-b from-[#22211e] to-[#1a1917]'
              : 'bg-gradient-to-b from-[#f8f6f2] to-[#eeebe3]'
          }`}
        >
          <div className="mb-6">
            <h2 className="text-lg font-semibold tracking-tight">Sign In</h2>
            <p className={`text-xs mt-1 ${isDark ? 'text-[#a8a299]' : 'text-[#5c564e]'}`}>
              Use your <span className="font-medium">@techinfo.co</span> work email and password
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-md border bg-[#7d3737]/12 border-[#7d3737]/35 text-xs text-[#7d3737] dark:bg-red-950/50 dark:border-red-900 dark:text-red-300">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
            <label className="block">
              <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbc5bc]' : 'text-[#3d3933]'}`}>
                Work Email
              </span>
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
                className={`w-full px-3.5 py-2.5 rounded-md border text-sm outline-none transition-all hover:border-[#788a83] focus:border-[#2c4940] ${
                  isDark
                    ? 'bg-[#141312] border-[#33302c] text-[#edeae4] placeholder:text-[#756f66] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]'
                    : 'bg-[#ebe6dd] border-[#bdb4a4] text-[#22201d] placeholder:text-[#7b746a] focus:bg-[#f6f4ef] shadow-[inset_0_1px_2px_rgba(38,32,24,0.08)]'
                }`}
              />
            </label>

            <label className="block">
              <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbc5bc]' : 'text-[#3d3933]'}`}>
                Password
              </span>
              <div className="relative">
                <input
                  ref={passwordInputRef}
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className={`w-full px-3.5 pr-10 py-2.5 rounded-md border text-sm outline-none transition-all hover:border-[#788a83] focus:border-[#2c4940] ${
                    isDark
                      ? 'bg-[#141312] border-[#33302c] text-[#edeae4] placeholder:text-[#756f66] shadow-[inset_0_1px_3px_rgba(0,0,0,0.45)]'
                      : 'bg-[#ebe6dd] border-[#bdb4a4] text-[#22201d] placeholder:text-[#7b746a] focus:bg-[#f6f4ef] shadow-[inset_0_1px_2px_rgba(38,32,24,0.08)]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((s) => !s)}
                  aria-label="Toggle password visibility"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7b746a] hover:text-[#22201d] dark:hover:text-white cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>

            <Button type="submit" disabled={loading} className="w-full py-2.5 mt-1">
              {loading ? 'Signing in...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </form>

          <p className={`mt-5 pt-4 border-t text-[11px] ${isDark ? 'border-[#33302c] text-[#9c968d]' : 'border-[#d3cbbd] text-[#635c52]'}`}>
            Need access or a password reset? Contact HR or an Owner.
          </p>
        </div>
      </div>
    </div>
  );
}
