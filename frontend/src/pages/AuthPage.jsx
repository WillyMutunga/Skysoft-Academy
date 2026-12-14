import React, { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, GraduationCap, KeyRound, Lock, Mail, Phone, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/dashboard';

  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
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

  const quickFill = (demoEmail) => {
    setMode('login');
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="flex min-h-[82vh] items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Institutional Header */}
        <div className="bg-[#0033CC] px-6 py-7 text-center text-white">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-white p-1.5 shadow-md ring-2 ring-[#FACC15]">
            <img
              src="/logo.jpg"
              alt="SkySoft Academy Logo"
              className="h-full w-full object-contain"
            />
          </div>
          <h1 className="mt-3 font-display text-2xl font-extrabold uppercase tracking-tight">
            SkySoft Academy Portal
          </h1>
          <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-[#FACC15]">
            School of Technology &amp; Innovation
          </p>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F8FAFC]">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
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

        <div className="p-6 sm:p-7">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-[#C62828]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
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

            <div>
              <label className="block text-xs font-bold uppercase text-[#0B1F51]">Email Address</label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@skysoftacademy.ac.ke"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                />
              </div>
            </div>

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

            <div>
              <label className="block text-xs font-bold uppercase text-[#0B1F51]">Password</label>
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

            <button
              type="submit"
              disabled={submitting}
              className={`w-full py-3 text-sm font-extrabold uppercase tracking-wider ${
                mode === 'login' ? 'btn-royal' : 'btn-crimson'
              }`}
            >
              {submitting
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign In to Portal'
                : 'Create Student Account'}
            </button>
          </form>

          {/* Seeded Role Demo Quick-Fill */}
          <div className="mt-6 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0033CC]">
              <KeyRound className="h-3.5 w-3.5" />
              Quick-Fill Seeded Demo Accounts (Password123!)
            </div>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => quickFill('brian.mwangi@student.skysoftacademy.ac.ke')}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => quickFill('grace.wanjiku@skysoftacademy.ac.ke')}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
              >
                Instructor
              </button>
              <button
                type="button"
                onClick={() => quickFill('admin@skysoftacademy.ac.ke')}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-bold text-[#D32F2F] hover:border-[#D32F2F]"
              >
                Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
