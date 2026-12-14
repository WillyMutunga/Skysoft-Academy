import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Lock, Mail, Phone, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';

export default function AuthPage({ initialMode = 'login' }) {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const redirectTo = location.state?.from || '/dashboard';

  // 'login' | 'register' | 'forgot' | 'reset'
  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [resetToken, setResetToken] = useState(searchParams.get('token') || '');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    if (searchParams.get('token')) {
      setResetToken(searchParams.get('token'));
    }
    setError('');
    setSuccess('');
  }, [initialMode, searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const res = await api.forgotPassword(email);
        setSuccess(res.message || 'If an account matches that email, a reset link has been sent.');
        return;
      }
      if (mode === 'reset') {
        const res = await api.resetPassword(resetToken, password);
        setSuccess(res.message || 'Password reset successfully. You can now sign in.');
        setMode('login');
        setPassword('');
        return;
      }

      const loggedUser =
        mode === 'login'
          ? await login(email, password)
          : await register({ full_name: fullName, email, phone, password });

      if (['admin', 'instructor'].includes(loggedUser.role) && redirectTo === '/dashboard') {
        navigate('/admin', { replace: true });
      } else {
        navigate(redirectTo, { replace: true });
      }
    } catch (err) {
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-[82vh] items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Institutional Header with Uncropped Crest */}
        <div className="bg-[#0033CC] px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white p-1.5 shadow-md ring-2 ring-[#FACC15]">
            <img src="/logo.jpg" alt="SkySoft Academy Logo" className="h-full w-full object-contain" />
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-tight">
            SkySoft Academy Portal
          </h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#FACC15]">
            School of Technology &amp; Innovation
          </p>
        </div>

        {/* Mode Switch Tabs (Sign In / Register) */}
        {(mode === 'login' || mode === 'register') && (
          <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F8FAFC]">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
                setSuccess('');
              }}
              className={`py-3 text-xs font-extrabold uppercase tracking-wider ${
                mode === 'login'
                  ? 'border-b-2 border-[#0033CC] bg-white text-[#0033CC]'
                  : 'text-slate-500 hover:text-[#0B1F51]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
                setSuccess('');
              }}
              className={`py-3 text-xs font-extrabold uppercase tracking-wider ${
                mode === 'register'
                  ? 'border-b-2 border-[#D32F2F] bg-white text-[#D32F2F]'
                  : 'text-slate-500 hover:text-[#0B1F51]'
              }`}
            >
              New Student Application
            </button>
          </div>
        )}

        <div className="p-6 sm:p-7">
          {success && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#C62828]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'forgot' && (
              <div className="text-center">
                <h2 className="font-display text-lg font-extrabold text-[#0B1F51]">Forgot Password</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Enter your registered email to receive a 60-minute password reset link.
                </p>
              </div>
            )}

            {mode === 'reset' && (
              <div className="text-center">
                <h2 className="font-display text-lg font-extrabold text-[#0B1F51]">Set New Password</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Paste your reset token (pre-filled from email link) and choose a new password.
                </p>
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Full Name</label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Faith Njeri"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode !== 'reset' && (
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Email Address</label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode === 'reset' && (
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Reset Token</label>
                <input
                  type="text"
                  required
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  placeholder="Paste reset token"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-xs text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                />
              </div>
            )}

            {mode === 'register' && (
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  M-Pesa Phone Number
                </label>
                <div className="relative mt-1">
                  <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
              </div>
            )}

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                    {mode === 'reset' ? 'New Password' : 'Password'}
                  </label>
                  {mode === 'login' && (
                    <Link
                      to="/forgot-password"
                      className="text-xs font-bold text-[#0033CC] hover:text-[#D32F2F]"
                    >
                      Forgot password?
                    </Link>
                  )}
                </div>
                <div className="relative mt-1">
                  <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 text-sm font-extrabold uppercase tracking-wider ${
                mode === 'register' ? 'btn-crimson' : 'btn-royal'
              }`}
            >
              {submitting
                ? 'Please wait...'
                : mode === 'login'
                ? 'Sign In to Portal'
                : mode === 'register'
                ? 'Create Student Account'
                : mode === 'forgot'
                ? 'Send Password Reset Link'
                : 'Reset Password'}
            </button>
          </form>

          {(mode === 'forgot' || mode === 'reset') && (
            <div className="mt-5 text-center">
              <Link to="/login" className="text-xs font-bold text-[#0033CC] hover:underline">
                &larr; Return to Sign In
              </Link>
            </div>
          )}

          {mode === 'register' && (
            <p className="mt-4 text-center text-[11px] text-slate-500">
              By creating an account, you agree to our{' '}
              <Link to="/terms" className="font-bold text-[#0033CC] hover:underline">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link to="/privacy-policy" className="font-bold text-[#0033CC] hover:underline">
                Privacy Policy
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
