import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
} from 'lucide-react';
import { api } from '../services/api';
import { TRACKS } from '../data/seedFallback';

export default function ContactPage() {
  const [settings, setSettings] = useState({
    support_phone: '+254 700 123 456',
    whatsapp_number: '254700123456',
    support_email: 'admissions@skysoftsystems.co.ke',
    campus_address: 'SkySoft Innovation Hub, Westlands, Nairobi, Kenya',
    paybill_number: '522533',
  });

  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    course_interest: TRACKS[0],
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    api.getPublicSettings().then((res) => {
      if (res.settings) setSettings((prev) => ({ ...prev, ...res.settings }));
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const res = await api.submitContact(form);
      setSuccess(res.message || 'Your inquiry has been submitted!');
      setForm({ full_name: '', email: '', phone: '', course_interest: TRACKS[0], message: '' });
    } catch (err) {
      setError(err.message || 'Could not send inquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  const whatsappUrl = `https://wa.me/${String(settings.whatsapp_number || '254700123456').replace(/\D+/g, '')}?text=${encodeURIComponent(
    'Hello SkySoft Academy Admissions, I would like information about your upcoming short-course intakes.'
  )}`;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <section className="bg-[#0033CC] py-12 text-white">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
            Admissions &amp; Student Support Desk
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">
            Contact SkySoft Academy
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-blue-100 sm:text-base">
            Have questions about cohorts, corporate training, physical lab schedules, or M-Pesa Paybill enrollment? Reach our Admissions Advisors directly.
          </p>
        </div>
      </section>

      <section className="-mt-6 w-full px-4 sm:px-6 lg:px-10 xl:px-14">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Inquiry Form */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-8 lg:col-span-7">
            <h2 className="institutional-heading text-xl">Send an Admissions Inquiry</h2>
            <p className="mt-1 text-sm text-slate-500">
              Our admissions team responds within business hours (Mon–Sat, 8:00 AM – 7:00 PM EAT).
            </p>

            {success && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            {error && (
              <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-[#C62828]">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Full Name</label>
                <input
                  type="text"
                  required
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                  placeholder="e.g. Mercy Wambui"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Email Address</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Phone / WhatsApp</label>
                <input
                  type="tel"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="0712 345 678"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Course of Interest</label>
                <select
                  value={form.course_interest}
                  onChange={(e) => setForm({ ...form, course_interest: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                >
                  {TRACKS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                  <option value="Corporate / Group Training">Corporate / Group Training</option>
                  <option value="M-Pesa / Billing Support">M-Pesa / Billing Support</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold uppercase text-[#0B1F51]">Message</label>
                <textarea
                  rows={4}
                  required
                  minLength={10}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us about your goals, preferred study mode (Day, Evening, Weekend), or any questions..."
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0033CC] focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-crimson px-6 py-3 text-sm font-extrabold uppercase tracking-wider"
                >
                  <Send className="h-4 w-4" />
                  {submitting ? 'Sending Inquiry...' : 'Submit Admissions Inquiry'}
                </button>
              </div>
            </form>
          </div>

          {/* Direct Channels Card */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <h3 className="institutional-heading text-lg">Direct Admissions Channels</h3>
              <ul className="mt-5 space-y-4 text-sm text-slate-600">
                <li className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#EBF0FF] p-2 text-[#0033CC]">
                    <Phone className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-[#0B1F51]">{settings.support_phone}</div>
                    <div className="text-xs text-slate-500">Admissions Hotline</div>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#EBF0FF] p-2 text-[#0033CC]">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-[#0B1F51]">{settings.support_email}</div>
                    <div className="text-xs text-slate-500">Official Admissions Email</div>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#EBF0FF] p-2 text-[#0033CC]">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-[#0B1F51]">{settings.campus_address}</div>
                    <div className="text-xs text-slate-500">Physical Labs &amp; Campus Visits</div>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <div className="rounded-lg bg-[#FEF9C3] p-2 text-[#0B1F51]">
                    <Clock className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-bold text-[#0B1F51]">Mon – Sat: 8:00 AM – 7:00 PM EAT</div>
                    <div className="text-xs text-slate-500">Day, Evening &amp; Weekend Sessions</div>
                  </div>
                </li>
              </ul>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-extrabold uppercase tracking-wider text-white shadow-sm hover:bg-emerald-700"
              >
                <MessageCircle className="h-5 w-5" />
                Chat on WhatsApp Admissions
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
