import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  HelpCircle,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  User,
  Wrench,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import MpesaCheckoutModal from '../components/MpesaCheckoutModal';

export default function CourseDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState(null);
  const [enrollment, setEnrollment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openModules, setOpenModules] = useState({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  const loadCourse = () => {
    setLoading(true);
    api
      .getCourseBySlug(slug)
      .then((res) => {
        setCourse(res.course);
        setEnrollment(res.enrollment || null);
        if (res.course?.modules?.length) {
          setOpenModules({ [res.course.modules[0].id]: true });
        }
      })
      .catch((err) => setError(err.message || 'Course could not be loaded.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadCourse();
  }, [slug]);

  const toggleModule = (id) => {
    setOpenModules((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center bg-[#F8FAFC]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0033CC] border-t-[#FACC15]" />
      </div>
    );
  }

  if (error || !course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h2 className="font-display text-2xl font-extrabold text-[#0B1F51]">Course Not Found</h2>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <Link to="/courses" className="btn-royal mt-6">
          Back to Course Catalog
        </Link>
      </div>
    );
  }

  const isEnrolled = enrollment && ['active', 'completed'].includes(enrollment.status);
  const isStaff = user && ['admin', 'instructor'].includes(user.role);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Royal Blue Institutional Hero Header */}
      <section className="bg-gradient-to-br from-[#0033CC] via-[#0A369D] to-[#0B1F51] pb-14 pt-8 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <Link
            to="/courses"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-200 hover:text-[#FACC15]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Course Catalog
          </Link>

          <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="rounded-full bg-[#FACC15] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
                  {course.track}
                </span>
                <span className="rounded-full bg-[#D32F2F] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-white">
                  {course.duration_label}
                </span>
                <span className="rounded-full bg-white/15 px-3 py-1 font-mono text-xs font-bold text-white">
                  {course.code}
                </span>
              </div>

              <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                {course.title}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-blue-100">
                {course.description}
              </p>

              <div className="mt-6 flex flex-wrap gap-5 text-sm text-blue-100">
                <span className="inline-flex items-center gap-1.5">
                  <User className="h-4 w-4 text-[#FACC15]" />
                  Instructor: <strong className="text-white">{course.instructor_name || 'SkySoft Faculty'}</strong>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Award className="h-4 w-4 text-[#FACC15]" />
                  Certificate of Competence Included
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-4 w-4 text-[#FACC15]" />
                  Level: <strong className="text-white">{course.level}</strong>
                </span>
              </div>
            </div>

            {/* Enrollment Action Card */}
            <div className="lg:col-span-4">
              <div className="rounded-2xl border border-white/20 bg-white p-6 text-[#0B1F51] shadow-2xl">
                <div className="flex items-baseline justify-between border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                      Total Tuition Fee
                    </div>
                    <div className="font-display text-3xl font-extrabold text-[#0B1F51]">
                      KES {Number(course.fee_kes).toLocaleString()}
                    </div>
                  </div>
                  <span className="rounded-lg bg-[#FEF9C3] px-2.5 py-1 text-xs font-extrabold text-[#0B1F51]">
                    All-Inclusive
                  </span>
                </div>

                {/* Flexible Study Modes */}
                <div className="mt-4">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
                    <Calendar className="h-3.5 w-3.5" />
                    Flexible Study Modes
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(course.study_modes || []).map((mode) => (
                      <span
                        key={mode}
                        className="rounded-lg bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#0B1F51] ring-1 ring-slate-200"
                      >
                        {mode}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Primary Enrollment CTA */}
                <div className="mt-6 space-y-2.5">
                  {isEnrolled || isStaff ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/learn/${course.slug}`)}
                      className="btn-royal w-full py-3.5 text-sm font-extrabold uppercase tracking-wider"
                    >
                      <PlayCircle className="h-5 w-5" />
                      {isEnrolled ? 'Continue to Classroom' : 'Preview Classroom (Staff)'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (!user) {
                          navigate('/login', { state: { from: `/courses/${course.slug}` } });
                          return;
                        }
                        setCheckoutOpen(true);
                      }}
                      className="btn-crimson w-full py-3.5 text-sm font-extrabold uppercase tracking-wider shadow-md"
                    >
                      <Smartphone className="h-5 w-5" />
                      Enroll Now via M-Pesa
                    </button>
                  )}
                  <p className="text-center text-xs text-slate-500">
                    <ShieldCheck className="mr-1 inline h-3.5 w-3.5 text-[#0033CC]" />
                    Instant STK Push &amp; Manual Paybill 522533 supported
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content: Practical Outcomes + Module-by-Module Curriculum */}
      <section className="mx-auto max-w-7xl px-4 pt-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            {/* Practical Hands-On Outcomes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <h2 className="institutional-heading text-xl">
                Practical Hands-On Learning Outcomes
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Competencies you will build, test, and demonstrate before graduation:
              </p>
              <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                {(course.outcomes || []).map((outcome, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-xl bg-[#F8FAFC] p-3.5 ring-1 ring-slate-100"
                  >
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#EAB308]" />
                    <span className="text-sm font-medium leading-snug text-[#0B1F51]">{outcome}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Module-by-Module Curriculum Outline */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="institutional-heading text-xl">
                    Module-by-Module Curriculum Outline
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {course.modules?.length || 0} structured modules with video walkthroughs, technical notes, downloadable labs, and end-of-module quizzes.
                  </p>
                </div>
                <span className="rounded-lg bg-[#EBF0FF] px-3 py-1 text-xs font-extrabold uppercase text-[#0033CC]">
                  Pass Mark: 70%
                </span>
              </div>

              <div className="mt-6 space-y-3">
                {(course.modules || []).map((mod, idx) => {
                  const isOpen = !!openModules[mod.id];
                  return (
                    <div
                      key={mod.id}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                    >
                      <button
                        type="button"
                        onClick={() => toggleModule(mod.id)}
                        className="flex w-full items-center justify-between gap-4 bg-[#F8FAFC] px-5 py-4 text-left transition hover:bg-[#EBF0FF]/60"
                      >
                        <div>
                          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0033CC]">
                            Part 0{idx + 1} &bull; {mod.lessons?.length || 0} Lessons &bull;{' '}
                            {mod.quiz_count || mod.quiz_questions?.length || 0} Quiz Questions
                          </div>
                          <div className="mt-0.5 font-display text-base font-extrabold text-[#0B1F51]">
                            {mod.title}
                          </div>
                        </div>
                        {isOpen ? (
                          <ChevronUp className="h-5 w-5 shrink-0 text-[#0033CC]" />
                        ) : (
                          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="border-t border-slate-200 bg-white px-5 py-4">
                          {mod.description && (
                            <p className="mb-3 text-sm text-slate-600">{mod.description}</p>
                          )}
                          <ul className="divide-y divide-slate-100">
                            {(mod.lessons || []).map((les) => (
                              <li key={les.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                                <div className="flex items-center gap-2.5 text-[#0B1F51]">
                                  {les.content_type === 'video' ? (
                                    <PlayCircle className="h-4 w-4 shrink-0 text-[#0033CC]" />
                                  ) : les.content_type === 'project' ? (
                                    <Wrench className="h-4 w-4 shrink-0 text-[#D32F2F]" />
                                  ) : (
                                    <FileText className="h-4 w-4 shrink-0 text-slate-500" />
                                  )}
                                  <span className="font-medium">{les.title}</span>
                                </div>
                                <span className="shrink-0 text-xs font-semibold text-slate-500">
                                  {les.duration_minutes} min
                                </span>
                              </li>
                            ))}
                            <li className="flex items-center justify-between gap-3 py-2.5 text-sm">
                              <div className="flex items-center gap-2.5 font-semibold text-[#0033CC]">
                                <HelpCircle className="h-4 w-4 shrink-0 text-[#EAB308]" />
                                <span>End-of-Module Competency Quiz</span>
                              </div>
                              <span className="rounded bg-[#FEF9C3] px-2 py-0.5 text-[11px] font-bold text-[#0B1F51]">
                                {mod.pass_score_percent || 70}% to pass
                              </span>
                            </li>
                          </ul>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Sidebar: Credential & Support Box */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0033CC] text-[#FACC15]">
                  <Award className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold uppercase text-[#0B1F51]">
                    Certificate of Competence
                  </h3>
                  <p className="text-xs text-slate-500">Automated upon completion</p>
                </div>
              </div>
              <p className="mt-4 text-sm leading-relaxed text-slate-600">
                Complete all course lessons and pass every module quiz to automatically generate your official SkySoft Academy PDF certificate stamped with a unique SHA-256 verification hash and QR code.
              </p>
              <Link
                to="/verify/SSA-2026-FSWD01"
                className="mt-4 inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0033CC] hover:text-[#D32F2F]"
              >
                <BookOpen className="h-4 w-4" />
                View Sample Verified Credential &rarr;
              </Link>
            </div>
          </aside>
        </div>
      </section>

      <MpesaCheckoutModal
        course={course}
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onEnrolled={() => loadCourse()}
      />
    </div>
  );
}
