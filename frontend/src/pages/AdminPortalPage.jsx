import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  Ban,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus,
  FileSpreadsheet,
  FolderPlus,
  GraduationCap,
  HelpCircle,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  UserCheck,
  UserCog,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';
import { useAuth } from '../context/AuthContext';
import { downloadMpesaReceiptPdf } from '../services/pdfGenerator';
import {
  AdminAuditLogsPanel,
  AdminCertificatesPanel,
  AdminInquiriesPanel,
  AdminSettingsPanel,
  AdminSubmissionsPanel,
} from '../components/AdminExtraPanels';

export default function AdminPortalPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'admin';

  // Sidebar navigation state: 'overview' | 'courses' | 'curriculum' | 'ledger' | 'learners' | 'users'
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
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('all');
  const [certificates, setCertificates] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [siteSettings, setSiteSettings] = useState({});
  const [uploading, setUploading] = useState(false);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  // Reusable Confirm Delete Modal: { title, message, onConfirm }
  const [confirmDialog, setConfirmDialog] = useState(null);

  // Course Create / Edit Modal
  const [courseModal, setCourseModal] = useState(null); // null | { mode: 'create'|'edit', data }

  // Module Edit Modal
  const [moduleModal, setModuleModal] = useState(null); // null | { id, title, description, pass_score_percent }

  // Lesson Edit Modal
  const [lessonModal, setLessonModal] = useState(null);

  // Quiz Question Create / Edit Modal
  const [quizModal, setQuizModal] = useState(null);

  // User Create / Edit Modal
  const [userModal, setUserModal] = useState(null); // null | { mode: 'create'|'edit', data }

  // Curriculum Builder states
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
    setErrorBanner('');
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const notifyError = (err) => {
    setToast('');
    setErrorBanner(err?.message || String(err));
  };

  const loadAll = async () => {
    setLoading(true);
    try {
      const [ov, cr, enr, certsRes, subsRes] = await Promise.all([
        api.getAdminOverview(),
        api.getAdminCourses(),
        api.getAdminEnrollments(),
        api.getAdminCertificates(),
        api.getAdminSubmissions(),
      ]);
      setMetrics(ov.metrics || {});
      setCourses(cr.courses || []);
      setEnrollments(enr.enrollments || []);
      setCertificates(certsRes.certificates || []);
      setSubmissions(subsRes.submissions || []);
      if (cr.courses?.length && !selectedCourseId) {
        setSelectedCourseId(cr.courses[0].id);
      }
      if (isAdmin) {
        const [pay, usr, inq, logs, cfg] = await Promise.all([
          api.getAdminPayments(ledgerFilter),
          api.getAdminUsers(),
          api.getAdminInquiries(),
          api.getAdminAuditLogs(),
          api.getAdminSettings(),
        ]);
        setLedger({ totals: pay.totals || {}, transactions: pay.transactions || [] });
        setUsers(usr.users || enr.users || []);
        setInquiries(inq.inquiries || []);
        setAuditLogs(logs.logs || []);
        setSiteSettings(cfg.settings || {});
      } else {
        setUsers(enr.users || []);
      }
    } catch (err) {
      notifyError(err);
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

  const askConfirm = (title, message, onConfirm) => {
    setConfirmDialog({ title, message, onConfirm });
  };

  // --- Course Actions ---
  const openCreateCourse = () => {
    setCourseModal({
      mode: 'create',
      data: {
        code: '',
        title: '',
        track: TRACKS[0],
        duration_weeks: 6,
        fee_kes: 15000,
        level: 'Beginner to Intermediate',
        instructor_id: user?.id || '',
        thumbnail_url: '',
        short_description: '',
        description: '',
        outcomesText: '',
        is_published: true,
      },
    });
  };

  const openEditCourse = (c) => {
    setCourseModal({
      mode: 'edit',
      data: {
        id: c.id,
        code: c.code || '',
        title: c.title || '',
        track: c.track || TRACKS[0],
        duration_weeks: c.duration_weeks || 6,
        fee_kes: c.fee_kes || 15000,
        level: c.level || 'Beginner to Intermediate',
        instructor_id: c.instructor_id || '',
        thumbnail_url: c.thumbnail_url || '',
        short_description: c.short_description || '',
        description: c.description || '',
        outcomesText: Array.isArray(c.outcomes) ? c.outcomes.join('\n') : '',
        is_published: Boolean(c.is_published),
      },
    });
  };

  const handleSaveCourse = async (e) => {
    e.preventDefault();
    try {
      const d = courseModal.data;
      const payload = {
        code: d.code,
        title: d.title,
        track: d.track,
        duration_weeks: Number(d.duration_weeks),
        fee_kes: Number(d.fee_kes),
        level: d.level,
        instructor_id: d.instructor_id ? Number(d.instructor_id) : null,
        thumbnail_url: d.thumbnail_url || '',
        short_description: d.short_description,
        description: d.description || d.short_description,
        outcomes: d.outcomesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        is_published: Boolean(d.is_published),
      };
      if (courseModal.mode === 'create') {
        await api.createCourse(payload);
        notify('Short course created successfully.');
      } else {
        await api.updateCourse(d.id, payload);
        notify('Course updated successfully.');
      }
      setCourseModal(null);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteCourse = (c) => {
    askConfirm(
      'Delete Short Course',
      `Are you sure you want to permanently delete "${c.title}" (${c.code}) and all its modules, lessons, and quizzes?`,
      async () => {
        try {
          await api.deleteCourse(c.id);
          if (selectedCourseId === c.id) setSelectedCourseId(null);
          notify(`Deleted course "${c.title}".`);
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  const handleUploadCourseCover = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadAdminFile(file, 'covers');
      setCourseModal((prev) => ({
        ...prev,
        data: { ...prev.data, thumbnail_url: res.file.file_url },
      }));
      notify('Course cover image uploaded.');
    } catch (err) {
      notifyError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleUploadLabResource = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const res = await api.uploadAdminFile(file, 'resources');
      setResourceDraft((prev) => ({
        ...prev,
        title: prev.title || res.file.original_name,
        file_url: res.file.file_url,
        file_type: res.file.file_type,
        file_size_label: res.file.file_size_label,
      }));
      notify(`Uploaded ${res.file.original_name} (${res.file.file_size_label}). Click Attach Resource to save.`);
    } catch (err) {
      notifyError(err);
    } finally {
      setUploading(false);
    }
  };

  const handleReorderModule = async (id, dir) => {
    try {
      await api.reorderModule(id, dir);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleReorderLesson = async (id, dir) => {
    try {
      await api.reorderLesson(id, dir);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleTogglePublish = async (courseId) => {
    try {
      await api.toggleCoursePublish(courseId);
      notify('Course publish status updated.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  // --- Module, Lesson, Resource, Quiz Actions ---
  const handleAddModule = async (e) => {
    e.preventDefault();
    if (!selectedCourse?.id || !newModuleTitle.trim()) return;
    try {
      await api.createModule(selectedCourse.id, { title: newModuleTitle.trim(), pass_score_percent: 70 });
      setNewModuleTitle('');
      notify('Module added to curriculum.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleSaveModuleEdit = async (e) => {
    e.preventDefault();
    try {
      await api.updateModule(moduleModal.id, moduleModal);
      setModuleModal(null);
      notify('Module updated.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteModule = (m) => {
    askConfirm(
      'Delete Module',
      `Delete "${m.title}" and all lessons and quiz questions inside it?`,
      async () => {
        try {
          await api.deleteModule(m.id);
          notify('Module deleted.');
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  const handleAddLesson = async (e) => {
    e.preventDefault();
    if (!lessonDraft.moduleId || !lessonDraft.title.trim()) return;
    try {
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
    } catch (err) {
      notifyError(err);
    }
  };

  const handleSaveLessonEdit = async (e) => {
    e.preventDefault();
    try {
      await api.updateLesson(lessonModal.id, lessonModal);
      setLessonModal(null);
      notify('Lesson updated.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteLesson = (l) => {
    askConfirm('Delete Lesson', `Delete lesson "${l.title}" and its attached lab files?`, async () => {
      try {
        await api.deleteLesson(l.id);
        notify('Lesson deleted.');
        loadAll();
      } catch (err) {
        notifyError(err);
      }
    });
  };

  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!resourceDraft.lessonId || !resourceDraft.title.trim() || !resourceDraft.file_url.trim()) return;
    try {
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
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteResource = (r) => {
    askConfirm('Remove Resource', `Detach resource "${r.title}"?`, async () => {
      try {
        await api.deleteResource(r.id);
        notify('Resource removed.');
        loadAll();
      } catch (err) {
        notifyError(err);
      }
    });
  };

  const openCreateQuizQuestion = (mod) => {
    setQuizModal({
      mode: 'create',
      moduleId: mod.id,
      moduleTitle: mod.title,
      data: {
        question_text: '',
        options: ['', '', '', ''],
        correct_option_index: 0,
        explanation: '',
      },
    });
  };

  const openEditQuizQuestion = (mod, q) => {
    const opts = Array.isArray(q.options) ? [...q.options] : ['', '', '', ''];
    while (opts.length < 4) opts.push('');
    setQuizModal({
      mode: 'edit',
      moduleId: mod.id,
      moduleTitle: mod.title,
      data: {
        id: q.id,
        question_text: q.question_text,
        options: opts,
        correct_option_index: Number(q.correct_option_index || 0),
        explanation: q.explanation || '',
      },
    });
  };

  const handleSaveQuizQuestion = async (e) => {
    e.preventDefault();
    try {
      const cleanedOpts = quizModal.data.options.map((o) => o.trim()).filter(Boolean);
      if (cleanedOpts.length < 2) {
        notifyError('Provide at least 2 answer options.');
        return;
      }
      const payload = {
        question_text: quizModal.data.question_text,
        options: cleanedOpts,
        correct_option_index: Math.min(Number(quizModal.data.correct_option_index), cleanedOpts.length - 1),
        explanation: quizModal.data.explanation,
      };
      if (quizModal.mode === 'create') {
        await api.createQuestion(quizModal.moduleId, payload);
        notify('Quiz question added.');
      } else {
        await api.updateQuestion(quizModal.data.id, payload);
        notify('Quiz question updated.');
      }
      setQuizModal(null);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteQuizQuestion = (q) => {
    askConfirm('Delete Quiz Question', `Delete question "${q.question_text.slice(0, 70)}..."?`, async () => {
      try {
        await api.deleteQuestion(q.id);
        notify('Quiz question deleted.');
        loadAll();
      } catch (err) {
        notifyError(err);
      }
    });
  };

  // --- Payment Ledger Actions ---
  const handleConfirmManualPayment = async (txId) => {
    try {
      await api.confirmManualPayment(txId);
      notify('Manual Paybill confirmed and student enrolled.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleRejectPayment = (tx) => {
    askConfirm(
      'Reject Pending Payment',
      `Mark transaction ${tx.mpesa_receipt_number || tx.checkout_request_id} (KES ${Number(tx.amount_kes).toLocaleString()}) as FAILED / Rejected?`,
      async () => {
        try {
          await api.rejectPayment(tx.id);
          notify('Payment marked as rejected.');
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  const handleDeletePayment = (tx) => {
    askConfirm(
      'Delete Unsettled Payment Log',
      `Permanently remove non-completed ledger entry ${tx.checkout_request_id}?`,
      async () => {
        try {
          await api.deletePayment(tx.id);
          notify('Payment log removed.');
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  // --- Enrollment Actions ---
  const handleGrantAccess = async (e) => {
    e.preventDefault();
    if (!grantForm.user_id || !grantForm.course_id) return;
    try {
      await api.grantEnrollment(grantForm);
      setGrantForm({ user_id: '', course_id: '', study_mode: 'Evening (Online)' });
      notify('Course access granted to learner.');
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleEnrollmentStatus = async (enrollmentId, status) => {
    try {
      await api.updateEnrollmentStatus(enrollmentId, status);
      notify(`Enrollment updated to ${status.toUpperCase()}.`);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteEnrollment = (enr) => {
    askConfirm(
      'Delete Enrollment',
      `Remove ${enr.student_name}'s enrollment from "${enr.course_title || enr.title}"?`,
      async () => {
        try {
          await api.deleteEnrollment(enr.id || enr.enrollment_id);
          notify('Enrollment removed.');
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  // --- User Management Actions ---
  const openCreateUser = () => {
    setUserModal({
      mode: 'create',
      data: { full_name: '', email: '', phone: '', role: 'student', password: 'Password123!', is_active: true },
    });
  };

  const openEditUser = (u) => {
    setUserModal({
      mode: 'edit',
      data: {
        id: u.id,
        full_name: u.full_name || '',
        email: u.email || '',
        phone: u.phone || '',
        role: u.role || 'student',
        is_active: u.is_active !== false,
        password: '',
      },
    });
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    try {
      const d = userModal.data;
      if (userModal.mode === 'create') {
        await api.createUser(d);
        notify(`Created ${d.role} account for ${d.full_name}.`);
      } else {
        await api.updateUser(d.id, d);
        notify(`Updated account for ${d.full_name}.`);
      }
      setUserModal(null);
      loadAll();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDeleteUser = (u) => {
    askConfirm(
      'Delete User Account',
      `Permanently delete ${u.full_name} (${u.email})? Users with M-Pesa receipts or certificates cannot be deleted and should be deactivated instead.`,
      async () => {
        try {
          await api.deleteUser(u.id);
          notify(`Deleted user ${u.full_name}.`);
          loadAll();
        } catch (err) {
          notifyError(err);
        }
      }
    );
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

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.email || '').toLowerCase().includes(q) ||
        String(u.phone || '').toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, userRoleFilter]);

  const pendingPaymentsCount = (ledger.transactions || []).filter((t) =>
    ['pending', 'pending_verification'].includes(t.status)
  ).length;
  const newInquiriesCount = inquiries.filter((i) => i.status === 'new').length;
  const pendingSubmissionsCount = submissions.filter((s) => s.status === 'submitted').length;
  const staffUsers = users.filter((u) => ['admin', 'instructor'].includes(u.role));

  const navGroups = [
    {
      label: 'Academics',
      items: [
        { id: 'overview', label: 'Dashboard Overview', icon: LayoutDashboard },
        { id: 'courses', label: 'Course Catalog', icon: BookOpen, badge: courses.length },
        { id: 'curriculum', label: 'Curriculum Builder', icon: Layers },
        {
          id: 'submissions',
          label: 'Project Grading',
          icon: ClipboardCheck,
          badge: pendingSubmissionsCount > 0 ? pendingSubmissionsCount : null,
          badgeColor: 'bg-[#FACC15] text-[#0B1F51]',
        },
        { id: 'certificates', label: 'Certificates', icon: Award, badge: certificates.length },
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
        ...(isAdmin
          ? [
              { id: 'users', label: 'Users & Roles', icon: UserCog, badge: users.length },
              {
                id: 'inquiries',
                label: 'Admissions Inbox',
                icon: Inbox,
                badge: newInquiriesCount > 0 ? newInquiriesCount : null,
                badgeColor: 'bg-[#D32F2F] text-white',
              },
            ]
          : []),
      ],
    },
    ...(isAdmin
      ? [
          {
            label: 'Governance',
            items: [
              { id: 'audits', label: 'Audit Logs', icon: Shield },
              { id: 'settings', label: 'Site Settings', icon: Settings },
            ],
          },
        ]
      : []),
  ];

  const sectionMeta = {
    overview: { title: 'Executive Overview', subtitle: 'Real-time academic, enrollment, and M-Pesa revenue performance' },
    courses: { title: 'Course Catalog & Pricing', subtitle: 'Create, edit, upload covers, assign instructors, publish/draft, or delete courses' },
    curriculum: { title: 'Curriculum Builder', subtitle: 'Reorder, edit, and delete modules, lessons, uploaded lab files, and MCQ quizzes' },
    submissions: { title: 'Capstone & Project Grading', subtitle: 'Review student deliverables, assign scores, and provide written instructor feedback' },
    certificates: { title: 'Certificates Registry', subtitle: 'Inspect, download, manually issue, or revoke verified SkySoft Academy certificates' },
    ledger: { title: 'M-Pesa Revenue & Payment Ledger', subtitle: 'Confirm manual Paybill codes, reject attempts, download receipts, and export CSV reports' },
    learners: { title: 'Learner & Access Control', subtitle: 'Grant access, revoke/restore, remove enrollments, and export learner rosters' },
    users: { title: 'Users & Role Management', subtitle: 'Create, edit, suspend, reset passwords, and manage Student, Instructor, and Admin accounts' },
    inquiries: { title: 'Admissions Inbox', subtitle: 'Respond to prospective student inquiries submitted from the Contact page' },
    audits: { title: 'Security & Audit Logs', subtitle: 'Chronological accountability trail of admin and system mutations' },
    settings: { title: 'Platform Settings', subtitle: 'Manage public admissions phone, WhatsApp number, email, campus address, and Paybill display' },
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
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
          <Link to="/" className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow ring-2 ring-[#FACC15]">
              <img src="/logo.jpg" alt="SkySoft Academy Logo" className="h-full w-full object-contain" />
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
                        <item.icon className={`h-4 w-4 ${active ? 'text-[#FACC15]' : 'text-blue-300'}`} />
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

          <div className="border-t border-white/10 pt-5">
            <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-blue-300/70">
              Platform Portals
            </div>
            <div className="mt-2 space-y-1">
              <Link
                to="/"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <ExternalLink className="h-4 w-4 text-blue-300" />
                Public Storefront
              </Link>
              <Link
                to="/dashboard"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <GraduationCap className="h-4 w-4 text-blue-300" />
                Student View
              </Link>
              <Link
                to="/verify/SSA-2026-FSWD01"
                className="flex items-center gap-2.5 rounded-xl px-3.5 py-2 text-xs font-semibold text-blue-200 hover:bg-white/10 hover:text-white"
              >
                <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                Certificate Registry
              </Link>
            </div>
          </div>
        </nav>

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
            {section === 'users' && isAdmin ? (
              <button
                type="button"
                onClick={openCreateUser}
                className="btn-crimson px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider"
              >
                <UserPlus className="h-4 w-4" />
                <span>Add User</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={openCreateCourse}
                className="btn-crimson px-3.5 py-2 text-xs font-extrabold uppercase tracking-wider"
              >
                <Plus className="h-4 w-4" />
                <span>New Course</span>
              </button>
            )}
          </div>
        </header>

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

          {errorBanner && (
            <div className="mb-5 flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-[#C62828] shadow-sm">
              <span className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {errorBanner}
              </span>
              <button type="button" onClick={() => setErrorBanner('')} className="text-[#C62828]">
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

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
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
                              <div className="flex items-center gap-2.5">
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
                      onClick={openCreateCourse}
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
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditCourse(c)}
                                  title="Edit Course Details & Pricing"
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
                                >
                                  <Pencil className="h-3.5 w-3.5" /> Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedCourseId(c.id);
                                    setSection('curriculum');
                                  }}
                                  className="rounded-lg border border-[#0033CC] px-2.5 py-1.5 text-[11px] font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                                >
                                  Curriculum
                                </button>
                                {isAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCourse(c)}
                                    title="Delete Course"
                                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* ============================================================= */}
              {/* SECTION 3: CURRICULUM BUILDER (MODULES, LESSONS, FILES, QUIZ) */}
              {/* ============================================================= */}
              {section === 'curriculum' && (
                <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                  <div className="space-y-2.5 xl:col-span-4">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      Select Course to Manage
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
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditCourse(selectedCourse)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit Course
                            </button>
                            <Link
                              to={`/learn/${selectedCourse.slug}`}
                              className="btn-outline-royal px-3.5 py-1.5 text-xs"
                            >
                              Preview Player
                            </Link>
                          </div>
                        </div>

                        {/* Modules with Edit/Delete, Lessons with Edit/Delete, Resources with Delete, Quizzes with CRUD */}
                        <div className="mt-5 space-y-4">
                          {(selectedCourse.modules || []).map((m, idx) => (
                            <div key={m.id} className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 pb-3">
                                <div>
                                  <div className="font-display text-sm font-extrabold text-[#0B1F51]">
                                    {idx + 1}. {m.title}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    Pass Score: <strong>{m.pass_score_percent || 70}%</strong> &bull;{' '}
                                    {(m.lessons || []).length} lessons &bull;{' '}
                                    {(m.quiz_questions || []).length} quiz questions
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleReorderModule(m.id, 'up')}
                                    title="Move Module Up"
                                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-[#0033CC] disabled:opacity-30"
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === (selectedCourse.modules || []).length - 1}
                                    onClick={() => handleReorderModule(m.id, 'down')}
                                    title="Move Module Down"
                                    className="rounded-lg border border-slate-200 bg-white p-1 text-slate-500 hover:text-[#0033CC] disabled:opacity-30"
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openCreateQuizQuestion(m)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] px-2.5 py-1 text-[11px] font-extrabold text-[#0B1F51] hover:bg-[#FACC15]"
                                  >
                                    <HelpCircle className="h-3.5 w-3.5" /> + Quiz Q
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setModuleModal({
                                        id: m.id,
                                        title: m.title,
                                        description: m.description || '',
                                        pass_score_percent: m.pass_score_percent || 70,
                                      })
                                    }
                                    title="Edit Module"
                                    className="rounded-lg border border-slate-300 bg-white p-1.5 text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteModule(m)}
                                    title="Delete Module"
                                    className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </div>

                              {/* Lessons List */}
                              <div className="mt-3 space-y-2">
                                {(m.lessons || []).map((l, lIdx) => (
                                  <div key={l.id} className="rounded-lg border border-slate-200 bg-white p-3 text-xs">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <div>
                                        <span className="mr-1.5 rounded bg-[#EBF0FF] px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#0033CC]">
                                          {l.content_type}
                                        </span>
                                        <span className="font-bold text-[#0B1F51]">{l.title}</span>
                                        <span className="ml-2 text-slate-400">({l.duration_minutes}m)</span>
                                        {l.is_free_preview && (
                                          <span className="ml-2 rounded bg-[#FEF9C3] px-1.5 py-0.5 text-[10px] font-extrabold text-[#0B1F51]">
                                            FREE PREVIEW
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={lIdx === 0}
                                          onClick={() => handleReorderLesson(l.id, 'up')}
                                          title="Move Lesson Up"
                                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0033CC] disabled:opacity-30"
                                        >
                                          <ArrowUp className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={lIdx === (m.lessons || []).length - 1}
                                          onClick={() => handleReorderLesson(l.id, 'down')}
                                          title="Move Lesson Down"
                                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0033CC] disabled:opacity-30"
                                        >
                                          <ArrowDown className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setLessonModal({
                                              id: l.id,
                                              title: l.title,
                                              content_type: l.content_type,
                                              video_url: l.video_url || '',
                                              duration_minutes: l.duration_minutes || 25,
                                              reading_markdown: l.reading_markdown || '',
                                              is_free_preview: Boolean(l.is_free_preview),
                                            })
                                          }
                                          title="Edit Lesson"
                                          className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#0033CC]"
                                        >
                                          <Pencil className="h-3.5 w-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteLesson(l)}
                                          title="Delete Lesson"
                                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#D32F2F]"
                                        >
                                          <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                      </div>
                                    </div>
                                    {/* Attached Resources */}
                                    {(l.resources || []).length > 0 && (
                                      <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
                                        {l.resources.map((r) => (
                                          <span
                                            key={r.id}
                                            className="inline-flex items-center gap-1.5 rounded-md bg-[#F8FAFC] px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200"
                                          >
                                            <span>{r.title}</span>
                                            <button
                                              type="button"
                                              onClick={() => handleDeleteResource(r)}
                                              title="Delete Resource"
                                              className="text-slate-400 hover:text-[#D32F2F]"
                                            >
                                              <X className="h-3 w-3" />
                                            </button>
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>

                              {/* Module Quiz Questions List */}
                              {(m.quiz_questions || []).length > 0 && (
                                <div className="mt-3 border-t border-slate-200 pt-3">
                                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                                    Module Quiz Questions ({m.quiz_questions.length})
                                  </div>
                                  <div className="mt-1.5 space-y-1.5">
                                    {m.quiz_questions.map((q, qi) => (
                                      <div
                                        key={q.id}
                                        className="flex items-center justify-between gap-2 rounded-lg bg-white px-3 py-2 text-xs ring-1 ring-slate-200"
                                      >
                                        <span className="truncate font-medium text-[#0B1F51]">
                                          Q{qi + 1}. {q.question_text}
                                        </span>
                                        <div className="flex shrink-0 items-center gap-1">
                                          <button
                                            type="button"
                                            onClick={() => openEditQuizQuestion(m, q)}
                                            title="Edit Quiz Question"
                                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-[#0033CC]"
                                          >
                                            <Pencil className="h-3.5 w-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => handleDeleteQuizQuestion(q)}
                                            title="Delete Quiz Question"
                                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-[#D32F2F]"
                                          >
                                            <Trash2 className="h-3.5 w-3.5" />
                                          </button>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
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

                        {/* Attach Downloadable Resource with Real Server File Upload */}
                        {allLessonsForSelected.length > 0 && (
                          <form
                            onSubmit={handleAddResource}
                            className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-extrabold uppercase text-[#0B1F51]">
                                Upload &amp; Attach Real Lab Resource File (PDF, ZIP, CSV, PCAP)
                              </div>
                              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#0033CC] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0A369D]">
                                <Upload className="h-3.5 w-3.5" />
                                {uploading ? 'Uploading...' : 'Upload File from PC'}
                                <input
                                  type="file"
                                  className="hidden"
                                  onChange={(e) => handleUploadLabResource(e.target.files?.[0])}
                                />
                              </label>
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
                                placeholder="Resource title (auto-filled on upload)"
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                              />
                              <input
                                type="text"
                                required
                                value={resourceDraft.file_url}
                                onChange={(e) => setResourceDraft({ ...resourceDraft, file_url: e.target.value })}
                                placeholder="Uploaded /uploads/resources/... URL"
                                className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs"
                              />
                              <button type="submit" className="btn-outline-royal py-2 text-xs">
                                Attach Resource to Lesson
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
                    <div className="flex flex-wrap items-center gap-1.5">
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
                      <a
                        href={api.getExportUrl('payments')}
                        className="ml-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold uppercase text-white hover:bg-emerald-700"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV
                      </a>
                    </div>
                  </div>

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
                            <th className="px-4 py-3.5 text-right">Actions</th>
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
                                <div className="inline-flex items-center gap-1.5">
                                  {tx.status === 'completed' && (
                                    <button
                                      type="button"
                                      onClick={() => downloadMpesaReceiptPdf(tx)}
                                      title="Download Official Receipt PDF"
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#0033CC] px-2.5 py-1 text-[11px] font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                                    >
                                      <Download className="h-3.5 w-3.5" /> Receipt
                                    </button>
                                  )}
                                  {tx.status === 'pending_verification' && (
                                    <button
                                      type="button"
                                      onClick={() => handleConfirmManualPayment(tx.id)}
                                      className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                                    >
                                      Confirm
                                    </button>
                                  )}
                                  {['pending', 'pending_verification'].includes(tx.status) && (
                                    <button
                                      type="button"
                                      onClick={() => handleRejectPayment(tx)}
                                      title="Reject Payment"
                                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                                    >
                                      <XCircle className="h-3.5 w-3.5" /> Reject
                                    </button>
                                  )}
                                  {tx.status !== 'completed' && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeletePayment(tx)}
                                      title="Delete Log"
                                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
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
                      <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-64">
                          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                          <input
                            type="text"
                            value={learnerSearch}
                            onChange={(e) => setLearnerSearch(e.target.value)}
                            placeholder="Filter by student or course..."
                            className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs focus:border-[#0033CC] focus:bg-white focus:outline-none"
                          />
                        </div>
                        {isAdmin && (
                          <a
                            href={api.getExportUrl('enrollments')}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-bold uppercase text-white hover:bg-emerald-700"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" /> Export CSV
                          </a>
                        )}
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
                            {isAdmin && <th className="px-5 py-3.5 text-right">Actions</th>}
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
                                  <div className="inline-flex items-center gap-1.5">
                                    {enr.status === 'revoked' ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEnrollmentStatus(enr.id || enr.enrollment_id, 'active')
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#0033CC] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0A369D]"
                                      >
                                        <UserCheck className="h-3.5 w-3.5" /> Restore
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handleEnrollmentStatus(enr.id || enr.enrollment_id, 'revoked')
                                        }
                                        className="inline-flex items-center gap-1 rounded-lg border border-[#D32F2F] px-2.5 py-1.5 text-[11px] font-bold text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                      >
                                        <Ban className="h-3.5 w-3.5" /> Revoke
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEnrollment(enr)}
                                      title="Delete Enrollment"
                                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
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

              {/* ============================================================= */}
              {/* SECTION 6: USERS & ROLE MANAGEMENT (ADMIN)                    */}
              {/* ============================================================= */}
              {section === 'users' && isAdmin && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                    <div className="relative w-full sm:w-80">
                      <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        value={userSearch}
                        onChange={(e) => setUserSearch(e.target.value)}
                        placeholder="Search name, email, or phone..."
                        className="w-full rounded-xl border border-slate-300 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs focus:border-[#0033CC] focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {['all', 'student', 'instructor', 'admin'].map((r) => (
                        <button
                          key={r}
                          type="button"
                          onClick={() => setUserRoleFilter(r)}
                          className={`rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase ${
                            userRoleFilter === r
                              ? 'bg-[#0033CC] text-white'
                              : 'bg-[#F8FAFC] text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF]'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={openCreateUser}
                        className="btn-royal px-3.5 py-1.5 text-xs font-bold"
                      >
                        <UserPlus className="h-3.5 w-3.5" /> Add User
                      </button>
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-xs">
                        <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
                          <tr>
                            <th className="px-5 py-3.5">User</th>
                            <th className="px-5 py-3.5">Phone</th>
                            <th className="px-5 py-3.5">Role</th>
                            <th className="px-5 py-3.5">Status</th>
                            <th className="px-5 py-3.5">Enrollments / Certs</th>
                            <th className="px-5 py-3.5 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredUsers.map((u) => (
                            <tr key={u.id} className="hover:bg-[#F8FAFC]">
                              <td className="px-5 py-3.5">
                                <div className="font-bold text-[#0B1F51]">{u.full_name}</div>
                                <div className="text-slate-500">{u.email}</div>
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 font-mono text-slate-600">
                                {u.phone || '—'}
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                    u.role === 'admin'
                                      ? 'bg-red-100 text-[#D32F2F]'
                                      : u.role === 'instructor'
                                      ? 'bg-[#FEF9C3] text-[#0B1F51]'
                                      : 'bg-[#EBF0FF] text-[#0033CC]'
                                  }`}
                                >
                                  {u.role}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5">
                                <span
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                                    u.is_active !== false
                                      ? 'bg-emerald-100 text-emerald-700'
                                      : 'bg-slate-200 text-slate-600'
                                  }`}
                                >
                                  {u.is_active !== false ? 'Active' : 'Suspended'}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 text-slate-600">
                                {u.enrollment_count || 0} courses &bull; {u.certificate_count || 0} certs
                              </td>
                              <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditUser(u)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0B1F51] hover:border-[#0033CC] hover:text-[#0033CC]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" /> Edit
                                  </button>
                                  {u.id !== user?.id && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteUser(u)}
                                      title="Delete User"
                                      className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
              {/* NEW MANAGEMENT SECTIONS */}
              {section === 'certificates' && (
                <AdminCertificatesPanel
                  certificates={certificates}
                  users={users}
                  courses={courses}
                  isAdmin={isAdmin}
                  notify={notify}
                  notifyError={notifyError}
                  onReload={loadAll}
                  askConfirm={askConfirm}
                />
              )}

              {section === 'submissions' && (
                <AdminSubmissionsPanel
                  submissions={submissions}
                  notify={notify}
                  notifyError={notifyError}
                  onReload={loadAll}
                />
              )}

              {section === 'inquiries' && isAdmin && (
                <AdminInquiriesPanel
                  inquiries={inquiries}
                  notify={notify}
                  notifyError={notifyError}
                  onReload={loadAll}
                  askConfirm={askConfirm}
                />
              )}

              {section === 'audits' && isAdmin && <AdminAuditLogsPanel logs={auditLogs} />}

              {section === 'settings' && isAdmin && (
                <AdminSettingsPanel
                  initialSettings={siteSettings}
                  notify={notify}
                  notifyError={notifyError}
                  onReload={loadAll}
                />
              )}
            </>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODAL: CREATE / EDIT COURSE                                           */}
      {/* ===================================================================== */}
      {courseModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <div>
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                  Academic Catalog
                </div>
                <h3 className="font-display text-lg font-extrabold uppercase">
                  {courseModal.mode === 'create' ? 'Create New Short Course' : 'Edit Short Course'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCourseModal(null)}
                className="rounded-lg p-1 text-blue-100 hover:bg-white/10"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveCourse} className="grid grid-cols-1 gap-4 p-6 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Course Title</label>
                <input
                  type="text"
                  required
                  value={courseModal.data.title}
                  onChange={(e) =>
                    setCourseModal({ ...courseModal, data: { ...courseModal.data, title: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Course Code</label>
                <input
                  type="text"
                  value={courseModal.data.code}
                  onChange={(e) =>
                    setCourseModal({ ...courseModal, data: { ...courseModal.data, code: e.target.value } })
                  }
                  placeholder="Auto-generated if blank"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm uppercase focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Track</label>
                <select
                  value={courseModal.data.track}
                  onChange={(e) =>
                    setCourseModal({ ...courseModal, data: { ...courseModal.data, track: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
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
                    value={courseModal.data.duration_weeks}
                    onChange={(e) =>
                      setCourseModal({
                        ...courseModal,
                        data: { ...courseModal.data, duration_weeks: Number(e.target.value) },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Fee (KES)</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    required
                    value={courseModal.data.fee_kes}
                    onChange={(e) =>
                      setCourseModal({
                        ...courseModal,
                        data: { ...courseModal.data, fee_kes: Number(e.target.value) },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              {isAdmin && (
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Assigned Instructor</label>
                  <select
                    value={courseModal.data.instructor_id}
                    onChange={(e) =>
                      setCourseModal({
                        ...courseModal,
                        data: { ...courseModal.data, instructor_id: e.target.value },
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  >
                    <option value="">Unassigned</option>
                    {staffUsers.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.full_name} ({st.role})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Course Cover Image (JPG/PNG/WebP)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={courseModal.data.thumbnail_url || ''}
                    onChange={(e) =>
                      setCourseModal({
                        ...courseModal,
                        data: { ...courseModal.data, thumbnail_url: e.target.value },
                      })
                    }
                    placeholder="/uploads/covers/..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs"
                  />
                  <label className="shrink-0 cursor-pointer rounded-xl bg-[#0033CC] px-3 py-2 text-xs font-bold text-white hover:bg-[#0A369D]">
                    {uploading ? '...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadCourseCover(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Short Description</label>
                <textarea
                  rows={2}
                  required
                  value={courseModal.data.short_description}
                  onChange={(e) =>
                    setCourseModal({
                      ...courseModal,
                      data: { ...courseModal.data, short_description: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Learning Outcomes (one per line)
                </label>
                <textarea
                  rows={3}
                  value={courseModal.data.outcomesText}
                  onChange={(e) =>
                    setCourseModal({
                      ...courseModal,
                      data: { ...courseModal.data, outcomesText: e.target.value },
                    })
                  }
                  placeholder="Build responsive apps with React..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs"
                />
              </div>
              <div className="flex items-center justify-between pt-2 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1F51]">
                  <input
                    type="checkbox"
                    checked={courseModal.data.is_published}
                    onChange={(e) =>
                      setCourseModal({
                        ...courseModal,
                        data: { ...courseModal.data, is_published: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[#0033CC]"
                  />
                  Published on Storefront
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCourseModal(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                  >
                    Cancel
                  </button>
                  <button type="submit" className="btn-crimson px-5 py-2 text-xs font-extrabold uppercase">
                    {courseModal.mode === 'create' ? 'Create Course' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDIT MODULE                                                    */}
      {/* ===================================================================== */}
      {moduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <h3 className="font-display text-base font-extrabold uppercase">Edit Module</h3>
              <button type="button" onClick={() => setModuleModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveModuleEdit} className="space-y-4 p-6">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Module Title</label>
                <input
                  type="text"
                  required
                  value={moduleModal.title}
                  onChange={(e) => setModuleModal({ ...moduleModal, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Description</label>
                <textarea
                  rows={2}
                  value={moduleModal.description}
                  onChange={(e) => setModuleModal({ ...moduleModal, description: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Quiz Pass Score (%)
                </label>
                <input
                  type="number"
                  min={50}
                  max={100}
                  value={moduleModal.pass_score_percent}
                  onChange={(e) =>
                    setModuleModal({ ...moduleModal, pass_score_percent: Number(e.target.value) })
                  }
                  className="mt-1 w-32 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModuleModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-royal px-5 py-2 text-xs font-extrabold uppercase">
                  Save Module
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: EDIT LESSON                                                    */}
      {/* ===================================================================== */}
      {lessonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <h3 className="font-display text-base font-extrabold uppercase">Edit Lesson</h3>
              <button type="button" onClick={() => setLessonModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveLessonEdit} className="space-y-4 p-6">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Lesson Title</label>
                <input
                  type="text"
                  required
                  value={lessonModal.title}
                  onChange={(e) => setLessonModal({ ...lessonModal, title: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Type</label>
                  <select
                    value={lessonModal.content_type}
                    onChange={(e) => setLessonModal({ ...lessonModal, content_type: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="video">Video</option>
                    <option value="reading">Reading</option>
                    <option value="project">Project</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Duration (min)</label>
                  <input
                    type="number"
                    min={5}
                    value={lessonModal.duration_minutes}
                    onChange={(e) =>
                      setLessonModal({ ...lessonModal, duration_minutes: Number(e.target.value) })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Video Embed URL</label>
                <input
                  type="url"
                  value={lessonModal.video_url}
                  onChange={(e) => setLessonModal({ ...lessonModal, video_url: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Technical Reading Notes (Markdown)
                </label>
                <textarea
                  rows={6}
                  value={lessonModal.reading_markdown}
                  onChange={(e) => setLessonModal({ ...lessonModal, reading_markdown: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-xs"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1F51]">
                <input
                  type="checkbox"
                  checked={Boolean(lessonModal.is_free_preview)}
                  onChange={(e) => setLessonModal({ ...lessonModal, is_free_preview: e.target.checked })}
                  className="h-4 w-4 accent-[#0033CC]"
                />
                Allow Free Public Preview on Course Detail page
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLessonModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-royal px-5 py-2 text-xs font-extrabold uppercase">
                  Save Lesson
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CREATE / EDIT QUIZ QUESTION                                    */}
      {/* ===================================================================== */}
      {quizModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <div>
                <div className="text-[10px] font-extrabold uppercase text-[#FACC15]">
                  {quizModal.moduleTitle}
                </div>
                <h3 className="font-display text-base font-extrabold uppercase">
                  {quizModal.mode === 'create' ? 'Add MCQ Quiz Question' : 'Edit Quiz Question'}
                </h3>
              </div>
              <button type="button" onClick={() => setQuizModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveQuizQuestion} className="space-y-4 p-6">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Question</label>
                <textarea
                  rows={2}
                  required
                  value={quizModal.data.question_text}
                  onChange={(e) =>
                    setQuizModal({
                      ...quizModal,
                      data: { ...quizModal.data, question_text: e.target.value },
                    })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                  Answer Options (select radio for correct answer)
                </label>
                {quizModal.data.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correct_opt"
                      checked={Number(quizModal.data.correct_option_index) === idx}
                      onChange={() =>
                        setQuizModal({
                          ...quizModal,
                          data: { ...quizModal.data, correct_option_index: idx },
                        })
                      }
                      className="h-4 w-4 accent-[#0033CC]"
                    />
                    <input
                      type="text"
                      required={idx < 2}
                      value={opt}
                      onChange={(e) => {
                        const next = [...quizModal.data.options];
                        next[idx] = e.target.value;
                        setQuizModal({ ...quizModal, data: { ...quizModal.data, options: next } });
                      }}
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                ))}
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Explanation</label>
                <input
                  type="text"
                  value={quizModal.data.explanation}
                  onChange={(e) =>
                    setQuizModal({
                      ...quizModal,
                      data: { ...quizModal.data, explanation: e.target.value },
                    })
                  }
                  placeholder="Why this answer is correct..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setQuizModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-royal px-5 py-2 text-xs font-extrabold uppercase">
                  Save Question
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODAL: CREATE / EDIT USER                                             */}
      {/* ===================================================================== */}
      {userModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between bg-[#0033CC] px-6 py-4 text-white">
              <h3 className="font-display text-base font-extrabold uppercase">
                {userModal.mode === 'create' ? 'Create User Account' : 'Edit User Account'}
              </h3>
              <button type="button" onClick={() => setUserModal(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveUser} className="space-y-4 p-6">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Full Name</label>
                <input
                  type="text"
                  required
                  value={userModal.data.full_name}
                  onChange={(e) =>
                    setUserModal({ ...userModal, data: { ...userModal.data, full_name: e.target.value } })
                  }
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Email</label>
                  <input
                    type="email"
                    required
                    value={userModal.data.email}
                    onChange={(e) =>
                      setUserModal({ ...userModal, data: { ...userModal.data, email: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Phone</label>
                  <input
                    type="text"
                    value={userModal.data.phone}
                    onChange={(e) =>
                      setUserModal({ ...userModal, data: { ...userModal.data, phone: e.target.value } })
                    }
                    placeholder="2547XXXXXXXX"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Role</label>
                  <select
                    value={userModal.data.role}
                    onChange={(e) =>
                      setUserModal({ ...userModal, data: { ...userModal.data, role: e.target.value } })
                    }
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
                  >
                    <option value="student">Student</option>
                    <option value="instructor">Instructor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                    {userModal.mode === 'create' ? 'Initial Password' : 'Reset Password (Optional)'}
                  </label>
                  <input
                    type="password"
                    required={userModal.mode === 'create'}
                    minLength={userModal.mode === 'create' ? 8 : undefined}
                    value={userModal.data.password}
                    onChange={(e) =>
                      setUserModal({ ...userModal, data: { ...userModal.data, password: e.target.value } })
                    }
                    placeholder={userModal.mode === 'create' ? 'Min 8 chars' : 'Leave blank to keep'}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                  />
                </div>
              </div>
              {userModal.mode === 'edit' && (
                <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1F51]">
                  <input
                    type="checkbox"
                    checked={userModal.data.is_active}
                    onChange={(e) =>
                      setUserModal({
                        ...userModal,
                        data: { ...userModal.data, is_active: e.target.checked },
                      })
                    }
                    className="h-4 w-4 accent-[#0033CC]"
                  />
                  Account Active (uncheck to suspend login)
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setUserModal(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-crimson px-5 py-2 text-xs font-extrabold uppercase">
                  {userModal.mode === 'create' ? 'Create User' : 'Save User'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* REUSABLE CONFIRMATION DIALOG FOR DESTRUCTIVE ACTIONS                  */}
      {/* ===================================================================== */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="bg-[#D32F2F] px-6 py-4 text-white">
              <h3 className="font-display text-base font-extrabold uppercase">{confirmDialog.title}</h3>
            </div>
            <div className="p-6">
              <p className="text-sm leading-relaxed text-slate-700">{confirmDialog.message}</p>
              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmDialog(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const fn = confirmDialog.onConfirm;
                    setConfirmDialog(null);
                    await fn();
                  }}
                  className="btn-crimson px-5 py-2 text-xs font-extrabold uppercase"
                >
                  Confirm Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
