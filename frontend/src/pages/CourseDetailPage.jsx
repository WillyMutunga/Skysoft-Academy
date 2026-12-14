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
  Eye,
  FileText,
  HelpCircle,
  PlayCircle,
  ShieldCheck,
  Smartphone,
  Star,
  User,
  Wrench,
  X,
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
  const [reviews, setReviews] = useState([]);
  const [avgRating, setAvgRating] = useState(5.0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openModules, setOpenModules] = useState({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [previewLesson, setPreviewLesson] = useState(null);

  const loadCourse = () => {
    setLoading(true);
    api
      .getCourseBySlug(slug)
      .then((res) => {
        setCourse(res.course);
        setEnrollment(res.enrollment || null);
        setReviews(res.reviews || []);
        setAvgRating(res.average_rating || 5.0);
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
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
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
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#FACC15]">
                  <Star className="h-3.5 w-3.5 fill-[#FACC15]" /> {avgRating} ({reviews.length || 1} reviews)
                </span>
              </div>

              <h1 className="mt-4 font-display text-3xl font-extrabold leading-tight sm:text-4xl">
                {course.title}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-blue-100">{course.description}</p>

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
              <div className="overflow-hidden rounded-2xl border border-white/20 bg-white text-[#0B1F51] shadow-2xl">
                {course.thumbnail_url && (
                  <img
                    src={course.thumbnail_url}
                    alt={course.title}
                    className="h-44 w-full object-cover"
                  />
                )}
                <div className="p-6">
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
        </div>
      </section>

      {/* Main Content: Practical Outcomes + Curriculum + Verified Reviews */}
      <section className="w-full px-4 pt-10 sm:px-6 lg:px-10 xl:px-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-8 lg:col-span-8">
            {/* Practical Hands-On Outcomes */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <h2 className="institutional-heading text-xl">Practical Hands-On Learning Outcomes</h2>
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

            {/* Module-by-Module Curriculum Outline with Clickable Free Previews */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="institutional-heading text-xl">Module-by-Module Curriculum Outline</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Click any <strong className="text-[#0033CC]">Free Preview</strong> lesson to sample the course before enrolling.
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
                    <div key={mod.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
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
                          {mod.description && <p className="mb-3 text-sm text-slate-600">{mod.description}</p>}
                          <ul className="divide-y divide-slate-100">
                            {(mod.lessons || []).map((les) => (
                              <li key={les.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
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
                                <div className="flex items-center gap-2.5">
                                  {les.is_free_preview && (
                                    <button
                                      type="button"
                                      onClick={() => setPreviewLesson(les)}
                                      className="inline-flex items-center gap-1 rounded-full bg-[#EBF0FF] px-3 py-1 text-[11px] font-extrabold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                                    >
                                      <Eye className="h-3 w-3" /> Free Preview
                                    </button>
                                  )}
                                  <span className="shrink-0 text-xs font-semibold text-slate-500">
                                    {les.duration_minutes} min
                                  </span>
                                </div>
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

            {/* Verified Student Reviews */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="institutional-heading text-xl">Verified Learner Reviews</h2>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF9C3] px-3 py-1 text-xs font-extrabold text-[#0B1F51]">
                  <Star className="h-4 w-4 fill-[#EAB308] text-[#EAB308]" />
                  {avgRating} / 5.0 Average
                </div>
              </div>
              {reviews.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  Be among the first enrolled learners to rate this course inside the Course Player!
                </p>
              ) : (
                <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {reviews.map((rev) => (
                    <div key={rev.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                      <div className="flex items-center justify-between">
                        <span className="font-display text-sm font-extrabold text-[#0B1F51]">
                          {rev.student_name}
                        </span>
                        <span className="flex items-center gap-0.5 text-[#EAB308]">
                          {Array.from({ length: Number(rev.rating || 5) }).map((_, i) => (
                            <Star key={i} className="h-3.5 w-3.5 fill-[#EAB308]" />
                          ))}
                        </span>
                      </div>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar */}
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

      {/* FREE LESSON PREVIEW MODAL */}
      {previewLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/70 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                  Free Lesson Preview &bull; {course.title}
                </div>
                <h3 className="font-display text-lg font-extrabold">{previewLesson.title}</h3>
              </div>
              <button type="button" onClick={() => setPreviewLesson(null)} className="rounded-lg p-1 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            {(previewLesson.preview_video_url || previewLesson.video_url) && (
              <div className="aspect-video w-full bg-[#0B1F51]">
                <iframe
                  src={previewLesson.preview_video_url || previewLesson.video_url}
                  title={previewLesson.title}
                  className="h-full w-full"
                  allowFullScreen
                />
              </div>
            )}
            <div className="space-y-4 p-6">
              <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
                {(previewLesson.preview_reading_markdown || previewLesson.reading_markdown || '').replace(/\*\*/g, '')}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <span className="text-xs font-semibold text-slate-500">
                  Ready to unlock all lessons, lab files, quizzes, and your verified certificate?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewLesson(null);
                    if (!user) {
                      navigate('/login', { state: { from: `/courses/${course.slug}` } });
                    } else {
                      setCheckoutOpen(true);
                    }
                  }}
                  className="btn-crimson px-5 py-2 text-xs font-extrabold uppercase"
                >
                  Enroll Now — KES {Number(course.fee_kes).toLocaleString()}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <MpesaCheckoutModal
        course={course}
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        onEnrolled={() => loadCourse()}
      />
    </div>
  );
}
