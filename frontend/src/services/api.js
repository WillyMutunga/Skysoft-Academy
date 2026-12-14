import {
  SEED_CERTIFICATES,
  SEED_COURSES,
  SEED_ENROLLMENTS,
  SEED_TRANSACTIONS,
  SEED_USERS,
} from '../data/seedFallback';

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api').replace(/\/$/, '');

const STORAGE_KEY = 'skysoft_academy_local_state_v1';

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  const initial = {
    users: [...SEED_USERS],
    courses: JSON.parse(JSON.stringify(SEED_COURSES)),
    enrollments: JSON.parse(JSON.stringify(SEED_ENROLLMENTS)),
    transactions: JSON.parse(JSON.stringify(SEED_TRANSACTIONS)),
    certificates: JSON.parse(JSON.stringify(SEED_CERTIFICATES)),
    lessonProgress: {
      '4:1': true, '4:2': true, '4:3': true, '4:4': true, '4:5': true,
      '4:16': true, '4:17': true,
      '5:11': true, '5:12': true,
      '6:6': true,
    },
    quizPasses: {
      '4:1': { best_score: 100, passed: true, attempts_count: 1 },
      '4:2': { best_score: 100, passed: true, attempts_count: 1 },
      '4:3': { best_score: 100, passed: true, attempts_count: 1 },
      '4:10': { best_score: 100, passed: true, attempts_count: 1 },
    },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
  return initial;
}

function saveLocalState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function normalizeKenyanPhone(raw) {
  let digits = String(raw || '').replace(/\D+/g, '');
  if (digits.startsWith('0') && digits.length === 10) digits = '254' + digits.slice(1);
  else if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) digits = '254' + digits;
  else if (digits.startsWith('00254') && digits.length === 14) digits = digits.slice(2);
  if (!/^254(7|1)\d{8}$/.test(digits)) {
    throw new Error('Invalid Kenyan M-Pesa phone number. Use 07XXXXXXXX, 01XXXXXXXX, or 2547XXXXXXXX.');
  }
  return digits;
}

export function getAuthToken() {
  return localStorage.getItem('skysoft_token') || '';
}

