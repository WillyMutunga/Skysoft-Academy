import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Award,
  BookOpen,
  CheckCircle2,
  Download,
  ExternalLink,
  KeyRound,
  PlayCircle,
  Receipt,
  ShieldCheck,
  Star,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { downloadCertificatePdf, downloadMpesaReceiptPdf } from '../services/pdfGenerator';

export default function StudentDashboardPage() {
  const { user, updateUser } = useAuth();
  const [data, setData] = useState({ enrollments: [], receipts: [], certificates: [] });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('courses'); // 'courses' | 'certificates' | 'receipts' | 'profile'

  // Profile & Change Password states
  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    phone: user?.phone || '',
  });
  const [pwForm, setPwForm] = useState({ current_password: '', new_password: '' });
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      const res = await api.updateProfile(profileForm);
      if (res.user) updateUser(res.user);
      setProfileMsg(res.message || 'Profile updated successfully.');
    } catch (err) {
      setProfileErr(err.message);
    }
  };

  const handleSavePassword = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      const res = await api.changePassword(pwForm);
      setPwForm({ current_password: '', new_password: '' });
      setProfileMsg(res.message || 'Password updated successfully.');
    } catch (err) {
      setProfileErr(err.message);
    }
  };

  useEffect(() => {
    api
      .getStudentDashboard()
      .then((res) =>
        setData({
          enrollments: res.enrollments || [],
          receipts: res.receipts || [],
          certificates: res.certificates || [],
        })
      )
      .finally(() => setLoading(false));
  }, []);

  const completedCourses = data.enrollments.filter((e) => e.status === 'completed' || Number(e.progress_percent) >= 100).length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Royal Blue Student Header */}
      <section className="bg-[#0033CC] py-10 text-white">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
                Student Learning Portal
              </div>
              <h1 className="mt-2 font-display text-2xl font-extrabold uppercase tracking-tight sm:text-3xl">
                Welcome back, {user?.full_name}
              </h1>
              <p className="mt-1 text-sm text-blue-100">
                Track your enrolled courses, milestone progress, earned certificates, and M-Pesa tuition receipts.
              </p>
            </div>
            <Link to="/courses" className="btn-crimson shrink-0 text-xs font-extrabold uppercase tracking-wider">
              + Enroll in Another Course
            </Link>
          </div>

          {/* Summary KPI Row */}
          <div className="mt-7 grid grid-cols-2 gap-4 sm:grid-cols-4">
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15">
              <div className="text-xs font-semibold text-blue-100">Enrolled Courses</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-white">
                {data.enrollments.length}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15">
              <div className="text-xs font-semibold text-blue-100">Completed Courses</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#FACC15]">
                {completedCourses}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15">
              <div className="text-xs font-semibold text-blue-100">Certificates Earned</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-white">
                {data.certificates.length}
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-4 backdrop-blur-sm ring-1 ring-white/15">
              <div className="text-xs font-semibold text-blue-100">M-Pesa Receipts</div>
              <div className="mt-1 font-display text-2xl font-extrabold text-[#FACC15]">
                {data.receipts.length}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Portal Tabs */}
      <section className="w-full px-4 pt-8 sm:px-6 lg:px-10 xl:px-14">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'courses', label: `My Enrolled Courses (${data.enrollments.length})`, icon: BookOpen },
            { id: 'certificates', label: `Certificates (${data.certificates.length})`, icon: Award },
            { id: 'receipts', label: `M-Pesa Receipts (${data.receipts.length})`, icon: Receipt },
            { id: 'profile', label: 'Profile & Security', icon: User },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                activeTab === t.id
                  ? 'bg-[#0033CC] text-white shadow-sm'
                  : 'bg-white text-[#0B1F51] ring-1 ring-slate-200 hover:bg-[#EBF0FF] hover:text-[#0033CC]'
              }`}
            >
              <t.icon className="h-4 w-4" />
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : (
          <>
            {/* TAB 1: ENROLLED COURSES */}
            {activeTab === 'courses' && (
              <div className="mt-6">
                {data.enrollments.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
                    <BookOpen className="mx-auto h-12 w-12 text-[#0033CC]" />
                    <h2 className="mt-4 font-display text-xl font-extrabold text-[#0B1F51]">
                      No Active Course Enrollments Yet
                    </h2>
                    <p className="mt-2 text-sm text-slate-600">
                      Browse SkySoft Academy’s 6 practical short courses and enroll instantly via M-Pesa STK Push.
                    </p>
                    <Link to="/courses" className="btn-crimson mt-6">
                      Explore Short Courses
                    </Link>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {data.enrollments.map((enr) => {
                      const pct = Math.min(100, Math.max(0, Number(enr.progress_percent || 0)));
                      const isRevoked = enr.status === 'revoked';
                      return (
                        <div
                          key={enr.enrollment_id || enr.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-md bg-[#EBF0FF] px-2.5 py-1 text-xs font-extrabold uppercase text-[#0033CC]">
                                {enr.track}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                                  enr.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : enr.status === 'revoked'
                                    ? 'bg-red-100 text-[#D32F2F]'
                                    : 'bg-[#FEF9C3] text-[#0B1F51]'
                                }`}
                              >
                                {enr.status}
                              </span>
                            </div>

                            <h3 className="mt-3 font-display text-lg font-extrabold text-[#0B1F51]">
                              {enr.title || enr.course_title}
                            </h3>
                            <p className="mt-1 text-xs font-medium text-slate-500">
                              {enr.code || enr.course_code} &bull; Mode: <strong>{enr.study_mode}</strong> &bull;{' '}
                              {enr.completed_lessons || 0}/{enr.total_lessons || 0} lessons completed
                            </p>

                            {/* Royal Blue Progress Bar with Gold Milestone Markers */}
                            <div className="mt-5">
                              <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
                                <span className="text-[#0B1F51]">Course Completion Progress</span>
                                <span className="font-display text-sm font-extrabold text-[#0033CC]">
                                  {pct}%
                                </span>
                              </div>
                              <div className="relative h-3.5 w-full overflow-hidden rounded-full bg-slate-100 ring-1 ring-slate-200">
                                <div
                                  className="h-full rounded-full bg-gradient-to-r from-[#0033CC] to-[#0A369D] transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                                {/* Gold Milestone Markers at 25%, 50%, 75%, 100% */}
                                {[25, 50, 75, 100].map((milestone) => (
                                  <span
                                    key={milestone}
                                    title={`${milestone}% Milestone`}
                                    style={{ left: `calc(${milestone}% - 6px)` }}
                                    className={`absolute top-1/2 h-2.5 w-2.5 -translate-y-1/2 rounded-full border border-white transition ${
                                      pct >= milestone ? 'bg-[#FACC15] shadow-sm' : 'bg-slate-300'
                                    }`}
                                  />
                                ))}
                              </div>
                              <div className="mt-1.5 flex justify-between text-[10px] font-bold text-slate-400">
                                <span>Start</span>
                                <span className={pct >= 25 ? 'text-[#EAB308]' : ''}>25%</span>
                                <span className={pct >= 50 ? 'text-[#EAB308]' : ''}>50%</span>
                                <span className={pct >= 75 ? 'text-[#EAB308]' : ''}>75%</span>
                                <span className={pct >= 100 ? 'text-[#0033CC]' : ''}>Certified</span>
                              </div>
                            </div>
                          </div>

                          <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                            {isRevoked ? (
                              <span className="text-xs font-bold text-[#D32F2F]">
                                Access Revoked — Contact Registrar
                              </span>
                            ) : (
                              <Link
                                to={`/learn/${enr.slug || enr.course_slug}`}
                                className="btn-royal px-4 py-2 text-xs font-extrabold uppercase tracking-wider"
                              >
                                <PlayCircle className="h-4 w-4" />
                                {pct > 0 ? 'Resume Classroom' : 'Start Course'}
                              </Link>
                            )}

                            {enr.certificate_code && (
                              <Link
                                to={`/verify/${enr.certificate_code}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#FEF9C3] px-3 py-2 text-xs font-extrabold text-[#0B1F51] hover:bg-[#FACC15]"
                              >
                                <Star className="h-3.5 w-3.5 text-[#D32F2F]" />
                                Certificate Earned
                              </Link>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: CERTIFICATES */}
            {activeTab === 'certificates' && (
              <div className="mt-6">
                {data.certificates.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
                    <Award className="mx-auto h-12 w-12 text-[#EAB308]" />
                    <h3 className="mt-3 font-display text-lg font-extrabold text-[#0B1F51]">
                      No Certificates Issued Yet
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      Complete all lessons and pass every module quiz (70%+) in an enrolled course to automatically unlock your verified PDF Certificate of Competence.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    {data.certificates.map((cert) => (
                      <div
                        key={cert.id}
                        className="overflow-hidden rounded-2xl border-2 border-[#0033CC] bg-white shadow-card"
                      >
                        <div className="flex items-center justify-between bg-[#0033CC] px-5 py-4 text-white">
                          <div className="flex items-center gap-2.5">
                            <Award className="h-6 w-6 text-[#FACC15]" />
                            <div>
                              <div className="text-[10px] font-extrabold uppercase tracking-widest text-[#FACC15]">
                                Certificate of Competence
                              </div>
                              <div className="font-mono text-sm font-bold">{cert.certificate_code}</div>
                            </div>
                          </div>
                          <ShieldCheck className="h-6 w-6 text-[#FACC15]" />
                        </div>
                        <div className="p-5">
                          <h3 className="font-display text-lg font-extrabold text-[#0B1F51]">
                            {cert.course_title}
                          </h3>
                          <p className="mt-1 text-xs text-slate-500">
                            Issued on{' '}
                            {new Date(cert.issued_at).toLocaleDateString('en-KE', {
                              year: 'numeric',
                              month: 'long',
                              day: 'numeric',
                            })}
                          </p>
                          <div className="mt-3 rounded-lg bg-[#F8FAFC] p-2.5 font-mono text-[11px] text-slate-600">
                            SHA-256: {String(cert.verification_hash || '').slice(0, 36)}...
                          </div>
                          <div className="mt-4 flex flex-wrap gap-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                downloadCertificatePdf({
                                  ...cert,
                                  student_name: cert.student_name || user?.full_name,
                                })
                              }
                              className="btn-crimson px-4 py-2 text-xs font-extrabold uppercase"
                            >
                              <Download className="h-4 w-4" />
                              Download PDF
                            </button>
                            <Link
                              to={`/verify/${cert.certificate_code}`}
                              className="btn-outline-royal px-4 py-2 text-xs font-bold"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              Public Verification Page
                            </Link>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: M-PESA RECEIPTS */}
            {activeTab === 'receipts' && (
              <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-[#0B1F51] text-left text-xs font-extrabold uppercase tracking-wider text-white">
                      <tr>
                        <th className="px-5 py-3.5">Date</th>
                        <th className="px-5 py-3.5">Course</th>
                        <th className="px-5 py-3.5">M-Pesa Receipt</th>
                        <th className="px-5 py-3.5">Phone</th>
                        <th className="px-5 py-3.5">Amount</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Receipt PDF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {data.receipts.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                            No M-Pesa payment records yet.
                          </td>
                        </tr>
                      ) : (
                        data.receipts.map((r) => (
                          <tr key={r.id} className="hover:bg-[#F8FAFC]">
                            <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-600">
                              {new Date(r.created_at).toLocaleDateString('en-KE')}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="font-bold text-[#0B1F51]">{r.course_title}</div>
                              <div className="text-xs text-slate-500">{r.study_mode}</div>
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs font-bold text-[#0033CC]">
                              {r.mpesa_receipt_number || 'PENDING'}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 font-mono text-xs text-slate-600">
                              {r.phone_number}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 font-bold text-[#0B1F51]">
                              KES {Number(r.amount_kes).toLocaleString()}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                                  r.status === 'completed'
                                    ? 'bg-emerald-100 text-emerald-700'
                                    : r.status === 'pending_verification' || r.status === 'pending'
                                    ? 'bg-[#FEF9C3] text-[#0B1F51]'
                                    : 'bg-red-100 text-[#D32F2F]'
                                }`}
                              >
                                {r.status === 'completed' && <CheckCircle2 className="h-3 w-3" />}
                                {r.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              {r.status === 'completed' ? (
                                <button
                                  type="button"
                                  onClick={() => downloadMpesaReceiptPdf(r, user)}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#0033CC] px-3 py-1.5 text-xs font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                                >
                                  <Download className="h-3.5 w-3.5" />
                                  Download
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {/* TAB 4: PROFILE & SECURITY */}
            {activeTab === 'profile' && (
              <div className="mt-6 space-y-6">
                {profileMsg && (
                  <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-bold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4" /> {profileMsg}
                  </div>
                )}
                {profileErr && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-bold text-[#C62828]">
                    <AlertCircle className="h-4 w-4" /> {profileErr}
                  </div>
                )}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                  <form
                    onSubmit={handleSaveProfile}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
                  >
                    <h3 className="flex items-center gap-2 font-display text-base font-extrabold uppercase text-[#0B1F51]">
                      <User className="h-4 w-4 text-[#0033CC]" /> Personal Details
                    </h3>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">Full Name</label>
                      <input
                        type="text"
                        required
                        value={profileForm.full_name}
                        onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">Email (read-only)</label>
                      <input
                        type="email"
                        disabled
                        value={user?.email || ''}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        M-Pesa Phone Number
                      </label>
                      <input
                        type="tel"
                        value={profileForm.phone}
                        onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                        placeholder="0712 345 678"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <button type="submit" className="btn-royal text-xs font-extrabold uppercase">
                      Save Profile Changes
                    </button>
                  </form>

                  <form
                    onSubmit={handleSavePassword}
                    className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card"
                  >
                    <h3 className="flex items-center gap-2 font-display text-base font-extrabold uppercase text-[#0B1F51]">
                      <KeyRound className="h-4 w-4 text-[#D32F2F]" /> Change Password
                    </h3>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        Current Password
                      </label>
                      <input
                        type="password"
                        required
                        value={pwForm.current_password}
                        onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                        New Password (min 8 characters)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={pwForm.new_password}
                        onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <button type="submit" className="btn-crimson text-xs font-extrabold uppercase">
                      Update Password
                    </button>
                  </form>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
