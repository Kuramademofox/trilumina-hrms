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
        isDark ? 'bg-[#181c22] text-[#e6ebf2]' : 'bg-[#dfe3e8] text-[#242932]'
      }`}
    >
      <div
        className={`w-full max-w-[400px] rounded-md border p-6 sm:p-8 ${
          isDark
            ? 'bg-[#222730] border-[#343b48]'
            : 'bg-[#eceff2] border-[#c6cdd6]'
        }`}
      >
        <div className={`pb-5 mb-5 border-b ${isDark ? 'border-[#343b48]' : 'border-[#c6cdd6]'}`}>
          <h1 className="text-lg font-semibold tracking-tight">
            {COMPANY_INFO.shortName} HRMS
          </h1>
          <p className={`text-xs mt-1 ${isDark ? 'text-[#aeb8c4]' : 'text-[#525c6a]'}`}>
            Sign in with your company email and password
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded border bg-[#7d3737]/10 border-[#7d3737]/30 text-xs text-[#7d3737] dark:bg-red-950/40 dark:border-red-900 dark:text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          <label className="block">
            <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbd5e1]' : 'text-[#3c434f]'}`}>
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
              className={`w-full px-3 py-2 rounded border text-sm outline-none focus:border-[#4e6d8f] ${
                isDark
                  ? 'bg-[#181c22] border-[#343b48] text-[#e6ebf2] placeholder:text-[#7c8796]'
                  : 'bg-[#f4f6f8] border-[#bdc4ce] text-[#242932] placeholder:text-[#747e8c] focus:bg-[#f9fafb]'
              }`}
            />
          </label>

          <label className="block">
            <span className={`block text-xs font-medium mb-1.5 ${isDark ? 'text-[#cbd5e1]' : 'text-[#3c434f]'}`}>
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
                className={`w-full px-3 pr-9 py-2 rounded border text-sm outline-none focus:border-[#4e6d8f] ${
                  isDark
                    ? 'bg-[#181c22] border-[#343b48] text-[#e6ebf2] placeholder:text-[#7c8796]'
                    : 'bg-[#f4f6f8] border-[#bdc4ce] text-[#242932] placeholder:text-[#747e8c] focus:bg-[#f9fafb]'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPwd((s) => !s)}
                aria-label="Toggle password visibility"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#747e8c] hover:text-[#242932] dark:hover:text-white cursor-pointer"
              >
                {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </label>

          <Button type="submit" disabled={loading} className="w-full py-2">
            {loading ? 'Signing in...' : 'Sign In'}
          </Button>
        </form>

        <p className={`mt-5 pt-4 border-t text-[11px] ${isDark ? 'border-[#343b48] text-[#9aa5b3]' : 'border-[#c6cdd6] text-[#525c6a]'}`}>
          Need access or a password reset? Contact HR or an Owner.
        </p>
      </div>
    </div>
  );
}
