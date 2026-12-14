import React from 'react';
import { Link } from 'react-router-dom';
import { Globe, GraduationCap, Mail, MapPin, Phone, ShieldCheck } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="mt-auto bg-[#D32F2F] text-white">
      {/* Subtle Gold Institutional Top Divider */}
      <div className="h-1.5 w-full bg-[#FACC15]" />

      <div className="w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-14">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Institutional Identity */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow-sm ring-2 ring-[#FACC15]">
                <img
                  src="/logo.jpg"
                  alt="SkySoft Academy Logo"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <h3 className="font-display text-lg font-extrabold uppercase tracking-wide text-white">
                  SkySoft Academy
                </h3>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#FACC15]">
                  School of Technology &amp; Innovation
                </p>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-red-50">
              Practical, employer-aligned short courses equipping East Africa’s next generation of software engineers,
              network defenders, AI builders, and fintech integrators.
            </p>
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#C62828] px-3 py-2 text-xs font-bold uppercase tracking-wider text-white ring-1 ring-white/20">
              <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
              Powered by SkySoft Systems
            </div>
          </div>

          {/* Academic Tracks */}
          <div>
            <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FACC15]">
              Short-Course Tracks
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-red-50">
              <li>
                <Link to="/courses?track=Full-Stack%20Web%20Development" className="hover:text-[#FACC15] hover:underline">
                  Full-Stack Web Development
                </Link>
              </li>
              <li>
                <Link to="/courses?track=Networking%20%26%20Cybersecurity" className="hover:text-[#FACC15] hover:underline">
                  Networking &amp; Cybersecurity
                </Link>
              </li>
              <li>
                <Link to="/courses?track=Python%20%26%20AI%20Automation" className="hover:text-[#FACC15] hover:underline">
                  Python &amp; AI Automation
                </Link>
              </li>
              <li>
                <Link to="/courses?track=M-Pesa%20%26%20API%20Integration" className="hover:text-[#FACC15] hover:underline">
                  M-Pesa Daraja &amp; API Integration
                </Link>
              </li>
              <li>
                <Link to="/courses?track=Cloud%20%26%20DevOps" className="hover:text-[#FACC15] hover:underline">
                  Cloud Computing &amp; DevOps
                </Link>
              </li>
              <li>
                <Link to="/courses?track=IT%20Support" className="hover:text-[#FACC15] hover:underline">
                  Computer Maintenance &amp; IT Support
                </Link>
              </li>
            </ul>
          </div>

          {/* Student Services */}
          <div>
            <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FACC15]">
              Quick Links
            </h4>
            <ul className="mt-4 space-y-2.5 text-sm text-red-50">
              <li>
                <Link to="/courses" className="hover:text-[#FACC15] hover:underline">
                  Browse All Courses
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="hover:text-[#FACC15] hover:underline">
                  Student Learning Portal
                </Link>
              </li>
              <li>
                <Link to="/verify/SSA-2026-FSWD01" className="hover:text-[#FACC15] hover:underline">
                  Certificate Verification Registry
                </Link>
              </li>
              <li>
                <Link to="/admin" className="hover:text-[#FACC15] hover:underline">
                  Instructor &amp; Registrar Portal
                </Link>
              </li>
              <li>
                <Link to="/login" className="hover:text-[#FACC15] hover:underline">
                  Student Sign In / Apply
                </Link>
              </li>
            </ul>
          </div>

          {/* Admissions & Contact Channels */}
          <div>
            <h4 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#FACC15]">
              Admissions &amp; Contact
            </h4>
            <ul className="mt-4 space-y-3 text-sm text-red-50">
              <li className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                <div>
                  <div className="font-semibold text-white">
                    {import.meta.env.VITE_SUPPORT_PHONE || '+254 700 123 456'}
                  </div>
                  <div className="text-xs text-red-100">Mon – Sat, 8:00 AM – 7:00 PM EAT</div>
                </div>
              </li>
              <li className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                <span>{import.meta.env.VITE_SUPPORT_EMAIL || 'admissions@skysoftacademy.ac.ke'}</span>
              </li>
              <li className="flex items-start gap-2.5">
                <Globe className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                <span>www.skysoftacademy.ac.ke</span>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                <span>SkySoft Innovation Hub, Westlands, Nairobi, Kenya</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Bottom Institutional Copyright Bar */}
      <div className="border-t border-white/20 bg-[#C62828]">
        <div className="flex w-full flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-red-50 sm:flex-row sm:px-6 lg:px-10 xl:px-14">
          <p>
            © {new Date().getFullYear()} SkySoft Academy — School of Technology &amp; Innovation. All rights reserved.
          </p>
          <p className="font-semibold text-white">
            M-Pesa Paybill: <span className="text-[#FACC15]">{import.meta.env.VITE_PAYBILL_NUMBER || '522533'}</span>{' '}
            &nbsp;|&nbsp; Powered by <span className="text-[#FACC15]">SkySoft Systems</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
