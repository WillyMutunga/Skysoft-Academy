import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';

const DOCS = {
  privacy: {
    badge: 'Data Protection & Privacy',
    title: 'Privacy Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Information We Collect',
        body: 'SkySoft Academy — School of Technology & Innovation (powered by SkySoft Systems) collects only the information necessary to deliver accredited short courses, process Safaricom M-Pesa tuition payments, and verify Certificates of Competence: your full name, email address, normalized M-Pesa phone number (2547XXXXXXXX / 2541XXXXXXXX), course progress, quiz scores, and M-Pesa receipt references.',
      },
      {
        heading: '2. How We Use Your Data',
        body: 'Your information is used strictly to activate course enrollments, issue official tuition receipts, grade module assessments and project submissions, generate SHA-256 verified Certificates of Competence, and send academic or admissions notifications. We never sell or rent student personal data to third parties.',
      },
      {
        heading: '3. M-Pesa Payment Security',
        body: 'All Lipa Na M-Pesa Online (STK Push) requests are processed securely via Safaricom Daraja APIs over TLS encryption. SkySoft Academy never sees or stores your M-Pesa PIN. Only non-sensitive confirmation metadata (MpesaReceiptNumber, CheckoutRequestID, Amount, PhoneNumber) is stored in our PostgreSQL ledger for reconciliation and receipt generation.',
      },
      {
        heading: '4. Public Certificate Verification Registry',
        body: 'Graduates who earn a Certificate of Competence consent to having their graduate name, course title, issue date, certificate code, and SHA-256 verification hash verifiable via our public /verify/:certificateCode registry so employers and institutions can authenticate credentials.',
      },
      {
        heading: '5. Kenya Data Protection Act Compliance',
        body: 'We process personal data in compliance with the Kenya Data Protection Act (2019). You may update your profile in your Student Portal or request account assistance by emailing admissions@skysoftsystems.co.ke.',
      },
    ],
  },
  terms: {
    badge: 'Institutional Terms',
    title: 'Terms of Service',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Enrollment & Course Access',
        body: 'Access to paid SkySoft Academy short courses is activated automatically upon confirmed Safaricom M-Pesa payment or verified manual Paybill settlement. Enrollments are personal and non-transferable.',
      },
      {
        heading: '2. Academic Integrity & Certification',
        body: 'To unlock an official Certificate of Competence, learners must complete all assigned course lessons and pass every end-of-module quiz at or above the required pass score (70%). Submitting plagiarized project work or attempting to manipulate assessment systems may result in access revocation.',
      },
      {
        heading: '3. Intellectual Property',
        body: 'All video lectures, structured technical reading notes, lab kits, and quizzes remain the intellectual property of SkySoft Academy and SkySoft Systems and are licensed to enrolled learners for personal educational use.',
      },
      {
        heading: '4. Acceptable Conduct',
        body: 'Learners participating in Lesson Q&A discussions, physical labs, or online cohorts agree to maintain respectful, professional conduct toward instructors and peers.',
      },
    ],
  },
  refund: {
    badge: 'Tuition & Billing Policy',
    title: 'Tuition Refund & Deferral Policy',
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Cohort Deferral & Study Mode Switching',
        body: 'Enrolled learners who experience schedule conflicts may request a free transfer between Day, Evening, Weekend, Online, or Physical cohorts before completing 25% of the course.',
      },
      {
        heading: '2. Refund Eligibility Window',
        body: 'Full tuition refunds (minus any third-party M-Pesa transfer charges) are honored within 7 calendar days of enrollment provided less than 20% of course lessons have been completed and no Certificate of Competence has been issued.',
      },
      {
        heading: '3. Duplicate or Failed M-Pesa Transactions',
        body: 'If an M-Pesa payment is deducted twice or a manual Paybill payment fails to auto-activate, contact SkySoft Academy Finance with your MpesaReceiptNumber. Verified duplicate payments are refunded in full within 3 business days.',
      },
      {
        heading: '4. How to Request Support',
        body: 'Submit your M-Pesa receipt code and registered email via our Admissions Contact page or email admissions@skysoftsystems.co.ke.',
      },
    ],
  },
};

export default function LegalPage({ type = 'privacy' }) {
  const doc = DOCS[type] || DOCS.privacy;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      <section className="bg-[#0033CC] py-12 text-white">
        <div className="w-full px-4 sm:px-6 lg:px-10 xl:px-14">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-blue-200 hover:text-[#FACC15]"
          >
            <ArrowLeft className="h-4 w-4" /> Back to Home
          </Link>
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
            <ShieldCheck className="h-3.5 w-3.5" />
            {doc.badge}
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">
            {doc.title}
          </h1>
          <p className="mt-1 text-xs font-semibold text-blue-100">
            Last Updated: {doc.updated} &bull; SkySoft Academy (Powered by SkySoft Systems)
          </p>
        </div>
      </section>

      <section className="w-full px-4 pt-8 sm:px-6 lg:px-10 xl:px-14">
        <div className="mx-auto max-w-4xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:p-10">
          {doc.sections.map((s) => (
            <div key={s.heading} className="space-y-2 border-b border-slate-100 pb-5 last:border-b-0 last:pb-0">
              <h2 className="font-display text-lg font-extrabold text-[#0B1F51]">{s.heading}</h2>
              <p className="text-sm leading-relaxed text-slate-600">{s.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