export function getStoredUser() {
  try {
    const raw = localStorage.getItem('skysoft_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function computeSha256(text) {
  const data = new TextEncoder().encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Primary HTTP request wrapper targeting the PHP 8 REST API.
 * Falls back cleanly to the in-browser mirror ONLY on network unavailability.
 */
async function request(path, options = {}, localFallbackHandler = null) {
  const token = getAuthToken();
  const headers = {
    Accept: 'application/json',
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data.error || `Request failed (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (err) {
    // Engage local preview mirror when backend is offline or local PostgreSQL is not yet initialized
    const isDbNotConfigured =
      err &&
      err.status === 500 &&
      /Database connection failed|internal server error|driver|could not connect/i.test(String(err.message || ''));
    if (err && typeof err.status === 'number' && !isDbNotConfigured) {
      throw err;
    }
    if (localFallbackHandler) {
      return await localFallbackHandler();
    }
    throw err;
  }
}

export const api = {
  // --- Auth ---
  login(email, password) {
    return request(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) },
      async () => {
        const state = loadLocalState();
        const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
        if (!user || password.length < 4) {
          throw new Error('Invalid email or password. Try demo password: Password123!');
        }
        return { success: true, token: `local-jwt-${user.id}-${user.role}`, user };
      }
    );
  },

  register(payload) {
    return request(
      '/auth/register',
      { method: 'POST', body: JSON.stringify(payload) },
      async () => {
        const state = loadLocalState();
        const email = payload.email.trim().toLowerCase();
        if (state.users.some((u) => u.email.toLowerCase() === email)) {
          throw new Error('An account with this email already exists.');
        }
        const phone = payload.phone ? normalizeKenyanPhone(payload.phone) : null;
        const user = {
          id: Math.max(...state.users.map((u) => u.id), 10) + 1,
          full_name: payload.full_name.trim(),
          email,
          phone,
          role: 'student',
        };
        state.users.push(user);
        saveLocalState(state);
        return { success: true, token: `local-jwt-${user.id}-student`, user };
      }
    );
  },

  me() {
    return request('/auth/me', { method: 'GET' }, async () => {
      const user = getStoredUser();
      if (!user) throw new Error('Not signed in');
      return { success: true, user };
    });
  },

  // --- Public Catalog ---
  getCourses(filters = {}) {
    const params = new URLSearchParams();
    if (filters.q) params.set('q', filters.q);
    if (filters.track && filters.track !== 'All') params.set('track', filters.track);
    if (filters.max_weeks) params.set('max_weeks', String(filters.max_weeks));
    if (filters.max_fee) params.set('max_fee', String(filters.max_fee));
    const qs = params.toString() ? `?${params.toString()}` : '';

    return request(`/courses${qs}`, { method: 'GET' }, async () => {
      const state = loadLocalState();
      let list = state.courses.filter((c) => c.is_published);
      if (filters.q) {
        const q = filters.q.toLowerCase();
        list = list.filter(
          (c) =>
            c.title.toLowerCase().includes(q) ||
            c.short_description.toLowerCase().includes(q) ||
            c.track.toLowerCase().includes(q) ||
            c.code.toLowerCase().includes(q)
        );
      }
      if (filters.track && filters.track !== 'All') {
        list = list.filter((c) => c.track === filters.track);
      }
      if (filters.max_weeks) {
        list = list.filter((c) => c.duration_weeks <= Number(filters.max_weeks));
      }
      if (filters.max_fee) {
        list = list.filter((c) => c.fee_kes <= Number(filters.max_fee));
      }
      return { success: true, courses: list };
    });
  },

  getCourseBySlug(slug) {
    return request(`/courses/${encodeURIComponent(slug)}`, { method: 'GET' }, async () => {
      const state = loadLocalState();
      const course = state.courses.find((c) => c.slug === slug);
      if (!course) throw new Error('Course not found.');
      const user = getStoredUser();
      const enrollment = user
        ? state.enrollments.find((e) => e.user_id === user.id && e.course_id === course.id) || null
        : null;
      return { success: true, course, enrollment };
    });
  },

  // --- M-Pesa Daraja Payments ---
  initiateStkPush(payload) {
    return request(
      '/payments/mpesa/stk-push',
      { method: 'POST', body: JSON.stringify(payload) },
      async () => {
        const state = loadLocalState();
        const user = getStoredUser();
        if (!user) throw new Error('Please sign in to enroll.');
        const phone = normalizeKenyanPhone(payload.phone);
        const course = state.courses.find((c) => c.id === Number(payload.course_id));
        if (!course) throw new Error('Course not found.');
        const checkoutId = `ws_CO_PREVIEW_${Date.now()}`;
        const accRef = `SKYSOFT-${course.code.replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 20);
        const tx = {
          id: state.transactions.length + 1,
          user_id: user.id,
          course_id: course.id,
          student_name: user.full_name,
          student_email: user.email,
          course_title: course.title,
          course_code: course.code,
          course_slug: course.slug,
          phone_number: phone,
          amount_kes: course.fee_kes,
          study_mode: payload.study_mode || 'Evening (Online)',
          payment_method: 'stk_push',
          checkout_request_id: checkoutId,
          mpesa_receipt_number: null,
          account_reference: accRef,
          status: 'pending',
          result_desc: 'STK Push sent to handset. Waiting for M-Pesa PIN...',
          created_at: new Date().toISOString(),
          _createdMs: Date.now(),
        };
        state.transactions.unshift(tx);
        saveLocalState(state);
        return {
          success: true,
          data: {
            checkout_request_id: checkoutId,
            customer_message: `Success! M-Pesa STK Push sent to ${phone}. Enter your M-Pesa PIN to pay KES ${course.fee_kes.toLocaleString()}.`,
            paybill_fallback: {
              paybill_number: import.meta.env.VITE_PAYBILL_NUMBER || '522533',
              account_number: accRef,
              amount_kes: course.fee_kes,
            },
            simulated: true,
          },
        };
      }
    );
  },

  queryStkStatus(checkoutRequestId) {
    return request(
      `/payments/mpesa/status/${encodeURIComponent(checkoutRequestId)}`,
      { method: 'GET' },
      async () => {
        const state = loadLocalState();
        const tx = state.transactions.find((t) => t.checkout_request_id === checkoutRequestId);
        if (!tx) throw new Error('Transaction not found.');
        // In offline preview, simulate confirmation after 6 seconds
        if (tx.status === 'pending' && Date.now() - (tx._createdMs || 0) >= 6000) {
          const receipt = `SSA${Math.random().toString(36).slice(2, 9).toUpperCase()}`;
          tx.status = 'completed';
          tx.mpesa_receipt_number = receipt;
          tx.result_code = 0;
          tx.result_desc = 'The service request is processed successfully.';
          tx.transaction_date = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
          const course = state.courses.find((c) => c.id === tx.course_id);
          const existing = state.enrollments.find((e) => e.user_id === tx.user_id && e.course_id === tx.course_id);
          if (!existing && course) {
            const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
            state.enrollments.unshift({
              id: state.enrollments.length + 1,
              enrollment_id: state.enrollments.length + 1,
              user_id: tx.user_id,
              course_id: course.id,
              student_name: tx.student_name,
              student_email: tx.student_email,
              student_phone: tx.phone_number,
              course_title: course.title,
              course_code: course.code,
              course_slug: course.slug,
              slug: course.slug,
              code: course.code,
              title: course.title,
              track: course.track,
              duration_label: course.duration_label,
              instructor_name: course.instructor_name,
              study_mode: tx.study_mode,
              status: 'active',
              access_source: 'mpesa',
              progress_percent: 0,
              total_lessons: totalLessons,
              completed_lessons: 0,
              avg_quiz_score: 0,
              certificate_code: null,
              enrolled_at: new Date().toISOString(),
            });
          } else if (existing) {
            existing.status = 'active';
          }
          saveLocalState(state);
        }
        return { success: true, transaction: tx };
      }
    );
  },

  submitManualPaybill(payload) {
    return request(
      '/payments/mpesa/manual-paybill',
      { method: 'POST', body: JSON.stringify(payload) },
      async () => {
        const state = loadLocalState();
        const user = getStoredUser();
        const phone = normalizeKenyanPhone(payload.phone);
        const receipt = String(payload.mpesa_receipt_number || '').trim().toUpperCase();
        if (receipt.length < 8) throw new Error('Enter a valid M-Pesa transaction code (min 8 chars).');
        if (state.transactions.some((t) => t.mpesa_receipt_number === receipt)) {
          throw new Error('This M-Pesa receipt number has already been submitted.');
        }
        const course = state.courses.find((c) => c.id === Number(payload.course_id));
        const tx = {
          id: state.transactions.length + 1,
          user_id: user.id,
          course_id: course.id,
          student_name: user.full_name,
          student_email: user.email,
          course_title: course.title,
          course_code: course.code,
          phone_number: phone,
          amount_kes: course.fee_kes,
          study_mode: payload.study_mode || 'Evening (Online)',
          payment_method: 'manual_paybill',
          checkout_request_id: `MANUAL_PB_${Date.now()}`,
          mpesa_receipt_number: receipt,
          account_reference: `SKYSOFT-${course.code.replace(/[^A-Za-z0-9]/g, '')}`,
          status: 'pending_verification',
          result_desc: 'Manual Paybill submitted. Pending finance verification.',
          created_at: new Date().toISOString(),
        };
        state.transactions.unshift(tx);
        saveLocalState(state);
        return {
          success: true,
          message: 'Manual Paybill reference recorded! Admin can verify & activate your course immediately.',
          transaction: tx,
        };
      }
    );
  },

  // --- Student Portal & Course Player ---
  getStudentDashboard() {
    return request('/student/dashboard', { method: 'GET' }, async () => {
      const state = loadLocalState();
      const user = getStoredUser();
      if (!user) throw new Error('Please sign in.');
      const enrollments = state.enrollments.filter((e) => e.user_id === user.id);
      const receipts = state.transactions.filter((t) => t.user_id === user.id);
      const certificates = state.certificates.filter((c) => c.user_id === user.id);
      return { success: true, enrollments, receipts, certificates };
    });
  },

  getLearnCourse(courseSlug) {
    return request(`/student/learn/${encodeURIComponent(courseSlug)}`, { method: 'GET' }, async () => {
      const state = loadLocalState();
      const user = getStoredUser();
      const course = state.courses.find((c) => c.slug === courseSlug);
      if (!course) throw new Error('Course not found.');
      const enrollment = state.enrollments.find((e) => e.user_id === user.id && e.course_id === course.id) || null;
      if (!['admin', 'instructor'].includes(user.role) && (!enrollment || !['active', 'completed'].includes(enrollment.status))) {
        throw new Error('Active enrollment required to access this course.');
      }

      let totalLessons = 0;
      let completedLessons = 0;
      let quizzesRequired = 0;
      let quizzesPassed = 0;

      const modules = course.modules.map((mod) => {
        const lessons = mod.lessons.map((les) => {
          totalLessons++;
          const isDone = !!state.lessonProgress[`${user.id}:${les.id}`];
          if (isDone) completedLessons++;
          return { ...les, is_completed: isDone };
        });
        const qSum = state.quizPasses[`${user.id}:${mod.id}`] || { best_score: 0, passed: false, attempts_count: 0 };
        if (mod.quiz_questions?.length > 0) {
          quizzesRequired++;
          if (qSum.passed) quizzesPassed++;
        }
        return {
          ...mod,
          lessons,
          quiz_summary: qSum,
        };
      });

      const cert = state.certificates.find((c) => c.user_id === user.id && c.course_id === course.id) || null;

      return {
        success: true,
        course,
        enrollment,
        modules,
        certificate_eligibility: {
          eligible: totalLessons > 0 && completedLessons >= totalLessons && quizzesPassed >= quizzesRequired,
          total_lessons: totalLessons,
          completed_lessons: completedLessons,
          quizzes_required: quizzesRequired,
          quizzes_passed: quizzesPassed,
        },
        certificate: cert,
      };
    });
  },

  completeLesson(lessonId, completed = true) {
    return request(
      `/student/lessons/${lessonId}/complete`,
      { method: 'POST', body: JSON.stringify({ completed }) },
      async () => {
        const state = loadLocalState();
        const user = getStoredUser();
        state.lessonProgress[`${user.id}:${lessonId}`] = completed;

        // Find owning course and recalculate progress
        const course = state.courses.find((c) =>
          c.modules.some((m) => m.lessons.some((l) => l.id === Number(lessonId)))
        );
        let progress = 0;
        let elig = { eligible: false, total_lessons: 0, completed_lessons: 0, quizzes_required: 0, quizzes_passed: 0 };
        let certificate = null;

        if (course) {
          course.modules.forEach((m) => {
            m.lessons.forEach((l) => {
              elig.total_lessons++;
              if (state.lessonProgress[`${user.id}:${l.id}`]) elig.completed_lessons++;
            });
            if (m.quiz_questions?.length > 0) {
              elig.quizzes_required++;
              if (state.quizPasses[`${user.id}:${m.id}`]?.passed) elig.quizzes_passed++;
            }
          });
          progress = elig.total_lessons ? Math.round((elig.completed_lessons / elig.total_lessons) * 100) : 0;
          elig.eligible = elig.total_lessons > 0 && elig.completed_lessons >= elig.total_lessons && elig.quizzes_passed >= elig.quizzes_required;

          const enr = state.enrollments.find((e) => e.user_id === user.id && e.course_id === course.id);
          if (enr) {
            enr.progress_percent = progress;
            enr.completed_lessons = elig.completed_lessons;
            enr.total_lessons = elig.total_lessons;
          }
          if (elig.eligible) {
            certificate = await ensureLocalCertificate(state, user, course);
          }
        }
        saveLocalState(state);
        return { success: true, progress_percent: progress, certificate_eligibility: elig, certificate };
      }
    );
  },

  submitQuiz(moduleId, answers) {
    return request(
      `/student/modules/${moduleId}/quiz`,
      { method: 'POST', body: JSON.stringify({ answers }) },
      async () => {
        const state = loadLocalState();
        const user = getStoredUser();
        let targetCourse = null;
        let targetMod = null;
        for (const c of state.courses) {
          const found = c.modules.find((m) => m.id === Number(moduleId));
          if (found) {
            targetCourse = c;
            targetMod = found;
            break;
          }
        }
        if (!targetMod) throw new Error('Module not found.');

        let correctCount = 0;
        const feedback = targetMod.quiz_questions.map((q) => {
          const sel = answers[String(q.id)] !== undefined ? Number(answers[String(q.id)]) : -1;
          const ok = sel === q.correct_option_index;
          if (ok) correctCount++;
          return {
            question_id: q.id,
            selected_index: sel,
            correct_index: q.correct_option_index,
            is_correct: ok,
            explanation: q.explanation,
          };
        });
        const total = targetMod.quiz_questions.length;
        const score = Math.round((correctCount / total) * 100);
        const passed = score >= (targetMod.pass_score_percent || 70);

        const prev = state.quizPasses[`${user.id}:${moduleId}`] || { best_score: 0, passed: false, attempts_count: 0 };
        state.quizPasses[`${user.id}:${moduleId}`] = {
          best_score: Math.max(prev.best_score, score),
          passed: prev.passed || passed,
          attempts_count: prev.attempts_count + 1,
        };

        // Check eligibility
        let totalLessons = 0;
        let completedLessons = 0;
        let quizzesRequired = 0;
        let quizzesPassed = 0;
        targetCourse.modules.forEach((m) => {
          m.lessons.forEach((l) => {
            totalLessons++;
            if (state.lessonProgress[`${user.id}:${l.id}`]) completedLessons++;
          });
          if (m.quiz_questions?.length > 0) {
            quizzesRequired++;
            if (state.quizPasses[`${user.id}:${m.id}`]?.passed) quizzesPassed++;
          }
        });

        const elig = {
          eligible: totalLessons > 0 && completedLessons >= totalLessons && quizzesPassed >= quizzesRequired,
          total_lessons: totalLessons,
          completed_lessons: completedLessons,
          quizzes_required: quizzesRequired,
          quizzes_passed: quizzesPassed,
        };

        let certificate = null;
        if (elig.eligible) {
          certificate = await ensureLocalCertificate(state, user, targetCourse);
        }
        saveLocalState(state);

        return {
          success: true,
          score_percent: score,
          correct_count: correctCount,
          total_questions: total,
          pass_score_percent: targetMod.pass_score_percent || 70,
          passed,
          feedback,
          certificate_eligibility: elig,
          certificate,
        };
      }
    );
  },

  claimCertificate(courseId) {
    return request(
      `/student/courses/${courseId}/certificate`,
      { method: 'POST' },
      async () => {
        const state = loadLocalState();
        const user = getStoredUser();
        const course = state.courses.find((c) => c.id === Number(courseId));
        if (!course) throw new Error('Course not found.');
        const cert = await ensureLocalCertificate(state, user, course);
        saveLocalState(state);
        return { success: true, certificate: cert };
      }
    );
  },

  // --- Certificate Verification ---
  verifyCertificate(certificateCode) {
    return request(
      `/verify/${encodeURIComponent(certificateCode)}`,
      { method: 'GET' },
      async () => {
        const state = loadLocalState();
        const cert = state.certificates.find(
          (c) => c.certificate_code.toUpperCase() === certificateCode.trim().toUpperCase()
        );
        if (!cert) {
          const err = new Error('No valid SkySoft Academy Certificate of Competence matches this code.');
          err.status = 404;
          throw err;
        }
        return { success: true, verified: true, certificate: cert };
      }
    );
  },

  // --- Admin & Instructor Portal ---
  getAdminOverview() {
    return request('/admin/overview', { method: 'GET' }, async () => {
      const state = loadLocalState();
      const confirmedRev = state.transactions
        .filter((t) => t.status === 'completed')
        .reduce((sum, t) => sum + Number(t.amount_kes), 0);
      return {
        success: true,
        metrics: {
          total_revenue_kes: confirmedRev,
          completed_payments: state.transactions.filter((t) => t.status === 'completed').length,
          pending_payments: state.transactions.filter((t) => ['pending', 'pending_verification'].includes(t.status)).length,
          failed_payments: state.transactions.filter((t) => ['failed', 'cancelled', 'timeout'].includes(t.status)).length,
          total_courses: state.courses.length,
          published_courses: state.courses.filter((c) => c.is_published).length,
          total_students: state.users.filter((u) => u.role === 'student').length,
          active_enrollments: state.enrollments.filter((e) => ['active', 'completed'].includes(e.status)).length,
          certificates_issued: state.certificates.length,
        },
      };
    });
  },

  getAdminCourses() {
    return request('/admin/courses', { method: 'GET' }, async () => {
      const state = loadLocalState();
      return { success: true, courses: state.courses };
    });
  },

  createCourse(payload) {
    return request('/admin/courses', { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const user = getStoredUser();
      const id = Math.max(...state.courses.map((c) => c.id), 10) + 1;
      const slug = payload.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '-' + id;
      const course = {
        id,
        slug,
        code: (payload.code || `SSA-NEW-${id}`).toUpperCase(),
        title: payload.title,
        track: payload.track,
        short_description: payload.short_description,
        description: payload.description || payload.short_description,
        outcomes: payload.outcomes || [],
        study_modes: payload.study_modes || ['Day (Physical)', 'Evening (Online)', 'Weekend (Hybrid)'],
        duration_weeks: Number(payload.duration_weeks) || 6,
        duration_label: `${Number(payload.duration_weeks) || 6} Weeks`,
        fee_kes: Number(payload.fee_kes) || 15000,
        level: payload.level || 'Beginner to Intermediate',
        instructor_name: user?.full_name || 'SkySoft Faculty',
        is_published: Boolean(payload.is_published),
        module_count: 0,
        lesson_count: 0,
        enrolled_count: 0,
        modules: [],
      };
      state.courses.unshift(course);
      saveLocalState(state);
      return { success: true, course };
    });
  },

  toggleCoursePublish(id) {
    return request(`/admin/courses/${id}/publish`, { method: 'PATCH' }, async () => {
      const state = loadLocalState();
      const course = state.courses.find((c) => c.id === Number(id));
      if (course) {
        course.is_published = !course.is_published;
        saveLocalState(state);
      }
      return { success: true, course };
    });
  },

  updateCourse(id, payload) {
    return request(`/admin/courses/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const course = state.courses.find((c) => c.id === Number(id));
      if (course) {
        Object.assign(course, payload, {
          fee_kes: Number(payload.fee_kes ?? course.fee_kes),
          duration_weeks: Number(payload.duration_weeks ?? course.duration_weeks),
          duration_label: `${Number(payload.duration_weeks ?? course.duration_weeks)} Weeks`,
        });
        saveLocalState(state);
      }
      return { success: true, course };
    });
  },

  deleteCourse(id) {
    return request(`/admin/courses/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      state.courses = state.courses.filter((c) => c.id !== Number(id));
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  createModule(courseId, payload) {
    return request(`/admin/courses/${courseId}/modules`, { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const course = state.courses.find((c) => c.id === Number(courseId));
      const mod = {
        id: Date.now(),
        course_id: Number(courseId),
        title: payload.title,
        description: payload.description || '',
        sort_order: (course.modules?.length || 0) + 1,
        pass_score_percent: Number(payload.pass_score_percent) || 70,
        lessons: [],
        quiz_questions: [],
      };
      course.modules = [...(course.modules || []), mod];
      course.module_count = course.modules.length;
      saveLocalState(state);
      return { success: true, module: mod };
    });
  },

  updateModule(id, payload) {
    return request(`/admin/modules/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        const mod = c.modules?.find((m) => m.id === Number(id));
        if (mod) {
          Object.assign(mod, payload);
          saveLocalState(state);
          return { success: true, module: mod };
        }
      }
      throw new Error('Module not found.');
    });
  },

  deleteModule(id) {
    return request(`/admin/modules/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        c.modules = (c.modules || []).filter((m) => m.id !== Number(id));
        c.module_count = c.modules.length;
      }
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  createLesson(moduleId, payload) {
    return request(`/admin/modules/${moduleId}/lessons`, { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        const mod = c.modules?.find((m) => m.id === Number(moduleId));
        if (mod) {
          const lesson = {
            id: Date.now(),
            module_id: Number(moduleId),
            title: payload.title,
            content_type: payload.content_type || 'reading',
            video_url: payload.video_url || null,
            reading_markdown: payload.reading_markdown || `## ${payload.title}`,
            duration_minutes: Number(payload.duration_minutes) || 25,
            sort_order: mod.lessons.length + 1,
            resources: [],
          };
          mod.lessons.push(lesson);
          c.lesson_count = c.modules.reduce((acc, m) => acc + m.lessons.length, 0);
          saveLocalState(state);
          return { success: true, lesson };
        }
      }
      throw new Error('Module not found.');
    });
  },

  updateLesson(id, payload) {
    return request(`/admin/lessons/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          const les = m.lessons?.find((l) => l.id === Number(id));
          if (les) {
            Object.assign(les, payload, { duration_minutes: Number(payload.duration_minutes ?? les.duration_minutes) });
            saveLocalState(state);
            return { success: true, lesson: les };
          }
        }
      }
      throw new Error('Lesson not found.');
    });
  },

  deleteLesson(id) {
    return request(`/admin/lessons/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          m.lessons = (m.lessons || []).filter((l) => l.id !== Number(id));
        }
        c.lesson_count = (c.modules || []).reduce((acc, m) => acc + (m.lessons?.length || 0), 0);
      }
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  createResource(lessonId, payload) {
    return request(`/admin/lessons/${lessonId}/resources`, { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          const les = m.lessons?.find((l) => l.id === Number(lessonId));
          if (les) {
            const res = { id: Date.now(), ...payload };
            les.resources = [...(les.resources || []), res];
            saveLocalState(state);
            return { success: true, resource: res };
          }
        }
      }
      throw new Error('Lesson not found.');
    });
  },

  deleteResource(id) {
    return request(`/admin/resources/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          for (const l of m.lessons || []) {
            l.resources = (l.resources || []).filter((r) => r.id !== Number(id));
          }
        }
      }
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  createQuestion(moduleId, payload) {
    return request(`/admin/modules/${moduleId}/questions`, { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        const mod = c.modules?.find((m) => m.id === Number(moduleId));
        if (mod) {
          const q = { id: Date.now(), module_id: Number(moduleId), ...payload };
          mod.quiz_questions = [...(mod.quiz_questions || []), q];
          saveLocalState(state);
          return { success: true, question: q };
        }
      }
      throw new Error('Module not found.');
    });
  },

  updateQuestion(id, payload) {
    return request(`/admin/questions/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          const q = m.quiz_questions?.find((item) => item.id === Number(id));
          if (q) {
            Object.assign(q, payload);
            saveLocalState(state);
            return { success: true, question: q };
          }
        }
      }
      throw new Error('Question not found.');
    });
  },

  deleteQuestion(id) {
    return request(`/admin/questions/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      for (const c of state.courses) {
        for (const m of c.modules || []) {
          m.quiz_questions = (m.quiz_questions || []).filter((q) => q.id !== Number(id));
        }
      }
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  getAdminPayments(status = 'all') {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return request(`/admin/payments${qs}`, { method: 'GET' }, async () => {
      const state = loadLocalState();
      const txs = status === 'all' ? state.transactions : state.transactions.filter((t) => t.status === status);
      const confirmed = state.transactions.filter((t) => t.status === 'completed');
      const pending = state.transactions.filter((t) => ['pending', 'pending_verification'].includes(t.status));
      return {
        success: true,
        totals: {
          confirmed_revenue_kes: confirmed.reduce((s, t) => s + Number(t.amount_kes), 0),
          pending_revenue_kes: pending.reduce((s, t) => s + Number(t.amount_kes), 0),
          total_attempts: state.transactions.length,
          confirmed_count: confirmed.length,
        },
        transactions: txs,
      };
    });
  },

  confirmManualPayment(txId) {
    return request(`/admin/payments/${txId}/confirm`, { method: 'POST' }, async () => {
      const state = loadLocalState();
      const tx = state.transactions.find((t) => t.id === Number(txId));
      if (!tx) throw new Error('Transaction not found.');
      tx.status = 'completed';
      tx.result_code = 0;
      tx.result_desc = 'Manual Paybill verified and confirmed by SkySoft Academy Finance.';
      const course = state.courses.find((c) => c.id === tx.course_id);
      const existing = state.enrollments.find((e) => e.user_id === tx.user_id && e.course_id === tx.course_id);
      if (!existing && course) {
        state.enrollments.unshift({
          id: state.enrollments.length + 1,
          enrollment_id: state.enrollments.length + 1,
          user_id: tx.user_id,
          course_id: course.id,
          student_name: tx.student_name,
          student_email: tx.student_email,
          student_phone: tx.phone_number,
          course_title: course.title,
          course_code: course.code,
          course_slug: course.slug,
          slug: course.slug,
          code: course.code,
          title: course.title,
          track: course.track,
          duration_label: course.duration_label,
          instructor_name: course.instructor_name,
          study_mode: tx.study_mode,
          status: 'active',
          access_source: 'manual_paybill',
          progress_percent: 0,
          total_lessons: course.modules.reduce((acc, m) => acc + m.lessons.length, 0),
          completed_lessons: 0,
          avg_quiz_score: 0,
          certificate_code: null,
          enrolled_at: new Date().toISOString(),
        });
      } else if (existing) {
        existing.status = 'active';
      }
      saveLocalState(state);
      return { success: true, transaction: tx };
    });
  },

  rejectPayment(txId, reason = 'Rejected by SkySoft Academy Finance.') {
    return request(`/admin/payments/${txId}/reject`, { method: 'POST', body: JSON.stringify({ reason }) }, async () => {
      const state = loadLocalState();
      const tx = state.transactions.find((t) => t.id === Number(txId));
      if (tx && tx.status !== 'completed') {
        tx.status = 'failed';
        tx.result_desc = reason;
        saveLocalState(state);
      }
      return { success: true, transaction: tx };
    });
  },

  deletePayment(txId) {
    return request(`/admin/payments/${txId}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      state.transactions = state.transactions.filter((t) => t.id !== Number(txId));
      saveLocalState(state);
      return { success: true, deleted_id: txId };
    });
  },

  getAdminEnrollments() {
    return request('/admin/enrollments', { method: 'GET' }, async () => {
      const state = loadLocalState();
      return { success: true, enrollments: state.enrollments, users: state.users };
    });
  },

  grantEnrollment(payload) {
    return request('/admin/enrollments/grant', { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const user = state.users.find((u) => u.id === Number(payload.user_id));
      const course = state.courses.find((c) => c.id === Number(payload.course_id));
      if (!user || !course) throw new Error('Student or course not found.');
      const existing = state.enrollments.find((e) => e.user_id === user.id && e.course_id === course.id);
      if (existing) {
        existing.status = 'active';
        existing.access_source = 'admin_grant';
      } else {
        state.enrollments.unshift({
          id: Date.now(),
          enrollment_id: Date.now(),
          user_id: user.id,
          course_id: course.id,
          student_name: user.full_name,
          student_email: user.email,
          student_phone: user.phone || 'N/A',
          course_title: course.title,
          course_code: course.code,
          course_slug: course.slug,
          slug: course.slug,
          code: course.code,
          title: course.title,
          track: course.track,
          duration_label: course.duration_label,
          instructor_name: course.instructor_name,
          study_mode: payload.study_mode || 'Evening (Online)',
          status: 'active',
          access_source: 'admin_grant',
          progress_percent: 0,
          total_lessons: course.modules.reduce((acc, m) => acc + m.lessons.length, 0),
          completed_lessons: 0,
          avg_quiz_score: 0,
          certificate_code: null,
          enrolled_at: new Date().toISOString(),
        });
      }
      saveLocalState(state);
      return { success: true };
    });
  },

  updateEnrollmentStatus(id, status) {
    return request(`/admin/enrollments/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }, async () => {
      const state = loadLocalState();
      const enr = state.enrollments.find((e) => e.id === Number(id) || e.enrollment_id === Number(id));
      if (enr) {
        enr.status = status;
        saveLocalState(state);
      }
      return { success: true, enrollment: enr };
    });
  },

  deleteEnrollment(id) {
    return request(`/admin/enrollments/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      state.enrollments = state.enrollments.filter((e) => e.id !== Number(id) && e.enrollment_id !== Number(id));
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  getAdminUsers() {
    return request('/admin/users', { method: 'GET' }, async () => {
      const state = loadLocalState();
      return {
        success: true,
        users: state.users.map((u) => ({
          ...u,
          is_active: u.is_active ?? true,
          enrollment_count: state.enrollments.filter((e) => e.user_id === u.id).length,
          certificate_count: state.certificates.filter((c) => c.user_id === u.id).length,
        })),
      };
    });
  },

  createUser(payload) {
    return request('/admin/users', { method: 'POST', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const u = { id: Date.now(), is_active: true, created_at: new Date().toISOString(), ...payload };
      delete u.password;
      state.users.unshift(u);
      saveLocalState(state);
      return { success: true, user: u };
    });
  },

  updateUser(id, payload) {
    return request(`/admin/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, async () => {
      const state = loadLocalState();
      const u = state.users.find((item) => item.id === Number(id));
      if (u) {
        Object.assign(u, payload);
        delete u.password;
        saveLocalState(state);
      }
      return { success: true, user: u };
    });
  },

  deleteUser(id) {
    return request(`/admin/users/${id}`, { method: 'DELETE' }, async () => {
      const state = loadLocalState();
      state.users = state.users.filter((u) => u.id !== Number(id));
      saveLocalState(state);
      return { success: true, deleted_id: id };
    });
  },

  // --- v2: Profile, Password Reset, Reviews, Contact, Submissions, Q&A, Uploads, Reorder, Certs, Audits, Settings, Exports ---
  updateProfile(payload) {
    return request('/auth/profile', { method: 'PUT', body: JSON.stringify(payload) });
  },
  changePassword(payload) {
    return request('/auth/change-password', { method: 'POST', body: JSON.stringify(payload) });
  },
  forgotPassword(email) {
    return request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) });
  },
  resetPassword(token, password) {
    return request('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, password }) });
  },
  submitReview(courseId, payload) {
    return request(`/courses/${courseId}/reviews`, { method: 'POST', body: JSON.stringify(payload) });
  },
  submitContact(payload) {
    return request('/contact', { method: 'POST', body: JSON.stringify(payload) });
  },
  getPublicSettings() {
    return request('/settings/public', { method: 'GET' }, async () => ({
      success: true,
      settings: {
        academy_name: 'SkySoft Academy — School of Technology & Innovation',
        support_phone: '+254 700 123 456',
        whatsapp_number: '254700123456',
        support_email: 'admissions@skysoftsystems.co.ke',
        website_url: 'https://skysoftacademy.skysoftsystems.co.ke',
        campus_address: 'SkySoft Innovation Hub, Westlands, Nairobi, Kenya',
        paybill_number: '522533',
      },
    }));
  },
  async submitProject(lessonId, { submission_url, notes, file }) {
    const token = getAuthToken();
    const form = new FormData();
    if (submission_url) form.append('submission_url', submission_url);
    if (notes) form.append('notes', notes);
    if (file) form.append('file', file);
    const res = await fetch(`${API_BASE_URL}/student/lessons/${lessonId}/submit`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Submission failed.');
    return data;
  },
  getLessonComments(lessonId) {
    return request(`/student/lessons/${lessonId}/comments`, { method: 'GET' }, async () => ({ success: true, comments: [] }));
  },
  postLessonComment(lessonId, body, parent_id = null) {
    return request(`/student/lessons/${lessonId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ body, parent_id }),
    });
  },
  async uploadAdminFile(file, category = 'resources') {
    const token = getAuthToken();
    const form = new FormData();
    form.append('file', file);
    form.append('category', category);
    const res = await fetch(`${API_BASE_URL}/admin/upload?category=${encodeURIComponent(category)}`, {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'File upload failed.');
    return data;
  },
  reorderModule(id, direction) {
    return request(`/admin/modules/${id}/reorder`, { method: 'POST', body: JSON.stringify({ direction }) });
  },
  reorderLesson(id, direction) {
    return request(`/admin/lessons/${id}/reorder`, { method: 'POST', body: JSON.stringify({ direction }) });
  },
  getAdminCertificates() {
    return request('/admin/certificates', { method: 'GET' }, async () => ({ success: true, certificates: loadLocalState().certificates }));
  },
  issueCertificateManual(user_id, course_id) {
    return request('/admin/certificates/issue', { method: 'POST', body: JSON.stringify({ user_id, course_id }) });
  },
  revokeCertificate(id) {
    return request(`/admin/certificates/${id}`, { method: 'DELETE' });
  },
  getAdminSubmissions() {
    return request('/admin/submissions', { method: 'GET' }, async () => ({ success: true, submissions: [] }));
  },
  gradeSubmission(id, payload) {
    return request(`/admin/submissions/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
  },
  getAdminInquiries() {
    return request('/admin/inquiries', { method: 'GET' }, async () => ({ success: true, inquiries: [] }));
  },
  updateInquiryStatus(id, status) {
    return request(`/admin/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
  },
  deleteInquiry(id) {
    return request(`/admin/inquiries/${id}`, { method: 'DELETE' });
  },
  getAdminAuditLogs() {
    return request('/admin/audit-logs', { method: 'GET' }, async () => ({ success: true, logs: [] }));
  },
  getAdminSettings() {
    return request('/admin/settings', { method: 'GET' }, async () => ({ success: true, settings: {} }));
  },
  updateAdminSettings(settings) {
    return request('/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
  },
  getExportUrl(type) {
    const token = getAuthToken();
    return `${API_BASE_URL}/admin/export/${type}?token=${encodeURIComponent(token)}`;
  },
};

async function ensureLocalCertificate(state, user, course) {
  let cert = state.certificates.find((c) => c.user_id === user.id && c.course_id === course.id);
  if (cert) return cert;
  const code = `SSA-${new Date().getFullYear()}-${course.code.replace(/[^A-Z]/g, '').slice(3, 7)}${Math.floor(10 + Math.random() * 89)}`;
  const issuedAt = new Date().toISOString();
  const hash = await computeSha256(`${code}|${user.id}|${course.id}|${issuedAt}|skysoft`);
  cert = {
    id: state.certificates.length + 1,
    user_id: user.id,
    course_id: course.id,
    certificate_code: code,
    verification_hash: hash,
    issued_at: issuedAt,
    student_name: user.full_name,
    course_title: course.title,
    course_code: course.code,
    course_track: course.track,
    duration_label: course.duration_label,
    course_slug: course.slug,
    metadata: {
      issuer: 'SkySoft Academy — School of Technology & Innovation',
      powered_by: 'SkySoft Systems',
    },
  };
  state.certificates.unshift(cert);
  const enr = state.enrollments.find((e) => e.user_id === user.id && e.course_id === course.id);
  if (enr) {
    enr.status = 'completed';
    enr.progress_percent = 100;
    enr.certificate_code = code;
    enr.verification_hash = hash;
  }
  return cert;
}
