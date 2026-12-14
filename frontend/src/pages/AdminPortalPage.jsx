import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus,
  FolderPlus,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';
import { useAuth } from '../context/AuthContext';

export default function AdminPortalPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  // Sidebar navigation state: 'overview' | 'courses' | 'curriculum' | 'ledger' | 'learners'
  const [section, setSection] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [metrics, setMetrics] = useState(null);
  const [courses, setCourses] = useState([]);
  const [ledger, setLedger] = useState({ totals: {}, transactions: [] });
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [ledgerSearch, setLedgerSearch] = useState('');
  const [enrollments, setEnrollments] = useState([]);
  const [learnerSearch, setLearnerSearch] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');

  // Course creation modal state
  const [showNewCourseModal, setShowNewCourseModal] = useState(false);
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

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleCreateCourse = async (e) => {
    e.preventDefault();
    await api.createCourse(newCourse);
    setShowNewCourseModal(false);
    setNewCourse({
      title: '',
      track: TRACKS[0],
      duration_weeks: 6,
      fee_kes: 15000,
      short_description: '',
      is_published: true,
    });
    notify('New short course created and saved.');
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
    notify('Module added to course curriculum.');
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
    notify('Downloadable lab resource attached.');
    loadAll();
  };

  const handleConfirmManualPayment = async (txId) => {
    await api.confirmManualPayment(txId);
    notify('Manual Paybill confirmed and student enrolled.');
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
    notify(`Learner access updated to ${status.toUpperCase()}.`);
    loadAll();
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || courses[0];
  const allLessonsForSelected = (selectedCourse?.modules || []).flatMap((m) =>
    (m.lessons || []).map((l) => ({ ...l, moduleTitle: m.title }))
  );

  const filteredTransactions = useMemo(() => {
    const q = ledgerSearch.trim().toLowerCase();
    if (!q) return ledger.transactions;
    return ledger.transactions.filter(
      (tx) =>
        String(tx.student_name || '').toLowerCase().includes(q) ||
        String(tx.course_title || '').toLowerCase().includes(q) ||
        String(tx.mpesa_receipt_number || '').toLowerCase().includes(q) ||
        String(tx.checkout_request_id || '').toLowerCase().includes(q) ||
        String(tx.phone_number || '').toLowerCase().includes(q)
    );
  }, [ledger.transactions, ledgerSearch]);

  const filteredEnrollments = useMemo(() => {
    const q = learnerSearch.trim().toLowerCase();
    if (!q) return enrollments;
    return enrollments.filter(
      (e) =>
        String(e.student_name || '').toLowerCase().includes(q) ||
        String(e.student_email || '').toLowerCase().includes(q) ||
        String(e.course_title || e.title || '').toLowerCase().includes(q)
    );
  }, [enrollments, learnerSearch]);

  const pendingPaymentsCount = (ledger.transactions || []).filter((t) =>
    ['pending', 'pending_verification'].includes(t.status)
  ).length;

  const navGroups = [
    {
      label: 'Management',
      items: [
        { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
        { id: 'courses', label: 'Course Catalog', icon: BookOpen, badge: courses.length },
        { id: 'curriculum', label: 'Curriculum Builder', icon: Layers },
      ],
    },
    {
      label: 'Operations',
      items: [
        ...(isAdmin
          ? [
              {
                id: 'ledger',
                label: 'M-Pesa Ledger',
                icon: CreditCard,
                badge: pendingPaymentsCount > 0 ? pendingPaymentsCount : null,
                badgeColor: 'bg-[#D32F2F] text-white',
              },
            ]
          : []),
        { id: 'learners', label: 'Students & Access', icon: Users, badge: enrollments.length },
      ],
    },
  ];

  const sectionMeta = {
    overview: { title: 'Executive Overview', subtitle: 'Real-time academic, enrollment, and M-Pesa revenue performance' },
    courses: { title: 'Course Catalog & Pricing', subtitle: 'Create short courses, set KES tuition fees, and manage publish status' },
    curriculum: { title: 'Curriculum Builder', subtitle: 'Structure course modules, video/reading lessons, and lab files' },
    ledger: { title: 'M-Pesa Revenue & Payment Ledger', subtitle: 'Monitor Daraja STK Push attempts, receipts, and verify manual Paybill payments' },
    learners: { title: 'Learner & Access Control', subtitle: 'Track learner progress, quiz averages, and manually grant or revoke course access' },
  }[section];

  return (
    <div className="flex min-h-screen w-full bg-[#F8FAFC] text-[#0B1F51]">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-[#0B1F51]/60 backdrop-blur-sm lg:hidden"
        />
      )}

      {/* ===================================================================== */}
      {/* PERSISTENT INSTITUTIONAL MANAGEMENT SIDEBAR                           */}
      {/* ===================================================================== */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col bg-[#0B1F51] text-white shadow-2xl transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Brand Crest */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow ring-2 ring-[#FACC15]">
              <img
                src="/logo.jpg"
                alt="SkySoft Academy Logo"
                className="h-full w-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <div className="font-display text-sm font-extrabold uppercase tracking-wide text-white">
                SkySoft Academy
              </div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#FACC15]">
                {isAdmin ? 'Admin Console' : 'Faculty Console'}
              </div>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1 text-blue-200 hover:bg-white/10 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Sidebar Navigation Links */}
        <nav className="flex-1 space-y-6 overflow-y-auto px-3.5 py-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-blue-300/70">
                {group.label}
              </div>
              <div className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-semibold transition-all ${
                        active
                          ? 'bg-[#0033CC] text-white shadow-md ring-1 ring-white/15'
                          : 'text-blue-100 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <item.icon
                          className={`h-4 w-4 ${active ? 'text-[#FACC15]' : 'text-blue-300'}`}
                        />
                        <span>{item.label}</span>
                      </span>
                      {item.badge !== undefined && item.badge !== null && (
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                            item.badgeColor ||
                            (active ? 'bg-[#FACC15] text-[#0B1F51]' : 'bg-white/15 text-blue-100')
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Quick External Portal Shortcuts */}
          <div className="border-t border-white/10 pt-5">
            <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-blue-300/70">
              Platform Portals
            </div>
            <div className="mt-2 space-y-1">
              <Link
                to="/"
                className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <ExternalLink className="h-4 w-4 text-blue-300" />
                  Public Storefront
                </span>
              </Link>
              <Link
                to="/dashboard"
                className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <GraduationCap className="h-4 w-4 text-blue-300" />
                  Student View
                </span>
              </Link>
              <Link
                to="/verify/SSA-2026-FSWD01"
                className="flex items-center justify-between rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <span className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                  Certificate Registry
                </span>
              </Link>
            </div>
          </div>
        </nav>

        {/* Bottom Logged-in User Footer */}
        <div className="border-t border-white/10 bg-[#08173D] p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-bold text-white">{user?.full_name}</div>
              <div className="truncate text-[11px] text-blue-300">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="rounded-lg bg-white/10 p-2 text-blue-100 hover:bg-[#D32F2F] hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 text-[10px] font-bold uppercase tracking-wider text-blue-300">
            <span className="rounded bg-[#0033CC] px-2 py-0.5 text-[#FACC15]">{user?.role}</span>
            <span>Powered by SkySoft Systems</span>
          </div>
        </div>
      </aside>

      {/* ===================================================================== */}
      {/* MAIN MANAGEMENT WORKSPACE                                             */}
      {/* ===================================================================== */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Crisp White Top Header Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 shadow-sm sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg border border-slate-200 p-2 text-[#0B1F51] hover:bg-slate-50 lg:hidden"
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-lg font-extrabold uppercase tracking-tight text-[#0B1F51] sm:text-xl">
                {sectionMeta.title}
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">{sectionMeta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={loadAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewCourseModal(true)}
              className="btn-crimson px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider"
            >
              <Plus className="h-4 w-4" />
              <span>New Course</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          {toast && (
            <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-800 shadow-sm">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4" />
                {toast}
              </span>
              <button type="button" onClick={() => setToast('')} className="text-emerald-700 hover:text-emerald-900">
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-white" />
              ))}
            </div>
          ) : (
            <>
              {/* ============================================================= */}
              {/* SECTION 1: EXECUTIVE OVERVIEW                                 */}
              {/* ============================================================= */}
              {section === 'overview' && (
                <div className="space-y-6">
                  {/* KPI Grid */}
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-2xl border border-blue-200 bg-gradient-to-br from-[#0033CC] to-[#0A369D] p-5 text-white shadow-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-100">
                          Confirmed Revenue
                        </span>
                        <div className="rounded-lg bg-white/15 p-2 text-[#FACC15]">
                          <TrendingUp className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="mt-3 font-display text-2xl font-extrabold">
                        KES {Number(metrics?.total_revenue_kes || 0).toLocaleString()}
                      </div>
                      <div className="mt-1.5 text-xs text-[#FACC15]">
                        {metrics?.completed_payments || 0} confirmed M-Pesa settlements
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Active Enrollments
                        </span>
                        <div className="rounded-lg bg-[#EBF0FF] p-2 text-[#0033CC]">
                          <Users className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="mt-3 font-display text-2xl font-extrabold text-[#0B1F51]">
                        {metrics?.active_enrollments || 0}
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500">
                        {metrics?.total_students || 0} registered learners
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Published Courses
                        </span>
                        <div className="rounded-lg bg-red-50 p-2 text-[#D32F2F]">
                          <BookOpen className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="mt-3 font-display text-2xl font-extrabold text-[#0B1F51]">
                        {metrics?.published_courses || 0}{' '}
                        <span className="text-base font-bold text-slate-400">
                          / {metrics?.total_courses || 0}
                        </span>
                      </div>
                      <div className="mt-1.5 text-xs text-slate-500">Across 6 career tracks</div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Certificates Issued
                        </span>
                        <div className="rounded-lg bg-[#FEF9C3] p-2 text-[#0B1F51]">
                          <Award className="h-4 w-4" />
                        </div>
                      </div>
                      <div className="mt-3 font-display text-2xl font-extrabold text-[#0B1F51]">
                        {metrics?.certificates_issued || 0}
                      </div>
                      <div className="mt-1.5 text-xs font-semibold text-emerald-700">
                        SHA-256 Verified Registry
                      </div>
                    </div>
                  </div>

                  {/* Two-Column Overview Snapshot */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    {/* Recent M-Pesa Transactions */}
                    {isAdmin && (
                      <div className="rounded-2xl border border-slate-200 bg-white shadow-card xl:col-span-7">
                        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                          <div>
                            <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1F51]">
                              Recent M-Pesa Activity
                            </h2>
                            <p className="text-xs text-slate-500">Latest STK Push &amp; Paybill attempts</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setSection('ledger')}
                            className="text-xs font-bold text-[#0033CC] hover:text-[#D32F2F]"
                          >
                            View Full Ledger &rarr;
                          </button>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {ledger.transactions.slice(0, 5).map((tx) => (
                            <div
                              key={tx.id}
                              className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 text-xs"
                            >
                              <div>
                                <div className="font-bold text-[#0B1F51]">{tx.student_name}</div>
                                <div className="text-slate-500">
                                  {tx.course_title} &bull;{' '}
                                  <span className="font-mono text-[#0033CC]">
                                    {tx.mpesa_receipt_number || tx.checkout_request_id}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="font-extrabold text-[#0B1F51]">
                                  KES {Number(tx.amount_kes).toLocaleString()}
                                </span>
                                {tx.status === 'pending_verification' ? (
                                  <button
                                    type="button"
                                    onClick={() => handleConfirmManualPayment(tx.id)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[10px] font-extrabold uppercase text-white hover:bg-emerald-700"
                                  >
                                    Confirm
                                  </button>
                                ) : (
                                  <span
                                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                      tx.status === 'completed'
                                        ? 'bg-emerald-100 text-emerald-700'
                                        : 'bg-red-100 text-[#D32F2F]'
                                    }`}
                                  >
                                    {tx.status.replace('_', ' ')}
                                  </span>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Recent Learner Progress */}
                    <div
                      className={`rounded-2xl border border-slate-200 bg-white shadow-card ${
                        isAdmin ? 'xl:col-span-5' : 'xl:col-span-12'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
                        <div>
                          <h2 className="font-display text-sm font-extrabold uppercase tracking-wider text-[#0B1F51]">
                            Active Learners
                          </h2>
                          <p className="text-xs text-slate-500">Completion &amp; quiz snapshot</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSection('learners')}
                          className="text-xs font-bold text-[#0033CC] hover:text-[#D32F2F]"
                        >
                          Manage Access &rarr;
                        </button>
                      </div>
                      <div className="divide-y divide-slate-100">
                        {enrollments.slice(0, 5).map((enr) => (
                          <div key={enr.id || enr.enrollment_id} className="px-5 py-3.5 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-[#0B1F51]">{enr.student_name}</span>
                              <span className="font-extrabold text-[#0033CC]">
                                {enr.progress_percent || 0}%
                              </span>
                            </div>
                            <div className="mt-0.5 text-slate-500">{enr.course_title || enr.title}</div>
                            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                              <div
                                className="h-full rounded-full bg-[#0033CC]"
                                style={{ width: `${enr.progress_percent || 0}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* SECTION 2: COURSE CATALOG & PRICING TABLE                     */}
              {/* ============================================================= */}
              {section === 'courses' && (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                    <div className="text-sm font-bold text-[#0B1F51]">
                      All Short Courses ({courses.length})
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowNewCourseModal(true)}
                      className="btn-royal px-4 py-2 text-xs font-bold"
                    >
                      <Plus className="h-4 w-4" /> Create Short Course
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-slate-200 text-xs">
                      <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
                        <tr>
                          <th className="px-5 py-3.5">Code &amp; Course Title</th>
                          <th className="px-5 py-3.5">Track</th>
                          <th className="px-5 py-3.5">Duration</th>
                          <th className="px-5 py-3.5">Content</th>
                          <th className="px-5 py-3.5">Fee (KES)</th>
                          <th className="px-5 py-3.5">Status</th>
                          <th className="px-5 py-3.5 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {courses.map((c) => (
                          <tr key={c.id} className="hover:bg-[#F8FAFC]">
                            <td className="px-5 py-3.5">
                              <div className="font-mono text-[11px] font-bold text-[#0033CC]">{c.code}</div>
                              <div className="font-bold text-[#0B1F51]">{c.title}</div>
                            </td>
                            <td className="px-5 py-3.5 font-semibold text-slate-600">{c.track}</td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">{c.duration_label}</td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                              {c.modules?.length || c.module_count || 0} mods &bull; {c.lesson_count || 0} lessons
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 font-extrabold text-[#D32F2F]">
                              KES {Number(c.fee_kes).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5">
                              <button
                                type="button"
                                onClick={() => handleTogglePublish(c.id)}
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase ${
                                  c.is_published
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {c.is_published ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                                {c.is_published ? 'Published' : 'Draft'}
                              </button>
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCourseId(c.id);
                                  setSection('curriculum');
                                }}
                                className="rounded-lg border border-[#0033CC] px-3 py-1.5 text-[11px] font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                              >
                                Edit Curriculum
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* SECTION 3: CURRICULUM BUILDER                                 */}
              {/* ============================================================= */}
              {section === 'curriculum' && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  {/* Course Selector List */}
                  <div className="space-y-2.5 xl:col-span-4">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Select Course to Build
                    </div>
                    {courses.map((c) => {
                      const active = selectedCourse?.id === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setSelectedCourseId(c.id)}
                          className={`w-full rounded-2xl border p-4 text-left transition ${
                            active
                              ? 'border-[#0033CC] bg-[#EBF0FF]/70 shadow-sm'
                              : 'border-slate-200 bg-white hover:border-[#0033CC]/40'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-mono font-bold text-[#0033CC]">{c.code}</span>
                            <span className="font-bold text-[#D32F2F]">
                              KES {Number(c.fee_kes).toLocaleString()}
                            </span>
                          </div>
                          <div className="mt-1 font-display text-sm font-extrabold text-[#0B1F51]">
                            {c.title}
                          </div>
                          <div className="mt-1.5 text-xs text-slate-500">
                            {c.modules?.length || 0} Modules &bull; {c.duration_label}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Active Course Modules/Lessons/Resources Editor */}
                  <div className="xl:col-span-8">
                    {selectedCourse && (
                      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                          <div>
                            <div className="text-xs font-extrabold uppercase text-[#0033CC]">
                              {selectedCourse.code} &bull; {selectedCourse.track}
                            </div>
                            <h2 className="font-display text-xl font-extrabold text-[#0B1F51]">
                              {selectedCourse.title}
                            </h2>
                          </div>
                          <Link
                            to={`/learn/${selectedCourse.slug}`}
                            className="btn-outline-royal px-3.5 py-1.5 text-xs"
                          >
                            Preview Player
                          </Link>
                        </div>

                        {/* Existing Modules */}
                        <div className="mt-5 space-y-3">
                          {(selectedCourse.modules || []).map((m, idx) => (
                            <div key={m.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                              <div className="flex items-center justify-between">
                                <div className="font-display text-sm font-extrabold text-[#0B1F51]">
                                  {idx + 1}. {m.title}
                                </div>
                                <span className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-slate-500 ring-1 ring-slate-200">
                                  Pass: {m.pass_score_percent || 70}%
                                </span>
                              </div>
                              <ul className="mt-2 space-y-1 text-xs text-slate-600">
                                {(m.lessons || []).map((l) => (
                                  <li key={l.id} className="flex items-center justify-between">
                                    <span>
                                      &bull; <strong className="uppercase text-[#0033CC]">[{l.content_type}]</strong>{' '}
                                      {l.title}
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {l.duration_minutes}m &bull; {l.resources?.length || 0} files
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ))}
                        </div>

                        {/* Add Module */}
                        <form onSubmit={handleAddModule} className="mt-5 flex gap-2 border-t border-slate-100 pt-5">
                          <input
                            type="text"
                            required
                            value={newModuleTitle}
                            onChange={(e) => setNewModuleTitle(e.target.value)}
                            placeholder="New module title..."
                            className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0033CC] focus:outline-none"
                          />
                          <button type="submit" className="btn-royal px-4 py-2 text-xs font-bold">
                            <FolderPlus className="h-4 w-4" /> Add Module
                          </button>
                        </form>

                        {/* Add Lesson */}
                        {(selectedCourse.modules || []).length > 0 && (
                          <form
                            onSubmit={handleAddLesson}
                            className="mt-5 space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                          >
                            <div className="text-xs font-extrabold uppercase text-[#0033CC]">
                              Add Lesson to Module
                            </div>
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                              <select
                                required
                                value={lessonDraft.moduleId}
                                onChange={(e) => setLessonDraft({ ...lessonDraft, moduleId: e.target.value })}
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
                                onChange={(e) => setLessonDraft({ ...lessonDraft, content_type: e.target.value })}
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
                              placeholder="Optional Video Embed URL"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <textarea
                              rows={2}
                              value={lessonDraft.reading_markdown}
                              onChange={(e) => setLessonDraft({ ...lessonDraft, reading_markdown: e.target.value })}
                              placeholder="Structured technical reading notes (Markdown)"
                              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                            />
                            <button type="submit" className="btn-crimson px-4 py-2 text-xs font-bold">
                              <FilePlus className="h-4 w-4" /> Add Lesson
                            </button>
                          </form>
                        )}

                        {/* Attach Downloadable Resource */}
                        {allLessonsForSelected.length > 0 && (
                          <form
                            onSubmit={handleAddResource}
                            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                          >
                            <div className="text-xs font-extrabold uppercase text-[#0B1F51]">
                              Attach Downloadable Project File
                            </div>
                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                              <select
                                required
                                value={resourceDraft.lessonId}
                                onChange={(e) => setResourceDraft({ ...resourceDraft, lessonId: e.target.value })}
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
                                onChange={(e) => setResourceDraft({ ...resourceDraft, title: e.target.value })}
                                placeholder="Resource title (e.g. Starter Kit.zip)"
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                required
                                value={resourceDraft.file_url}
                                onChange={(e) => setResourceDraft({ ...resourceDraft, file_url: e.target.value })}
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
                    )}
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* SECTION 4: M-PESA REVENUE & PAYMENT LEDGER                    */}
              {/* ============================================================= */}
              {section === 'ledger' && isAdmin && (
                <div className="space-y-5">
                  {/* Ledger Summary Row */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="text-xs font-bold uppercase text-slate-400">Confirmed Revenue</div>
                      <div className="mt-1 font-display text-2xl font-extrabold text-[#0033CC]">
                        KES {Number(ledger.totals.confirmed_revenue_kes || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="text-xs font-bold uppercase text-slate-400">Pending Verification</div>
                      <div className="mt-1 font-display text-2xl font-extrabold text-[#D32F2F]">
                        KES {Number(ledger.totals.pending_revenue_kes || 0).toLocaleString()}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                      <div className="text-xs font-bold uppercase text-slate-400">Total STK / Paybill Logs</div>
                      <div className="mt-1 font-display text-2xl font-extrabold text-[#0B1F51]">
                        {ledger.totals.total_attempts || ledger.transactions.length}
                      </div>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="relative w-full sm:w-80">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={ledgerSearch}
                        onChange={(e) => setLedgerSearch(e.target.value)}
                        placeholder="Search receipt, CheckoutRequestID, phone..."
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0B1F51] focus:border-[#0033CC] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['all', 'completed', 'pending_verification', 'pending', 'cancelled', 'failed'].map(
                        (st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setLedgerFilter(st)}
                            className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase ${
                              ledgerFilter === st
                                ? 'bg-[#0033CC] text-white'
                                : 'bg-[#F8FAFC] text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
                            }`}
                          >
                            {st.replace('_', ' ')}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Ledger Table */}
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-4 py-3.5">Date</th>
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
                          {filteredTransactions.map((tx) => (
                            <tr key={tx.id} className="hover:bg-[#F8FAFC]">
                              <td className="whitespace-nowrap px-4 py-3.5 text-slate-500">
                                {new Date(tx.created_at).toLocaleString('en-KE')}
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="font-bold text-[#0B1F51]">{tx.student_name}</div>
                                <div className="text-slate-500">{tx.course_title}</div>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-[11px] text-slate-600">
                                {tx.checkout_request_id}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono font-bold text-[#0033CC]">
                                {tx.mpesa_receipt_number || '—'}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-mono text-slate-600">
                                {tx.phone_number}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5 font-extrabold text-[#0B1F51]">
                                KES {Number(tx.amount_kes).toLocaleString()}
                              </td>
                              <td className="whitespace-nowrap px-4 py-3.5">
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
                              <td className="whitespace-nowrap px-4 py-3.5 text-right">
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

              {/* ============================================================= */}
              {/* SECTION 5: LEARNER & ACCESS CONTROL                           */}
              {/* ============================================================= */}
              {section === 'learners' && (
                <div className="space-y-5">
                  {isAdmin && (
                    <form
                      onSubmit={handleGrantAccess}
                      className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card md:grid-cols-12"
                    >
                      <div className="md:col-span-12">
                        <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
                          Manually Grant Course Access
                        </h3>
                      </div>
                      <select
                        required
                        value={grantForm.user_id}
                        onChange={(e) => setGrantForm({ ...grantForm, user_id: e.target.value })}
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold md:col-span-4"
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
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold md:col-span-4"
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
                        className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold md:col-span-2"
                      >
                        <option>Evening (Online)</option>
                        <option>Day (Physical)</option>
                        <option>Weekend (Hybrid)</option>
                      </select>
                      <button type="submit" className="btn-royal py-2 text-xs font-extrabold uppercase md:col-span-2">
                        <UserCheck className="h-4 w-4" /> Grant
                      </button>
                    </form>
                  )}

                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
                      <div className="text-sm font-bold text-[#0B1F51]">
                        Enrolled Learners ({filteredEnrollments.length})
                      </div>
                      <div className="relative w-full sm:w-72">
                        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={learnerSearch}
                          onChange={(e) => setLearnerSearch(e.target.value)}
                          placeholder="Filter by student or course..."
                          className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs focus:border-[#0033CC] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3.5">Student</th>
                            <th className="px-5 py-3.5">Course &amp; Study Mode</th>
                            <th className="px-5 py-3.5">Access Source</th>
                            <th className="px-5 py-3.5">Progress</th>
                            <th className="px-5 py-3.5">Avg Quiz</th>
                            <th className="px-5 py-3.5">Status</th>
                            {isAdmin && <th className="px-5 py-3.5 text-right">Access Control</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredEnrollments.map((enr) => (
                            <tr key={enr.id || enr.enrollment_id} className="hover:bg-[#F8FAFC]">
                              <td className="px-5 py-3.5">
                                <div className="font-bold text-[#0B1F51]">{enr.student_name}</div>
                                <div className="text-slate-500">{enr.student_email}</div>
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="font-bold text-[#0B1F51]">{enr.course_title || enr.title}</div>
                                <div className="text-slate-500">{enr.study_mode}</div>
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 font-mono uppercase text-slate-600">
                                {String(enr.access_source || 'mpesa').replace('_', ' ')}
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-2">
                                  <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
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
                              <td className="whitespace-nowrap px-5 py-3.5 font-bold text-[#0B1F51]">
                                {enr.avg_quiz_score || 0}%
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5">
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
                                <td className="whitespace-nowrap px-5 py-3.5 text-right">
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
        </div>
      </div>

      {/* ===================================================================== */}
      {/* CREATE NEW COURSE MODAL                                               */}
      {/* ===================================================================== */}
      {showNewCourseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                  Academic Catalog
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase">
                  Create New Short Course
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewCourseModal(false)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateCourse} className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Course Title</label>
                <input
                  type="text"
                  required
                  value={newCourse.title}
                  onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                  placeholder="e.g. Mobile App Engineering with Flutter"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Track</label>
                <select
                  value={newCourse.track}
                  onChange={(e) => setNewCourse({ ...newCourse, track: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {TRACKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Weeks</label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    required
                    value={newCourse.duration_weeks}
                    onChange={(e) =>
                      setNewCourse({ ...newCourse, duration_weeks: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Fee (KES)</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    required
                    value={newCourse.fee_kes}
                    onChange={(e) => setNewCourse({ ...newCourse, fee_kes: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Short Description
                </label>
                <textarea
                  rows={3}
                  required
                  value={newCourse.short_description}
                  onChange={(e) => setNewCourse({ ...newCourse, short_description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between pt-2 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1F51]">
                  <input
                    type="checkbox"
                    checked={newCourse.is_published}
                    onChange={(e) => setNewCourse({ ...newCourse, is_published: e.target.checked })}
                    className="h-4 w-4 accent-[#0033CC]"
                  />
                  Publish to storefront immediately
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewCourseModal(false)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-crimson px-5 py-2 text-xs font-extrabold uppercase">
                    Save Course
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
