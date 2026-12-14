import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Circle,
  Download,
  ExternalLink,
  FileDown,
  FileText,
  HelpCircle,
  PlayCircle,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { downloadCertificatePdf } from '../services/pdfGenerator';

/**
 * Clean lightweight markdown renderer for technical reading notes.
 */
function TechnicalNotes({ markdown }) {
  if (!markdown) return null;
  const blocks = markdown.split(/\n\n+/);

  return (
    <div className="space-y-4 text-sm leading-relaxed text-slate-700">
      {blocks.map((block, idx) => {
        if (block.startsWith('```')) {
          const code = block.replace(/^```[a-zA-Z]*\n?/, '').replace(/```$/, '');
          return (
            <pre
              key={idx}
              className="overflow-x-auto rounded-xl border border-slate-200 bg-[#0B1F51] p-4 font-mono text-xs leading-relaxed text-blue-50"
            >
              <code>{code}</code>
            </pre>
          );
        }
        if (block.startsWith('## ')) {
          return (
            <h3 key={idx} className="font-display text-lg font-extrabold text-[#0B1F51]">
              {block.replace(/^##\s+/, '')}
            </h3>
          );
        }
        if (block.startsWith('### ')) {
          return (
            <h4 key={idx} className="font-display text-base font-extrabold text-[#0033CC]">
              {block.replace(/^###\s+/, '')}
            </h4>
          );
        }
        if (block.startsWith('- ') || block.startsWith('1. ')) {
          const lines = block.split('\n');
          return (
            <ul key={idx} className="space-y-1.5 pl-4">
              {lines.map((line, li) => (
                <li key={li} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0033CC]" />
                  <span>{line.replace(/^(-|\d+\.)\s+/, '').replace(/\*\*/g, '')}</span>
                </li>
              ))}
            </ul>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-line">
            {block.replace(/\*\*/g, '')}
          </p>
        );
      })}
    </div>
  );
}

export default function CoursePlayerPage() {
  const { courseSlug } = useParams();
  const { user } = useAuth();

  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Active selection: { type: 'lesson', moduleId, lesson } | { type: 'quiz', module }
  const [activeItem, setActiveItem] = useState(null);
  const [quizAnswers, setQuizAnswers] = useState({});
  const [quizResult, setQuizResult] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadClassroom = (preserveSelection = false) => {
    api
      .getLearnCourse(courseSlug)
      .then((res) => {
        setPayload(res);
        if (!preserveSelection && res.modules?.length) {
          const firstLesson = res.modules[0].lessons?.[0];
          if (firstLesson) {
            setActiveItem({ type: 'lesson', moduleId: res.modules[0].id, lesson: firstLesson });
          } else {
            setActiveItem({ type: 'quiz', module: res.modules[0] });
          }
        } else if (preserveSelection && activeItem?.type === 'lesson') {
          for (const m of res.modules || []) {
            const updatedLesson = m.lessons?.find((l) => l.id === activeItem.lesson.id);
            if (updatedLesson) {
              setActiveItem({ type: 'lesson', moduleId: m.id, lesson: updatedLesson });
              break;
            }
          }
        }
      })
      .catch((err) => setError(err.message || 'Unable to load classroom.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    loadClassroom(false);
  }, [courseSlug]);

  const handleToggleComplete = async (lesson) => {
    setSaving(true);
    try {
      const res = await api.completeLesson(lesson.id, !lesson.is_completed);
      setPayload((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          certificate_eligibility: res.certificate_eligibility || prev.certificate_eligibility,
          certificate: res.certificate || prev.certificate,
          modules: prev.modules.map((m) => ({
            ...m,
            lessons: m.lessons.map((l) =>
              l.id === lesson.id ? { ...l, is_completed: !lesson.is_completed } : l
            ),
          })),
        };
      });
      setActiveItem((prev) =>
        prev?.type === 'lesson' && prev.lesson.id === lesson.id
          ? { ...prev, lesson: { ...prev.lesson, is_completed: !lesson.is_completed } }
          : prev
      );
    } finally {
      setSaving(false);
    }
  };

  const handleQuizSubmit = async (e, mod) => {
    e.preventDefault();
    setSaving(true);
    setQuizResult(null);
    try {
      const res = await api.submitQuiz(mod.id, quizAnswers);
      setQuizResult(res);
      setPayload((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          certificate_eligibility: res.certificate_eligibility || prev.certificate_eligibility,
          certificate: res.certificate || prev.certificate,
          modules: prev.modules.map((m) =>
            m.id === mod.id
              ? {
                  ...m,
                  quiz_summary: {
                    best_score: Math.max(m.quiz_summary?.best_score || 0, res.score_percent),
                    passed: Boolean(m.quiz_summary?.passed || res.passed),
                    attempts_count: (m.quiz_summary?.attempts_count || 0) + 1,
                  },
                }
              : m
          ),
        };
      });
    } catch (err) {
      setError(err.message || 'Could not submit quiz.');
    } finally {
      setSaving(false);
    }
  };

  const handleClaimCertificate = async () => {
    if (!payload?.course) return;
    setSaving(true);
    try {
      const res = await api.claimCertificate(payload.course.id);
      if (res.certificate) {
        setPayload((prev) => ({ ...prev, certificate: res.certificate }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center bg-[#F8FAFC]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#0033CC] border-t-[#FACC15]" />
      </div>
    );
  }

  if (error || !payload) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h2 className="font-display text-2xl font-extrabold text-[#0B1F51]">Classroom Access Restricted</h2>
        <p className="mt-2 text-sm text-slate-600">{error}</p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to={`/courses/${courseSlug}`} className="btn-crimson">
            Enroll in This Course
          </Link>
          <Link to="/dashboard" className="btn-outline-royal">
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { course, modules, certificate_eligibility: elig, certificate } = payload;
  const pct =
    elig?.total_lessons > 0 ? Math.round((elig.completed_lessons / elig.total_lessons) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC]">
      {/* Distraction-Free Royal Blue Classroom Top Bar */}
      <div className="border-b border-blue-800 bg-[#0033CC] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
            >
              <ArrowLeft className="h-4 w-4" /> Dashboard
            </Link>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                {course.code} &bull; Distraction-Free Course Player
              </div>
              <h1 className="font-display text-base font-extrabold sm:text-lg">{course.title}</h1>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="w-44">
              <div className="flex justify-between text-[11px] font-bold">
                <span className="text-blue-100">
                  {elig?.completed_lessons || 0}/{elig?.total_lessons || 0} Lessons
                </span>
                <span className="text-[#FACC15]">{pct}%</span>
              </div>
              <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div className="h-full rounded-full bg-[#FACC15] transition-all" style={{ width: `${pct}%` }} />
              </div>
            </div>

            {certificate ? (
              <button
                type="button"
                onClick={() =>
                  downloadCertificatePdf({
                    ...certificate,
                    student_name: certificate.student_name || user?.full_name,
                    course_title: certificate.course_title || course.title,
                    course_code: certificate.course_code || course.code,
                    duration_label: certificate.duration_label || course.duration_label,
                  })
                }
                className="btn-crimson px-3.5 py-2 text-xs font-extrabold uppercase"
              >
                <Award className="h-4 w-4 text-[#FACC15]" />
                Certificate PDF
              </button>
            ) : elig?.eligible ? (
              <button
                type="button"
                onClick={handleClaimCertificate}
                disabled={saving}
                className="rounded-lg bg-[#FACC15] px-3.5 py-2 text-xs font-extrabold uppercase text-[#0B1F51] shadow hover:bg-[#EAB308]"
              >
                <Sparkles className="mr-1 inline h-4 w-4" />
                Generate Certificate
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Main Split Classroom Grid */}
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* LEFT SIDEBAR: Course Syllabus & Module Quizzes */}
        <aside className="space-y-4 lg:col-span-4">
          {/* Certificate Eligibility Status Box */}
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
                Graduation Checklist
              </span>
              {certificate ? (
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-emerald-700">
                  Certified
                </span>
              ) : (
                <span className="rounded-full bg-[#FEF9C3] px-2.5 py-0.5 text-[10px] font-extrabold uppercase text-[#0B1F51]">
                  In Progress
                </span>
              )}
            </div>
            <div className="mt-3 space-y-1.5 text-xs font-semibold text-[#0B1F51]">
              <div className="flex items-center justify-between">
                <span>All Lessons Completed</span>
                <span className="font-mono text-[#0033CC]">
                  {elig?.completed_lessons || 0}/{elig?.total_lessons || 0}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Module Quizzes Passed</span>
                <span className="font-mono text-[#0033CC]">
                  {elig?.quizzes_passed || 0}/{elig?.quizzes_required || 0}
                </span>
              </div>
            </div>
            {certificate && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <Link
                  to={`/verify/${certificate.certificate_code}`}
                  className="inline-flex items-center gap-1 text-xs font-extrabold text-[#0033CC] hover:text-[#D32F2F]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Verify {certificate.certificate_code}
                </Link>
              </div>
            )}
          </div>

          {/* Modules List */}
          <div className="space-y-3">
            {modules.map((mod, idx) => (
              <div
                key={mod.id}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
              >
                <div className="border-b border-slate-100 bg-[#F8FAFC] px-4 py-3">
                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#0033CC]">
                    Module 0{idx + 1}
                  </div>
                  <div className="font-display text-sm font-extrabold text-[#0B1F51]">
                    {mod.title}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {mod.lessons.map((les) => {
                    const isSelected =
                      activeItem?.type === 'lesson' && activeItem.lesson.id === les.id;
                    return (
                      <button
                        key={les.id}
                        type="button"
                        onClick={() => {
                          setActiveItem({ type: 'lesson', moduleId: mod.id, lesson: les });
                          setQuizResult(null);
                        }}
                        className={`flex w-full items-start gap-2.5 px-4 py-3 text-left text-xs transition ${
                          isSelected
                            ? 'border-l-4 border-[#0033CC] bg-[#EBF0FF] font-bold text-[#0033CC]'
                            : 'text-[#0B1F51] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {les.is_completed ? (
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        ) : (
                          <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                        )}
                        <div className="flex-1">
                          <div className="leading-snug">{les.title}</div>
                          <div className="mt-0.5 flex items-center gap-2 text-[10px] font-semibold text-slate-500">
                            <span className="uppercase">{les.content_type}</span>
                            <span>&bull;</span>
                            <span>{les.duration_minutes} min</span>
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {/* End-of-Module Quiz Button */}
                  {mod.quiz_questions?.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveItem({ type: 'quiz', module: mod });
                        setQuizAnswers({});
                        setQuizResult(null);
                      }}
                      className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-bold transition ${
                        activeItem?.type === 'quiz' && activeItem.module.id === mod.id
                          ? 'border-l-4 border-[#D32F2F] bg-red-50 text-[#D32F2F]'
                          : 'bg-[#FEF9C3]/40 text-[#0B1F51] hover:bg-[#FEF9C3]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <HelpCircle className="h-4 w-4 text-[#EAB308]" />
                        Module {idx + 1} Quiz ({mod.quiz_questions.length} Qs)
                      </span>
                      {mod.quiz_summary?.passed ? (
                        <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                          PASSED ({mod.quiz_summary.best_score}%)
                        </span>
                      ) : (
                        <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                          Take Quiz
                        </span>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* RIGHT MAIN VIEWPORT: Video, Structured Reading Notes, Resources, OR Quiz */}
        <main className="lg:col-span-8">
          {activeItem?.type === 'lesson' && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              {/* Video Embed if video_url present */}
              {activeItem.lesson.video_url && (
                <div className="aspect-video w-full bg-[#0B1F51]">
                  <iframe
                    src={activeItem.lesson.video_url}
                    title={activeItem.lesson.title}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              )}

              <div className="p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
                      {activeItem.lesson.content_type === 'video' ? (
                        <PlayCircle className="h-4 w-4" />
                      ) : activeItem.lesson.content_type === 'project' ? (
                        <Wrench className="h-4 w-4 text-[#D32F2F]" />
                      ) : (
                        <FileText className="h-4 w-4" />
                      )}
                      {activeItem.lesson.content_type} Lesson &bull; {activeItem.lesson.duration_minutes} min
                    </div>
                    <h2 className="mt-1 font-display text-2xl font-extrabold text-[#0B1F51]">
                      {activeItem.lesson.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleComplete(activeItem.lesson)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider transition ${
                      activeItem.lesson.is_completed
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-[#0033CC] text-white hover:bg-[#0A369D]'
                    }`}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {activeItem.lesson.is_completed ? 'Completed' : 'Mark Complete'}
                  </button>
                </div>

                {/* Structured Technical Reading Notes */}
                <div className="mt-6">
                  <TechnicalNotes markdown={activeItem.lesson.reading_markdown} />
                </div>

                {/* Downloadable Project Files & Resources */}
                {activeItem.lesson.resources?.length > 0 && (
                  <div className="mt-8 rounded-2xl border border-blue-100 bg-[#F8FAFC] p-5">
                    <h3 className="flex items-center gap-2 font-display text-sm font-extrabold uppercase tracking-wider text-[#0033CC]">
                      <FileDown className="h-4 w-4" />
                      Downloadable Project Files &amp; Lab Resources
                    </h3>
                    <div className="mt-3 space-y-2.5">
                      {activeItem.lesson.resources.map((res) => (
                        <div
                          key={res.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3"
                        >
                          <div className="flex items-center gap-3">
                            <span className="rounded-lg bg-[#D32F2F] px-2.5 py-1 font-mono text-[10px] font-extrabold text-white">
                              {res.file_type}
                            </span>
                            <div>
                              <div className="text-sm font-bold text-[#0B1F51]">{res.title}</div>
                              <div className="text-xs text-slate-500">{res.file_size_label}</div>
                            </div>
                          </div>
                          <a
                            href={res.file_url}
                            download
                            onClick={(e) => {
                              // Create clean downloadable spec sheet if static file isn't hosted in demo
                              e.preventDefault();
                              const blob = new Blob(
                                [
                                  `SkySoft Academy — Lab Resource\nCourse: ${course.title}\nLesson: ${activeItem.lesson.title}\nFile: ${res.title}\nPowered by SkySoft Systems\n`,
                                ],
                                { type: 'text/plain;charset=utf-8' }
                              );
                              const url = URL.createObjectURL(blob);
                              const a = document.createElement('a');
                              a.href = url;
                              a.download = res.title;
                              a.click();
                              URL.revokeObjectURL(url);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0033CC] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0A369D]"
                          >
                            <Download className="h-3.5 w-3.5" />
                            Download
                          </a>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* END-OF-MODULE MULTIPLE CHOICE QUIZ */}
          {activeItem?.type === 'quiz' && (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
              <div className="bg-[#0033CC] px-6 py-5 text-white">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-0.5 text-[11px] font-extrabold uppercase text-[#0B1F51]">
                  End-of-Module Competency Quiz
                </div>
                <h2 className="mt-2 font-display text-xl font-extrabold">{activeItem.module.title}</h2>
                <p className="mt-1 text-xs text-blue-100">
                  Pass score required: <strong>{activeItem.module.pass_score_percent || 70}%</strong> &bull; Unlimited attempts supported.
                </p>
              </div>

              <div className="p-6 sm:p-8">
                {quizResult && (
                  <div
                    className={`mb-6 rounded-2xl border-2 p-5 ${
                      quizResult.passed
                        ? 'border-emerald-500 bg-emerald-50'
                        : 'border-[#D32F2F] bg-red-50'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display text-lg font-extrabold text-[#0B1F51]">
                        {quizResult.passed
                          ? 'Congratulations! Module Quiz Passed'
                          : 'Keep Going — Try Again to Reach Pass Score'}
                      </h3>
                      <span
                        className={`rounded-full px-3 py-1 font-display text-sm font-extrabold text-white ${
                          quizResult.passed ? 'bg-emerald-600' : 'bg-[#D32F2F]'
                        }`}
                      >
                        {quizResult.score_percent}% ({quizResult.correct_count}/{quizResult.total_questions})
                      </span>
                    </div>
                    {quizResult.certificate && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-white p-3.5 ring-1 ring-emerald-200">
                        <div className="text-xs font-bold text-[#0B1F51]">
                          All course requirements met! Your Certificate{' '}
                          <span className="font-mono text-[#0033CC]">
                            {quizResult.certificate.certificate_code}
                          </span>{' '}
                          has been issued.
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            downloadCertificatePdf({
                              ...quizResult.certificate,
                              student_name: quizResult.certificate.student_name || user?.full_name,
                              course_title: course.title,
                              course_code: course.code,
                              duration_label: course.duration_label,
                            })
                          }
                          className="btn-crimson px-3 py-1.5 text-xs font-bold"
                        >
                          <Download className="h-3.5 w-3.5" />
                          Download Certificate PDF
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <form onSubmit={(e) => handleQuizSubmit(e, activeItem.module)} className="space-y-6">
                  {activeItem.module.quiz_questions.map((q, qIdx) => {
                    const fb = quizResult?.feedback?.find((f) => f.question_id === q.id);
                    return (
                      <div
                        key={q.id}
                        className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-5"
                      >
                        <div className="font-display text-sm font-extrabold text-[#0B1F51]">
                          Q{qIdx + 1}. {q.question_text}
                        </div>
                        <div className="mt-3 space-y-2">
                          {(q.options || []).map((opt, optIdx) => {
                            const selected = Number(quizAnswers[String(q.id)]) === optIdx;
                            return (
                              <label
                                key={optIdx}
                                className={`flex cursor-pointer items-center gap-3 rounded-xl border bg-white p-3 text-sm transition ${
                                  selected
                                    ? 'border-[#0033CC] bg-[#EBF0FF]/50 font-semibold text-[#0033CC]'
                                    : 'border-slate-200 text-slate-700 hover:border-[#0033CC]/50'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`q-${q.id}`}
                                  required
                                  checked={selected}
                                  onChange={() =>
                                    setQuizAnswers((prev) => ({
                                      ...prev,
                                      [String(q.id)]: optIdx,
                                    }))
                                  }
                                  className="h-4 w-4 accent-[#0033CC]"
                                />
                                <span>{opt}</span>
                              </label>
                            );
                          })}
                        </div>
                        {fb && (
                          <div
                            className={`mt-3 rounded-lg p-3 text-xs font-medium ${
                              fb.is_correct
                                ? 'bg-emerald-100/70 text-emerald-900'
                                : 'bg-red-100/70 text-[#C62828]'
                            }`}
                          >
                            <strong>{fb.is_correct ? 'Correct:' : 'Review:'}</strong> {fb.explanation}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="submit"
                    disabled={saving}
                    className="btn-crimson px-6 py-3 text-sm font-extrabold uppercase tracking-wider"
                  >
                    {saving ? 'Grading Quiz...' : 'Submit Quiz Answers'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
