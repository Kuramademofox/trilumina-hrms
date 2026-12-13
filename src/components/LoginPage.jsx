import React, { useRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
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
      className={`min-h-screen flex flex-col items-center justify-center p-4 ${
        isDark ? 'bg-[#121518] text-[#e2e8f0]' : 'bg-[#f1f3f6] text-[#1e293b]'
      }`}
    >
      <div
        className={`w-full max-w-[400px] rounded-md border shadow-xs p-6 sm:p-8 ${
          isDark
            ? 'bg-[#1a1e24] border-[#2b313a]'
            : 'bg-white border-[#d8dce2]'
        }`}
      >
        <div className={`pb-5 mb-5 border-b ${isDark ? 'border-[#2b313a]' : 'border-[#e5e7eb]'}`}>
          <h1 className="text-lg font-semibold tracking-tight">
            {COMPANY_INFO.shortName} HRMS
          </h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            Sign in with your company email and password
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded border bg-red-50 border-red-200 text-xs text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <label className="block">
            <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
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
              className={`w-full px-3 py-2 rounded border text-sm outline-none focus:border-[#2c4a66] ${
                isDark
                  ? 'bg-[#121518] border-[#2f3640] text-white placeholder:text-slate-500'
                  : 'bg-white border-[#cbd2db] text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </label>

          <label className="block">
            <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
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
                placeholder="Password"
                className={`w-full px-3 pr-9 py-2 rounded border text-sm outline-none focus:border-[#2c4a66] ${
                  isDark
                    ? 'bg-[#121518] border-[#2f3640] text-white placeholder:text-slate-500'
                    : 'bg-white border-[#cbd2db] text-slate-900 placeholder:text-slate-400'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                aria-label="Toggle password visibility"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <Button type="submit" disabled={loading} className="w-full py-2">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className={`mt-5 pt-4 border-t text-[11px] ${isDark ? 'border-[#2b313a] text-slate-400' : 'border-[#e5e7eb] text-slate-500'}`}>
          Need access or a password reset? Contact HR or an Owner.
        </p>
      </div>
    </div>
  );
}
