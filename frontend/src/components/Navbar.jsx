import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Award,
  BookOpen,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `px-3 py-2 text-sm font-semibold rounded-lg transition-colors ${
      isActive
        ? 'bg-[#0033CC] text-white'
        : 'text-[#0B1F51] hover:bg-[#EBF0FF] hover:text-[#0033CC]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white shadow-sm">
      {/* Top Institutional Announcement Strip */}
      <div className="bg-[#0B1F51] text-white">
        <div className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6 lg:px-10 xl:px-14">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
              Enrollment Ongoing
            </span>
            <span className="hidden text-slate-200 sm:inline">
              Day, Evening &amp; Weekend Intakes — Online &amp; Physical Labs
            </span>
          </div>
          <div className="flex items-center gap-4 text-slate-200">
            <span className="inline-flex items-center gap-1">
              <Phone className="h-3.5 w-3.5 text-[#FACC15]" />
              {import.meta.env.VITE_SUPPORT_PHONE || '+254 700 123 456'}
            </span>
            <Link
              to="/verify/SSA-2026-FSWD01"
              className="hidden items-center gap-1 font-medium text-[#FACC15] hover:underline md:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Verify Certificate
            </Link>
          </div>
        </div>
      </div>

      {/* Main Navigation Bar */}
      <div className="flex h-16 w-full items-center justify-between px-4 sm:px-6 lg:px-10 xl:px-14">
        {/* Institutional Crest Brand */}
        <Link to="/" className="flex items-center gap-3">
          <img
            src="/logo.jpg"
            alt="SkySoft Academy — School of Technology & Innovation"
            className="h-12 w-12 shrink-0 rounded-lg bg-white object-contain"
          />
          <div className="leading-tight">
            <div className="font-display text-lg font-extrabold uppercase tracking-tight text-[#0B1F51]">
              SkySoft <span className="text-[#0033CC]">Academy</span>
            </div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
              School of Technology &amp; Innovation
            </div>
          </div>
        </Link>

        {/* Desktop Links */}
        <nav className="hidden items-center gap-1.5 md:flex">
          <NavLink to="/" end className={navLinkClass}>
            Home
          </NavLink>
          <NavLink to="/courses" className={navLinkClass}>
            Courses
          </NavLink>
          <NavLink to="/verify/SSA-2026-FSWD01" className={navLinkClass}>
            Verify Certificate
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
          {user && (
            <NavLink to="/dashboard" className={navLinkClass}>
              Student Portal
            </NavLink>
          )}
          {user && ['admin', 'instructor'].includes(user.role) && (
            <NavLink to="/admin" className={navLinkClass}>
              Admin Portal
            </NavLink>
          )}
        </nav>

        {/* Auth / CTA Controls */}
        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <div className="flex items-center gap-2.5">
              <Link
                to={user.role === 'admin' ? '/admin' : '/dashboard'}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-sm font-semibold text-[#0B1F51] hover:border-[#0033CC]"
              >
                <User className="h-4 w-4 text-[#0033CC]" />
                <span>{user.full_name.split(' ')[0]}</span>
                <span className="rounded bg-[#EBF0FF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#0033CC]">
                  {user.role}
                </span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-semibold text-slate-600 hover:border-[#D32F2F] hover:text-[#D32F2F]"
                title="Sign Out"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-lg px-3.5 py-2 text-sm font-semibold text-[#0B1F51] hover:bg-[#F8FAFC] hover:text-[#0033CC]"
              >
                Student Login
              </Link>
              <Link to="/courses" className="btn-crimson px-4 py-2 text-sm">
                Enroll Now
              </Link>
            </>
          )}
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-[#0B1F51] hover:bg-slate-100 md:hidden"
          aria-label="Toggle Menu"
        >
          {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 md:hidden">
          <div className="flex flex-col gap-1.5">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/courses" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <span className="inline-flex items-center gap-2">
                <BookOpen className="h-4 w-4" /> Courses Catalog
              </span>
            </NavLink>
            <NavLink
              to="/verify/SSA-2026-FSWD01"
              onClick={() => setMobileOpen(false)}
              className={navLinkClass}
            >
              <span className="inline-flex items-center gap-2">
                <Award className="h-4 w-4" /> Verify Certificate
              </span>
            </NavLink>
            <NavLink to="/contact" onClick={() => setMobileOpen(false)} className={navLinkClass}>
              Contact &amp; Admissions
            </NavLink>
            {user && (
              <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                <span className="inline-flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4" /> Student Portal
                </span>
              </NavLink>
            )}
            {user && ['admin', 'instructor'].includes(user.role) && (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className={navLinkClass}>
                Admin &amp; Instructor Portal
              </NavLink>
            )}
            <div className="mt-3 border-t border-slate-200 pt-3">
              {user ? (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#D32F2F] px-4 py-2.5 text-sm font-semibold text-[#D32F2F]"
                >
                  <LogOut className="h-4 w-4" /> Sign Out ({user.full_name})
                </button>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-outline-royal py-2.5 text-sm"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/courses"
                    onClick={() => setMobileOpen(false)}
                    className="btn-crimson py-2.5 text-sm"
                  >
                    Enroll Now
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
