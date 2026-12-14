import React, { useEffect, useState } from 'react';
import {
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  FilePlus,
  FolderPlus,
  Layers,
  Plus,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';
import { useAuth } from '../context/AuthContext';

export default function AdminPortalPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('curriculum'); // 'curriculum' | 'ledger' | 'learners'
  const [metrics, setMetrics] = useState(null);
  const [courses, setCourses] = useState([]);
  const [ledger, setLedger] = useState({ totals: {}, transactions: [] });
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [enrollments, setEnrollments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Course creation state
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [newCourse, setNewCourse] = useState({
    title: '',
    track: TRACKS[0],
    duration_weeks: 6,
    fee_kes: 15000,
    short_description: '',
    is_published: true,
  });

  // Curriculum builder active course
  const [selectedCourseId, setSelectedCourseId] = useState(null);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [lessonDraft, setLessonDraft] = useState({
    moduleId: '',
    title: '',
    content_type: 'video',
    video_url: '',
    duration_minutes: 25,
    reading_markdown: '',
  });
  const [resourceDraft, setResourceDraft] = useState({
    lessonId: '',
    title: '',
    file_url: '',
    file_type: 'PDF',
    file_size_label: '1.2 MB',
  });

  // Manual Access Grant form
  const [grantForm, setGrantForm] = useState({
    user_id: '',
    course_id: '',
    study_mode: 'Evening (Online)',
  });

  const notify = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, cr, enr] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminCourses(),
        api.getAdminEnrollments(),
      ]);
      setMetrics(ov.metrics || {});
      setCourses(cr.courses || []);
      setEnrollments(enr.enrollments || []);
      setUsers(enr.users || []);
      if (cr.courses?.length && !selectedCourseId) {
        setSelectedCourseId(cr.courses[0].id);
      }
      if (isAdmin) {
        const pay = await api.getAdminPayments(ledgerFilter);
        setLedger({ totals: pay.totals || {}, transactions: pay.transactions || [] });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  useEffect(() => {
    if (!isAdmin) return;
    api.getAdminPayments(ledgerFilter).then((pay) => {
      setLedger({ totals: pay.totals || {}, transactions: pay.transactions || [] });
    });
  }, [ledgerFilter, isAdmin]);

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    await api.createCourse(newCourse);
    setShowNewCourse(false);
    setNewCourse({
      title: '',
      track: TRACKS[0],
      duration_weeks: 6,
      fee_kes: 15000,
      short_description: '',
      is_published: true,
    });
    notify('Course created successfully!');
    loadAll();
  };

  const handleTogglePublish = async (courseId) => {
    await api.toggleCoursePublish(courseId);
    notify('Course publish status updated.');
    loadAll();
  };

  const handleAddModule = async (e) => {
    e.preventDefault();
    if (!selectedCourseId || !newModuleTitle.trim()) return;
    await api.createModule(selectedCourseId, { title: newModuleTitle.trim(), pass_score_percent: 70 });
    setNewModuleTitle('');
    notify('Module added to curriculum.');
    loadAll();
  };

  const handleAddLesson = async (e) => {
    e.preventDefault();
    if (!lessonDraft.moduleId || !lessonDraft.title.trim()) return;
    await api.createLesson(lessonDraft.moduleId, lessonDraft);
    setLessonDraft({
      moduleId: lessonDraft.moduleId,
      title: '',
      content_type: 'video',
      video_url: '',
      duration_minutes: 25,
      reading_markdown: '',
    });
    notify('Lesson added to module.');
    loadAll();
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!resourceDraft.lessonId || !resourceDraft.title.trim() || !resourceDraft.file_url.trim()) return;
    await api.createResource(resourceDraft.lessonId, resourceDraft);
    setResourceDraft({
      lessonId: resourceDraft.lessonId,
      title: '',
      file_url: '',
      file_type: 'PDF',
      file_size_label: '1.2 MB',
    });
    notify('Downloadable resource attached to lesson.');
    loadAll();
  };

  const handleConfirmManualPayment = async (txId) => {
    await api.confirmManualPayment(txId);
    notify('M-Pesa payment confirmed and student enrollment activated.');
    loadAll();
  };

  const handleGrantAccess = async (e) => {
    e.preventDefault();
    if (!grantForm.user_id || !grantForm.course_id) return;
    await api.grantEnrollment(grantForm);
    setGrantForm({ user_id: '', course_id: '', study_mode: 'Evening (Online)' });
    notify('Course access manually granted to learner.');
    loadAll();
  };

  const handleEnrollmentStatus = async (enrollmentId, status) => {
    await api.updateEnrollmentStatus(enrollmentId, status);
    notify(`Enrollment status changed to ${status.toUpperCase()}.`);
    loadAll();
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId);
  const allLessonsForSelected = (selectedCourse?.modules || []).flatMap((m) =>
    (m.lessons || []).map((l) => ({ ...l, moduleTitle: m.title }))
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Royal Blue Admin Banner */}
      <section className="bg-[#0B1F51] py-10 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {isAdmin ? 'Registrar & Admin Management Portal' : 'Instructor Curriculum Portal'}
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight sm:text-3xl">
                SkySoft Academy Control Center
              </h1>
            </div>
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-white hover:bg-white/20"
            >
              <RefreshCw className="h-4 w-4 text-[#FACC15]" />
              Refresh Live Metrics
            </button>
          </div>

          {/* KPI Cards */}
          <div className="mt-7 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="rounded-2xl bg-[#0033CC] p-5 shadow-sm ring-1 ring-white/15">
              <div className="flex items-center justify-between text-xs font-bold text-blue-100">
                <span>Confirmed Revenue</span>
                <TrendingUp className="h-4 w-4 text-[#FACC15]" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                KES {Number(metrics?.total_revenue_kes || 0).toLocaleString()}
              </div>
              <div className="mt-1 text-[11px] text-[#FACC15]">
                {metrics?.completed_payments || 0} settled M-Pesa txns
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
              <div className="flex items-center justify-between text-xs font-bold text-blue-100">
                <span>Active Enrollments</span>
                <Users className="h-4 w-4 text-[#FACC15]" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                {metrics?.active_enrollments || 0}
              </div>
              <div className="mt-1 text-[11px] text-blue-200">
                {metrics?.total_students || 0} registered students
              </div>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
              <div className="flex items-center justify-between text-xs font-bold text-blue-100">
                <span>Published Courses</span>
                <BookOpen className="h-4 w-4 text-[#FACC15]" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-white">
                {metrics?.published_courses || 0} / {metrics?.total_courses || 0}
              </div>
              <div className="mt-1 text-[11px] text-blue-200">Across 6 tech tracks</div>
            </div>

            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15">
              <div className="flex items-center justify-between text-xs font-bold text-blue-100">
                <span>Certificates Issued</span>
                <Award className="h-4 w-4 text-[#FACC15]" />
              </div>
              <div className="mt-2 font-display text-2xl font-extrabold text-[#FACC15]">
                {metrics?.certificates_issued || 0}
              </div>
              <div className="mt-1 text-[11px] text-blue-200">SHA-256 Registry verified</div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        {toast && (
          <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm">
            <CheckCircle2 className="h-4 w-4" />
            {toast}
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setTab('curriculum')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === 'curriculum'
                ? 'bg-[#0033CC] text-white'
                : 'bg-white text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
            }`}
          >
            <Layers className="h-4 w-4" />
            Course &amp; Curriculum Builder
          </button>

          {isAdmin && (
            <button
              type="button"
              onClick={() => setTab('ledger')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                tab === 'ledger'
                  ? 'bg-[#0033CC] text-white'
                  : 'bg-white text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              M-Pesa Revenue &amp; Payment Ledger
            </button>
          )}

          <button
            type="button"
            onClick={() => setTab('learners')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
              tab === 'learners'
                ? 'bg-[#0033CC] text-white'
                : 'bg-white text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
            }`}
          >
            <Users className="h-4 w-4" />
            Learner &amp; Access Control
          </button>
        </div>

        {loading ? (
          <div className="mt-8 h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        ) : (
          <>
            {/* ================================================================= */}
            {/* TAB 1: COURSE & CURRICULUM BUILDER                                */}
            {/* ================================================================= */}
            {tab === 'curriculum' && (
              <div className="mt-6 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="institutional-heading text-xl">
                    Courses, Modules, Lessons &amp; Pricing (KES)
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowNewCourse((v) => !v)}
                    className="btn-crimson px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
                  >
                    <Plus className="h-4 w-4" />
                    {showNewCourse ? 'Close Form' : 'Create New Short Course'}
                  </button>
                </div>

                {/* New Course Form */}
                {showNewCourse && (
                  <form
                    onSubmit={handleCreateCourse}
                    className="grid grid-cols-1 gap-4 rounded-2xl border-2 border-[#0033CC] bg-white p-6 shadow-card md:grid-cols-2"
                  >
                    <div className="md:col-span-2">
                      <h3 className="font-display text-base font-extrabold uppercase text-[#0033CC]">
                        Create New SkySoft Academy Short Course
                      </h3>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">Course Title</label>
                      <input
                        type="text"
                        required
                        value={newCourse.title}
                        onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                        placeholder="e.g. Mobile App Engineering with Flutter"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">Track</label>
                      <select
                        value={newCourse.track}
                        onChange={(e) => setNewCourse({ ...newCourse, track: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      >
                        {TRACKS.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        Duration (Weeks)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        required
                        value={newCourse.duration_weeks}
                        onChange={(e) =>
                          setNewCourse({ ...newCourse, duration_weeks: Number(e.target.value) })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        Tuition Fee (KES)
                      </label>
                      <input
                        type="number"
                        min={0}
                        step={500}
                        required
                        value={newCourse.fee_kes}
                        onChange={(e) => setNewCourse({ ...newCourse, fee_kes: Number(e.target.value) })}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="md:col-span-2">
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        Short Description
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={newCourse.short_description}
                        onChange={(e) =>
                          setNewCourse({ ...newCourse, short_description: e.target.value })
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex items-center justify-between md:col-span-2">
                      <label className="inline-flex items-center gap-2 text-sm font-semibold text-[#0B1F51]">
                        <input
                          type="checkbox"
                          checked={newCourse.is_published}
                          onChange={(e) =>
                            setNewCourse({ ...newCourse, is_published: e.target.checked })
                          }
                          className="h-4 w-4 accent-[#0033CC]"
                        />
                        Publish immediately to storefront catalog
                      </label>
                      <button type="submit" className="btn-royal text-xs font-extrabold uppercase">
                        Save Short Course
                      </button>
                    </div>
                  </form>
                )}

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  {/* Course Selector List */}
                  <div className="space-y-3 lg:col-span-5">
                    {courses.map((c) => {
                      const active = c.id === selectedCourseId;
                      return (
                        <div
                          key={c.id}
                          onClick={() => setSelectedCourseId(c.id)}
                          className={`cursor-pointer rounded-2xl border p-4 transition ${
                            active
                              ? 'border-[#0033CC] bg-[#EBF0FF]/60 shadow-sm'
                              : 'border-slate-200 bg-white hover:border-[#0033CC]/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#0033CC]">{c.code}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTogglePublish(c.id);
                              }}
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                c.is_published
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : 'bg-slate-200 text-slate-600'
                              }`}
                            >
                              {c.is_published ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                              {c.is_published ? 'Published' : 'Draft'}
                            </button>
                          </div>
                          <div className="mt-1.5 font-display text-sm font-extrabold text-[#0B1F51]">
                            {c.title}
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                            <span>
                              {c.modules?.length || c.module_count || 0} Modules &bull; {c.duration_label}
                            </span>
                            <span className="font-bold text-[#D32F2F]">
                              KES {Number(c.fee_kes).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Curriculum Editor for Selected Course */}
                  <div className="space-y-5 lg:col-span-7">
                    {selectedCourse ? (
                      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                        <div className="border-b border-slate-100 pb-4">
                          <div className="text-xs font-extrabold uppercase text-[#0033CC]">
                            Curriculum Builder &bull; {selectedCourse.code}
                          </div>
                          <h3 className="font-display text-xl font-extrabold text-[#0B1F51]">
                            {selectedCourse.title}
                          </h3>
                        </div>

                        {/* Existing Modules & Lessons */}
                        <div className="mt-4 space-y-3">
                          {(selectedCourse.modules || []).map((m, idx) => (
                            <div key={m.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                              <div className="font-display text-sm font-extrabold text-[#0B1F51]">
                                {idx + 1}. {m.title}
                              </div>
                              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                                {(m.lessons || []).map((l) => (
                                  <li key={l.id} className="flex items-center justify-between">
                                    <span>
                                      &bull; [{l.content_type.toUpperCase()}] {l.title}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {l.resources?.length || 0} files
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>

                        {/* Add Module Form */}
                        <form onSubmit={handleAddModule} className="mt-5 flex gap-2 border-t border-slate-100 pt-5">
                          <input
                            type="text"
                            required
                            value={newModuleTitle}
                            onChange={(e) => setNewModuleTitle(e.target.value)}
                            placeholder="New module title (e.g. Module 4: Production Scaling)"
                            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                          />
                          <button type="submit" className="btn-royal px-4 py-2 text-xs font-bold">
                            <FolderPlus className="h-4 w-4" /> Add Module
                          </button>
                        </form>

                        {/* Add Lesson Form */}
                        {(selectedCourse.modules || []).length > 0 && (
                          <form onSubmit={handleAddLesson} className="mt-5 space-y-3 rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200">
                            <div className="text-xs font-extrabold uppercase text-[#0033CC]">
                              Add Lesson to Module
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <select
                                required
                                value={lessonDraft.moduleId}
                                onChange={(e) =>
                                  setLessonDraft({ ...lessonDraft, moduleId: e.target.value })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                              >
                                <option value="">Select Module...</option>
                                {selectedCourse.modules.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.title}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={lessonDraft.content_type}
                                onChange={(e) =>
                                  setLessonDraft({ ...lessonDraft, content_type: e.target.value })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold"
                              >
                                <option value="video">Video Lesson</option>
                                <option value="reading">Technical Reading</option>
                                <option value="project">Hands-On Project</option>
                              </select>
                            </div>
                            <input
                              type="text"
                              required
                              value={lessonDraft.title}
                              onChange={(e) => setLessonDraft({ ...lessonDraft, title: e.target.value })}
                              placeholder="Lesson title"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <input
                              type="url"
                              value={lessonDraft.video_url}
                              onChange={(e) => setLessonDraft({ ...lessonDraft, video_url: e.target.value })}
                              placeholder="Optional Video Embed URL (https://www.youtube.com/embed/...)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={lessonDraft.reading_markdown}
                              onChange={(e) =>
                                setLessonDraft({ ...lessonDraft, reading_markdown: e.target.value })
                              }
                              placeholder="Structured reading notes (Markdown supported)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <button type="submit" className="btn-crimson px-4 py-2 text-xs font-bold">
                              <FilePlus className="h-4 w-4" /> Add Lesson
                            </button>
                          </form>
                        )}

                        {/* Attach Downloadable Resource */}
                        {allLessonsForSelected.length > 0 && (
                          <form onSubmit={handleAddResource} className="mt-4 space-y-3 rounded-xl bg-[#F8FAFC] p-4 ring-1 ring-slate-200">
                            <div className="text-xs font-extrabold uppercase text-[#0B1F51]">
                              Attach Downloadable Project File / Resource
                            </div>
                            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                              <select
                                required
                                value={resourceDraft.lessonId}
                                onChange={(e) =>
                                  setResourceDraft({ ...resourceDraft, lessonId: e.target.value })
                                }
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                              >
                                <option value="">Select Lesson...</option>
                                {allLessonsForSelected.map((l) => (
                                  <option key={l.id} value={l.id}>
                                    {l.title}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="text"
                                required
                                value={resourceDraft.title}
                                onChange={(e) =>
                                  setResourceDraft({ ...resourceDraft, title: e.target.value })
                                }
                                placeholder="Resource file title (e.g. Lab Starter.zip)"
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                required
                                value={resourceDraft.file_url}
                                onChange={(e) =>
                                  setResourceDraft({ ...resourceDraft, file_url: e.target.value })
                                }
                                placeholder="/downloads/starter-kit.zip"
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                              <button type="submit" className="btn-outline-royal py-2 text-xs">
                                Attach Resource
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 2: M-PESA REVENUE & PAYMENT LEDGER                            */}
            {/* ================================================================= */}
            {tab === 'ledger' && isAdmin && (
              <div className="mt-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="institutional-heading text-xl">
                      Real-Time M-Pesa Daraja Payment Ledger
                    </h2>
                    <p className="text-xs text-slate-500">
                      Confirmed Revenue:{' '}
                      <strong className="text-[#0033CC]">
                        KES {Number(ledger.totals.confirmed_revenue_kes || 0).toLocaleString()}
                      </strong>{' '}
                      &bull; Pending Verification:{' '}
                      <strong className="text-[#D32F2F]">
                        KES {Number(ledger.totals.pending_revenue_kes || 0).toLocaleString()}
                      </strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {['all', 'completed', 'pending_verification', 'pending', 'cancelled', 'failed'].map(
                      (st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setLedgerFilter(st)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold uppercase ${
                            ledgerFilter === st
                              ? 'bg-[#0033CC] text-white'
                              : 'bg-white text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-[#0B1F51] text-left font-extrabold uppercase tracking-wider text-white">
                        <tr>
                          <th className="px-4 py-3.5">Timestamp</th>
                          <th className="px-4 py-3.5">Student &amp; Course</th>
                          <th className="px-4 py-3.5">CheckoutRequestID</th>
                          <th className="px-4 py-3.5">MpesaReceiptNumber</th>
                          <th className="px-4 py-3.5">Phone</th>
                          <th className="px-4 py-3.5">Amount</th>
                          <th className="px-4 py-3.5">Status</th>
                          <th className="px-4 py-3.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ledger.transactions.map((tx) => (
                          <tr key={tx.id} className="hover:bg-[#F8FAFC]">
                            <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                              {new Date(tx.created_at).toLocaleString('en-KE')}
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#0B1F51]">{tx.student_name}</div>
                              <div className="text-slate-500">{tx.course_title}</div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-slate-600">
                              {tx.checkout_request_id}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono font-bold text-[#0033CC]">
                              {tx.mpesa_receipt_number || '—'}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-600">
                              {tx.phone_number}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-extrabold text-[#0B1F51]">
                              KES {Number(tx.amount_kes).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                  tx.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : tx.status === 'pending_verification' || tx.status === 'pending'
                                    ? 'bg-[#FEF9C3] text-[#0B1F51]'
                                    : 'bg-red-100 text-[#D32F2F]'
                                }`}
                              >
                                {tx.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 text-right">
                              {tx.status === 'pending_verification' ? (
                                <button
                                  type="button"
                                  onClick={() => handleConfirmManualPayment(tx.id)}
                                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-700"
                                >
                                  Confirm &amp; Enroll
                                </button>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* TAB 3: LEARNER & ACCESS CONTROL                                   */}
            {/* ================================================================= */}
            {tab === 'learners' && (
              <div className="mt-6 space-y-6">
                {/* Manual Course Access Grant Form (Admin only) */}
                {isAdmin && (
                  <form
                    onSubmit={handleGrantAccess}
                    className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card md:grid-cols-12"
                  >
                    <div className="md:col-span-12">
                      <h3 className="font-display text-sm font-extrabold uppercase text-[#0033CC]">
                        Manually Grant Course Access (Scholarship / Corporate Sponsorship / Direct Transfer)
                      </h3>
                    </div>
                    <select
                      required
                      value={grantForm.user_id}
                      onChange={(e) => setGrantForm({ ...grantForm, user_id: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-4"
                    >
                      <option value="">Select Learner...</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.email})
                        </option>
                      ))}
                    </select>
                    <select
                      required
                      value={grantForm.course_id}
                      onChange={(e) => setGrantForm({ ...grantForm, course_id: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-4"
                    >
                      <option value="">Select Short Course...</option>
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.code} — {c.title}
                        </option>
                      ))}
                    </select>
                    <select
                      value={grantForm.study_mode}
                      onChange={(e) => setGrantForm({ ...grantForm, study_mode: e.target.value })}
                      className="rounded-xl border border-slate-300 px-3 py-2 text-sm md:col-span-2"
                    >
                      <option>Evening (Online)</option>
                      <option>Day (Physical)</option>
                      <option>Weekend (Hybrid)</option>
                    </select>
                    <button type="submit" className="btn-royal py-2 text-xs font-extrabold uppercase md:col-span-2">
                      <UserCheck className="h-4 w-4" /> Grant Access
                    </button>
                  </form>
                )}

                {/* Learner Enrollments Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-[#0B1F51] text-left font-extrabold uppercase tracking-wider text-white">
                        <tr>
                          <th className="px-4 py-3.5">Student</th>
                          <th className="px-4 py-3.5">Course &amp; Study Mode</th>
                          <th className="px-4 py-3.5">Access Source</th>
                          <th className="px-4 py-3.5">Progress</th>
                          <th className="px-4 py-3.5">Avg Quiz</th>
                          <th className="px-4 py-3.5">Status</th>
                          {isAdmin && <th className="px-4 py-3.5 text-right">Access Control</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {enrollments.map((enr) => (
                          <tr key={enr.id || enr.enrollment_id} className="hover:bg-[#F8FAFC]">
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#0B1F51]">{enr.student_name}</div>
                              <div className="text-slate-500">{enr.student_email}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-bold text-[#0B1F51]">{enr.course_title || enr.title}</div>
                              <div className="text-slate-500">{enr.study_mode}</div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-mono uppercase text-slate-600">
                              {String(enr.access_source || 'mpesa').replace('_', ' ')}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                <div className="h-2 w-20 overflow-hidden rounded-full bg-slate-200">
                                  <div
                                    className="h-full bg-[#0033CC]"
                                    style={{ width: `${enr.progress_percent || 0}%` }}
                                  />
                                </div>
                                <span className="font-bold text-[#0033CC]">
                                  {enr.progress_percent || 0}%
                                </span>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3 font-bold text-[#0B1F51]">
                              {enr.avg_quiz_score || 0}%
                            </td>
                            <td className="whitespace-nowrap px-4 py-3">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                  enr.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : enr.status === 'active'
                                    ? 'bg-[#EBF0FF] text-[#0033CC]'
                                    : 'bg-red-100 text-[#D32F2F]'
                                }`}
                              >
                                {enr.status}
                              </span>
                            </td>
                            {isAdmin && (
                              <td className="whitespace-nowrap px-4 py-3 text-right">
                                {enr.status === 'revoked' ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEnrollmentStatus(enr.id || enr.enrollment_id, 'active')
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#0033CC] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0A369D]"
                                  >
                                    <UserCheck className="h-3.5 w-3.5" /> Restore
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleEnrollmentStatus(enr.id || enr.enrollment_id, 'revoked')
                                    }
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#D32F2F] px-3 py-1.5 text-[11px] font-bold text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                  >
                                    <Ban className="h-3.5 w-3.5" /> Revoke
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
