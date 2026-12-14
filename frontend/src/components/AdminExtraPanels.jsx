import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Download,
  ExternalLink,
  Mail,
  Plus,
  Save,
  Shield,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import { downloadCertificatePdf } from '../services/pdfGenerator';

export function AdminCertificatesPanel({ certificates, users, courses, isAdmin, notify, notifyError, onReload, askConfirm }) {
  const [issueForm, setIssueForm] = useState({ user_id: '', course_id: '' });

  const handleIssue = async (e) => {
    e.preventDefault();
    if (!issueForm.user_id || !issueForm.course_id) return;
    try {
      await api.issueCertificateManual(issueForm.user_id, issueForm.course_id);
      setIssueForm({ user_id: '', course_id: '' });
      notify('Certificate of Competence issued and registered.');
      onReload();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleRevoke = (cert) => {
    askConfirm(
      'Revoke Certificate',
      `Permanently revoke certificate ${cert.certificate_code} issued to ${cert.student_name}? It will no longer verify publicly.`,
      async () => {
        try {
          await api.revokeCertificate(cert.id);
          notify(`Certificate ${cert.certificate_code} revoked.`);
          onReload();
        } catch (err) {
          notifyError(err);
        }
      }
    );
  };

  return (
    <div className="space-y-5">
      {isAdmin && (
        <form
          onSubmit={handleIssue}
          className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-card md:grid-cols-12"
        >
          <div className="md:col-span-12">
            <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
              Manually Issue Accredited Certificate of Competence
            </h3>
          </div>
          <select
            required
            value={issueForm.user_id}
            onChange={(e) => setIssueForm({ ...issueForm, user_id: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold md:col-span-5"
          >
            <option value="">Select Graduate...</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>
                {u.full_name} ({u.email})
              </option>
            ))}
          </select>
          <select
            required
            value={issueForm.course_id}
            onChange={(e) => setIssueForm({ ...issueForm, course_id: e.target.value })}
            className="rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold md:col-span-5"
          >
            <option value="">Select Short Course...</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.title}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-royal py-2 text-xs font-extrabold uppercase md:col-span-2">
            <Plus className="h-4 w-4" /> Issue
          </button>
        </form>
      )}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Code</th>
                <th className="px-5 py-3.5">Graduate</th>
                <th className="px-5 py-3.5">Course</th>
                <th className="px-5 py-3.5">Issued Date</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {certificates.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                    No certificates issued yet.
                  </td>
                </tr>
              ) : (
                certificates.map((cert) => (
                  <tr key={cert.id} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-5 py-3.5 font-mono font-extrabold text-[#0033CC]">
                      {cert.certificate_code}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-[#0B1F51]">{cert.student_name}</div>
                      <div className="text-slate-500">{cert.student_email}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-[#0B1F51]">{cert.course_title}</div>
                      <div className="font-mono text-[11px] text-slate-500">{cert.course_code}</div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                      {new Date(cert.issued_at).toLocaleDateString('en-KE')}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => downloadCertificatePdf(cert)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#0033CC] px-2.5 py-1 text-[11px] font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" /> PDF
                        </button>
                        <Link
                          to={`/verify/${cert.certificate_code}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-[#0B1F51] hover:border-[#0033CC]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> Verify
                        </Link>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleRevoke(cert)}
                            title="Revoke Certificate"
                            className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function AdminSubmissionsPanel({ submissions, notify, notifyError, onReload }) {
  const [grading, setGrading] = useState(null);

  const handleSaveGrade = async (e) => {
    e.preventDefault();
    try {
      await api.gradeSubmission(grading.id, {
        status: grading.status,
        grade_score: grading.grade_score,
        instructor_feedback: grading.instructor_feedback,
      });
      setGrading(null);
      notify('Project submission graded and feedback saved.');
      onReload();
    } catch (err) {
      notifyError(err);
    }
  };

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">Submitted</th>
                <th className="px-5 py-3.5">Learner</th>
                <th className="px-5 py-3.5">Course &amp; Project</th>
                <th className="px-5 py-3.5">Deliverable</th>
                <th className="px-5 py-3.5">Grade / Status</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {submissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No student project submissions yet.
                  </td>
                </tr>
              ) : (
                submissions.map((s) => (
                  <tr key={s.id} className="hover:bg-[#F8FAFC]">
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                      {new Date(s.submitted_at).toLocaleDateString('en-KE')}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-[#0B1F51]">{s.student_name}</div>
                      <div className="text-slate-500">{s.student_email}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-[#0B1F51]">{s.lesson_title}</div>
                      <div className="text-slate-500">{s.course_title}</div>
                    </td>
                    <td className="px-5 py-3.5 space-y-1">
                      {s.submission_url && (
                        <div>
                          <a
                            href={s.submission_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#0033CC] hover:underline"
                          >
                            View Link &rarr;
                          </a>
                        </div>
                      )}
                      {s.file_url && (
                        <div>
                          <a
                            href={s.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-bold text-[#D32F2F] hover:underline"
                          >
                            Download File &rarr;
                          </a>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                          s.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-700'
                            : s.status === 'needs_revision'
                            ? 'bg-red-100 text-[#D32F2F]'
                            : 'bg-[#FEF9C3] text-[#0B1F51]'
                        }`}
                      >
                        {s.status.replace('_', ' ')}
                        {s.grade_score !== null && s.grade_score !== undefined ? ` (${s.grade_score}%)` : ''}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() =>
                          setGrading({
                            id: s.id,
                            student_name: s.student_name,
                            lesson_title: s.lesson_title,
                            status: s.status === 'submitted' ? 'approved' : s.status,
                            grade_score: s.grade_score ?? 85,
                            instructor_feedback: s.instructor_feedback || '',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-[#0033CC] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0A369D]"
                      >
                        <ClipboardCheck className="h-3.5 w-3.5" /> Grade
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {grading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="bg-[#0033CC] px-6 py-4 text-white">
              <div className="text-[10px] font-extrabold uppercase text-[#FACC15]">{grading.student_name}</div>
              <h3 className="font-display text-base font-extrabold uppercase">Grade: {grading.lesson_title}</h3>
            </div>
            <form onSubmit={handleSaveGrade} className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Status</label>
                  <select
                    value={grading.status}
                    onChange={(e) => setGrading({ ...grading, status: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="approved">Approved</option>
                    <option value="reviewed">Reviewed</option>
                    <option value="needs_revision">Needs Revision</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">Score (0–100)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={grading.grade_score}
                    onChange={(e) => setGrading({ ...grading, grade_score: Number(e.target.value) })}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Instructor Feedback</label>
                <textarea
                  rows={3}
                  value={grading.instructor_feedback}
                  onChange={(e) => setGrading({ ...grading, instructor_feedback: e.target.value })}
                  placeholder="Write constructive feedback..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGrading(null)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-bold text-slate-600"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-royal px-5 py-2 text-xs font-extrabold uppercase">
                  Save Grade
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export function AdminInquiriesPanel({ inquiries, notify, notifyError, onReload, askConfirm }) {
  const handleStatus = async (id, status) => {
    try {
      await api.updateInquiryStatus(id, status);
      notify(`Inquiry marked as ${status}.`);
      onReload();
    } catch (err) {
      notifyError(err);
    }
  };

  const handleDelete = (inq) => {
    askConfirm('Delete Inquiry', `Delete admissions inquiry from ${inq.full_name}?`, async () => {
      try {
        await api.deleteInquiry(inq.id);
        notify('Inquiry deleted.');
        onReload();
      } catch (err) {
        notifyError(err);
      }
    });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3.5">Date</th>
              <th className="px-5 py-3.5">Prospective Student</th>
              <th className="px-5 py-3.5">Interest &amp; Message</th>
              <th className="px-5 py-3.5">Status</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {inquiries.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No admissions inquiries submitted yet.
                </td>
              </tr>
            ) : (
              inquiries.map((inq) => (
                <tr key={inq.id} className="hover:bg-[#F8FAFC]">
                  <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">
                    {new Date(inq.created_at).toLocaleDateString('en-KE')}
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="font-bold text-[#0B1F51]">{inq.full_name}</div>
                    <div className="text-slate-500">{inq.email}</div>
                    {inq.phone && <div className="font-mono text-[11px] text-[#0033CC]">{inq.phone}</div>}
                  </td>
                  <td className="max-w-md px-5 py-3.5">
                    <div className="font-bold text-[#0033CC]">{inq.course_interest}</div>
                    <p className="mt-0.5 text-slate-600">{inq.message}</p>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase ${
                        inq.status === 'new'
                          ? 'bg-[#FEF9C3] text-[#0B1F51]'
                          : inq.status === 'replied'
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {inq.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <a
                        href={`mailto:${inq.email}?subject=${encodeURIComponent('SkySoft Academy Admissions — ' + inq.course_interest)}`}
                        onClick={() => handleStatus(inq.id, 'replied')}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0033CC] px-2.5 py-1 text-[11px] font-bold text-[#0033CC] hover:bg-[#0033CC] hover:text-white"
                      >
                        <Mail className="h-3.5 w-3.5" /> Reply
                      </a>
                      {inq.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(inq.id, 'closed')}
                          className="rounded-lg border border-slate-300 px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
                        >
                          Close
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(inq)}
                        className="rounded-lg border border-red-200 bg-red-50 p-1.5 text-[#D32F2F] hover:bg-[#D32F2F] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminAuditLogsPanel({ logs }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-card">
      <div className="border-b border-slate-200 px-5 py-4 text-sm font-bold text-[#0B1F51]">
        <Shield className="mr-1.5 inline h-4 w-4 text-[#0033CC]" />
        Security &amp; Admin Audit Trail ({logs.length} recent events)
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs">
          <thead className="bg-[#F8FAFC] text-left font-extrabold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-5 py-3">Actor</th>
              <th className="px-5 py-3">Action</th>
              <th className="px-5 py-3">Entity</th>
              <th className="px-5 py-3">IP Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-500">
                  No audit events recorded yet.
                </td>
              </tr>
            ) : (
              logs.map((l) => (
                <tr key={l.id} className="hover:bg-[#F8FAFC]">
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                    {new Date(l.created_at).toLocaleString('en-KE')}
                  </td>
                  <td className="px-5 py-3 font-semibold text-[#0B1F51]">
                    {l.actor_name || 'System'} {l.actor_role ? `(${l.actor_role})` : ''}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono font-bold text-[#0033CC]">
                    {l.action}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-slate-600">
                    {l.entity_type} {l.entity_id ? `#${l.entity_id}` : ''}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 font-mono text-slate-500">
                    {l.ip_address || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminSettingsPanel({ initialSettings, notify, notifyError, onReload }) {
  const [form, setForm] = useState({
    academy_name: initialSettings.academy_name || 'SkySoft Academy — School of Technology & Innovation',
    support_phone: initialSettings.support_phone || '+254 700 123 456',
    whatsapp_number: initialSettings.whatsapp_number || '254700123456',
    support_email: initialSettings.support_email || 'admissions@skysoftsystems.co.ke',
    website_url: initialSettings.website_url || 'https://skysoftacademy.skysoftsystems.co.ke',
    campus_address: initialSettings.campus_address || 'SkySoft Innovation Hub, Westlands, Nairobi, Kenya',
    paybill_number: initialSettings.paybill_number || '522533',
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updateAdminSettings(form);
      notify('Platform contact & Paybill settings updated live.');
      onReload();
    } catch (err) {
      notifyError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-3xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <div>
        <h3 className="font-display text-base font-extrabold uppercase text-[#0B1F51]">
          Institutional Contact, WhatsApp &amp; M-Pesa Display Settings
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Updates the public footer, Admissions Contact page, WhatsApp button, and Paybill display across the platform.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">Academy Display Name</label>
          <input
            type="text"
            value={form.academy_name}
            onChange={(e) => setForm({ ...form, academy_name: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">Admissions Phone</label>
          <input
            type="text"
            value={form.support_phone}
            onChange={(e) => setForm({ ...form, support_phone: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">WhatsApp Number (254...)</label>
          <input
            type="text"
            value={form.whatsapp_number}
            onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">Admissions Email</label>
          <input
            type="email"
            value={form.support_email}
            onChange={(e) => setForm({ ...form, support_email: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">M-Pesa Paybill Display</label>
          <input
            type="text"
            value={form.paybill_number}
            onChange={(e) => setForm({ ...form, paybill_number: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">Website URL</label>
          <input
            type="url"
            value={form.website_url}
            onChange={(e) => setForm({ ...form, website_url: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-bold uppercase text-[#0B1F51]">Campus Address</label>
          <input
            type="text"
            value={form.campus_address}
            onChange={(e) => setForm({ ...form, campus_address: e.target.value })}
            className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
          />
        </div>
      </div>

      <button type="submit" disabled={saving} className="btn-royal px-6 py-2.5 text-xs font-extrabold uppercase">
        <Save className="h-4 w-4" />
        {saving ? 'Saving...' : 'Save Platform Settings'}
      </button>
    </form>
  );
}
