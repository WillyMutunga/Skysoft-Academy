import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Clock,
  Laptop,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';
import CourseCard from '../components/CourseCard';

export default function HomePage() {
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getCourses()
      .then((res) => setCourses(res.courses || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="bg-[#F8FAFC]">
      {/* HERO SECTION: Full-Width Royal Blue Institutional Container + Gold Curved Accent */}
      <section className="w-full px-3 pt-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0033CC] via-[#0A369D] to-[#0B1F51] px-6 py-12 text-white shadow-hero sm:px-10 lg:px-14 lg:py-16">
          {/* Subtle Architectural Grid Accent */}
          <div
            className="pointer-events-none absolute inset-0 opacity-10"
            style={{
              backgroundImage:
                'radial-gradient(#ffffff 1px, transparent 1px)',
              backgroundSize: '24px 24px',
            }}
          />

          <div className="relative z-10 grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              {/* Gold "Enrollment Ongoing" Pill */}
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51] shadow-sm">
                <Sparkles className="h-3.5 w-3.5" />
                Enrollment Ongoing — 2026 Tech Intakes
              </div>

              <h1 className="mt-5 font-display text-3xl font-extrabold uppercase leading-tight tracking-tight text-white sm:text-5xl">
                Launch Your Tech Career at{' '}
                <span className="text-[#FACC15]">SkySoft Academy</span>
              </h1>

              <p className="mt-4 max-w-2xl text-base leading-relaxed text-blue-100 sm:text-lg">
                School of Technology &amp; Innovation — powered by{' '}
                <strong className="text-white">SkySoft Systems</strong>. Master practical,
                high-demand skills in 4–8 weeks with live labs, instant M-Pesa enrollment,
                and cryptographically verified Certificates of Competence.
              </p>

              {/* Hero CTAs */}
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/courses"
                  className="btn-crimson px-7 py-3.5 text-sm font-extrabold uppercase tracking-wider shadow-lg"
                >
                  Enroll Now
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/verify/SSA-2026-FSWD01"
                  className="inline-flex items-center gap-2 rounded-lg border-2 border-white/30 bg-white/10 px-6 py-3 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white hover:text-[#0B1F51]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                  Verify a Certificate
                </Link>
              </div>

              {/* Institutional Trust Metrics */}
              <div className="mt-8 grid grid-cols-3 gap-4 border-t border-white/15 pt-6 sm:max-w-lg">
                <div>
                  <div className="font-display text-2xl font-extrabold text-[#FACC15]">4–8 Wks</div>
                  <div className="text-xs font-medium text-blue-100">Intensive Tracks</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-white">100%</div>
                  <div className="text-xs font-medium text-blue-100">Practical Labs</div>
                </div>
                <div>
                  <div className="font-display text-2xl font-extrabold text-[#FACC15]">M-Pesa</div>
                  <div className="text-xs font-medium text-blue-100">Instant Activation</div>
                </div>
              </div>
            </div>

            {/* Right Institutional Highlights Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/20 bg-white p-6 text-[#0B1F51] shadow-xl">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src="/logo.jpg"
                      alt="SkySoft Academy Crest"
                      className="h-14 w-14 shrink-0 rounded-xl bg-white object-contain"
                    />
                    <div>
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0033CC]">
                        Academic Standards
                      </div>
                      <h2 className="font-display text-lg font-extrabold uppercase text-[#0B1F51]">
                        Why SkySoft Academy?
                      </h2>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#D32F2F] px-3 py-1 text-xs font-extrabold uppercase text-white">
                    Certified
                  </span>
                </div>

                <ul className="mt-4 space-y-3.5 text-sm">
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EAB308]" />
                    <span>
                      <strong className="text-[#0B1F51]">Flexible Study Modes:</strong> Day, Evening, and
                      Weekend classes — Online or Physical Nairobi Lab.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EAB308]" />
                    <span>
                      <strong className="text-[#0B1F51]">Daraja M-Pesa STK Push:</strong> Seamless one-tap
                      enrollment with instant official tuition receipts.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EAB308]" />
                    <span>
                      <strong className="text-[#0B1F51]">SHA-256 Verified Credentials:</strong> QR-coded PDF
                      Certificates verifiable online by employers.
                    </span>
                  </li>
                  <li className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EAB308]" />
                    <span>
                      <strong className="text-[#0B1F51]">Industry Mentors:</strong> Learn directly from
                      practicing SkySoft Systems engineers and architects.
                    </span>
                  </li>
                </ul>

                <div className="mt-5 rounded-xl bg-[#F8FAFC] p-3.5 text-xs text-slate-600 ring-1 ring-slate-200">
                  <strong className="text-[#0033CC]">Next Cohort Starts Monday:</strong> Tuition starts from{' '}
                  <strong className="text-[#D32F2F]">KES 10,500</strong> — zero hidden exam fees.
                </div>
              </div>
            </div>
          </div>

          {/* Subtle Vibrant Gold Curved Accent Border at bottom of Hero */}
          <svg
            viewBox="0 0 1440 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="pointer-events-none absolute bottom-0 left-0 w-full"
            preserveAspectRatio="none"
          >
            <path
              d="M0 48H1440V14C1120 46 320 46 0 14V48Z"
              fill="#FACC15"
              fillOpacity="0.95"
            />
          </svg>
        </div>
      </section>

      {/* INSTITUTIONAL TRACKS QUICK BAR */}
      <section className="w-full px-4 py-10 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-[#0033CC]">
              Career-Ready Specializations
            </p>
            <h2 className="institutional-heading mt-1 text-2xl sm:text-3xl">
              Explore Our 6 Technology Tracks
            </h2>
          </div>
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#0033CC] hover:text-[#D32F2F]"
          >
            View Full Filterable Catalog <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-5 flex flex-wrap gap-2.5">
          {TRACKS.map((track) => (
            <Link
              key={track}
              to={`/courses?track=${encodeURIComponent(track)}`}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0B1F51] shadow-sm transition hover:border-[#0033CC] hover:bg-[#0033CC] hover:text-white"
            >
              {track}
            </Link>
          ))}
        </div>

        {/* FEATURED COURSES GRID */}
        <div className="mt-8">
          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {courses.map((course) => (
                <CourseCard key={course.id} course={course} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* HOW IT WORKS INSTITUTIONAL STRIP */}
      <section className="border-y border-slate-200 bg-white py-14">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="text-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF0FF] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
              Seamless Digital College Experience
            </span>
            <h2 className="institutional-heading mt-3 text-2xl sm:text-3xl">
              From Enrollment to Verified Certificate
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Laptop,
                step: '01',
                title: 'Choose Your Track',
                desc: 'Compare syllabi, durations (4–8 weeks), study modes, and transparent tuition in KES.',
              },
              {
                icon: Smartphone,
                step: '02',
                title: 'Pay via M-Pesa STK Push',
                desc: 'Enter your 07XX/01XX phone, confirm PIN on your handset, and unlock instant access.',
              },
              {
                icon: Users,
                step: '03',
                title: 'Complete Labs & Quizzes',
                desc: 'Study video modules, structured notes, project files, and pass end-of-module MCQ quizzes.',
              },
              {
                icon: Award,
                step: '04',
                title: 'Earn Verified Certificate',
                desc: 'Download your SkySoft Academy PDF Certificate with SHA-256 hash and scannable QR code.',
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-slate-200 bg-[#F8FAFC] p-6"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0033CC] text-white">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-display text-2xl font-extrabold text-[#FACC15]">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-4 font-display text-base font-extrabold uppercase text-[#0B1F51]">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* BOTTOM ADMISSIONS BANNER */}
      <section className="w-full px-4 py-12 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-col items-center justify-between gap-6 rounded-2xl bg-[#0B1F51] px-8 py-9 text-white shadow-lg md:flex-row">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FACC15]">
              <Clock className="h-4 w-4" />
              Limited Lab Seats Per Cohort
            </div>
            <h2 className="mt-1 font-display text-2xl font-extrabold uppercase">
              Ready to Upgrade Your Skills With SkySoft Academy?
            </h2>
            <p className="mt-1 text-sm text-blue-100">
              Create your student account in 30 seconds and pay directly via M-Pesa STK Push or Paybill 522533.
            </p>
          </div>
          <div className="flex shrink-0 gap-3">
            <Link to="/courses" className="btn-crimson px-6 py-3 text-sm font-extrabold uppercase">
              Apply Now
            </Link>
            <Link
              to="/login"
              className="rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-bold text-white hover:bg-white hover:text-[#0B1F51]"
            >
              Student Portal
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
