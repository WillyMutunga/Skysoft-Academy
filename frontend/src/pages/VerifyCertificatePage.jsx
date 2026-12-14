import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Download,
  ExternalLink,
  Search,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import QRCode from 'qrcode';
import { api } from '../services/api';
import { downloadCertificatePdf } from '../services/pdfGenerator';

export default function VerifyCertificatePage() {
  const { certificateCode } = useParams();
  const navigate = useNavigate();

  const [lookupInput, setLookupInput] = useState(certificateCode || 'SSA-2026-FSWD01');
  const [certificate, setCertificate] = useState(null);
  const [qrImage, setQrImage] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const code = certificateCode || 'SSA-2026-FSWD01';
    setLookupInput(code);
    setLoading(true);
    setError('');
    setCertificate(null);

    api
      .verifyCertificate(code)
      .then(async (res) => {
        setCertificate(res.certificate);
        const url = `${window.location.origin}/verify/${res.certificate.certificate_code}`;
        const dataUrl = await QRCode.toDataURL(url, {
          width: 180,
          margin: 1,
          color: { dark: '#0B1F51', light: '#FFFFFF' },
        });
        setQrImage(dataUrl);
      })
      .catch((err) => {
        setError(err.message || 'Certificate code could not be verified.');
      })
      .finally(() => setLoading(false));
  }, [certificateCode]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    navigate(`/verify/${encodeURIComponent(lookupInput.trim().toUpperCase())}`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Header Banner */}
      <section className="bg-[#0033CC] py-12 text-white">
        <div className="mx-auto w-full max-w-6xl px-4 text-center sm:px-6 lg:px-10">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#FACC15] px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-[#0B1F51]">
            <ShieldCheck className="h-4 w-4" />
            Official Credential Verification Registry
          </div>
          <h1 className="mt-3 font-display text-3xl font-extrabold uppercase tracking-tight sm:text-4xl">
            Verify a SkySoft Academy Certificate
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Employers, institutions, and graduates can validate any SkySoft Academy Certificate of Competence using its unique certificate code or QR scan.
          </p>

          <form onSubmit={handleSearch} className="mx-auto mt-6 flex max-w-lg gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={lookupInput}
                onChange={(e) => setLookupInput(e.target.value)}
                placeholder="Enter code e.g. SSA-2026-FSWD01"
                className="w-full rounded-xl bg-white py-2.5 pl-10 pr-4 font-mono text-sm font-bold uppercase text-[#0B1F51] shadow-sm focus:outline-none focus:ring-2 focus:ring-[#FACC15]"
              />
            </div>
            <button type="submit" className="btn-crimson px-6 py-2.5 text-sm font-extrabold uppercase">
              Verify
            </button>
          </form>
        </div>
      </section>

      <section className="mx-auto -mt-6 w-full max-w-6xl px-4 sm:px-6 lg:px-10">
        {loading ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-card">
            <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#0033CC] border-t-[#FACC15]" />
            <p className="mt-3 text-sm font-semibold text-[#0B1F51]">Querying SHA-256 Registry...</p>
          </div>
        ) : error || !certificate ? (
          <div className="rounded-2xl border-2 border-[#D32F2F] bg-white p-10 text-center shadow-card">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-[#D32F2F]">
              <ShieldAlert className="h-8 w-8" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-extrabold uppercase text-[#D32F2F]">
              Credential Not Found
            </h2>
            <p className="mt-2 text-sm text-slate-600">{error}</p>
            <p className="mt-4 text-xs text-slate-500">
              Try verifying our sample graduate credential:{' '}
              <button
                type="button"
                onClick={() => navigate('/verify/SSA-2026-FSWD01')}
                className="font-mono font-bold text-[#0033CC] underline"
              >
                SSA-2026-FSWD01
              </button>
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-3xl border-4 border-[#0033CC] bg-white shadow-xl">
            {/* Top Seal Banner */}
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#0033CC] px-6 py-5 text-white">
              <div className="flex items-center gap-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-white p-1 shadow ring-2 ring-[#FACC15]">
                  <img
                    src="/logo.jpg"
                    alt="SkySoft Academy Official Crest"
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-widest text-[#FACC15]">
                    Verified Authentic Credential
                  </div>
                  <div className="font-display text-xl font-extrabold uppercase">
                    SkySoft Academy — School of Technology &amp; Innovation
                  </div>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold uppercase text-white">
                <CheckCircle2 className="h-4 w-4" />
                Valid &amp; Active
              </span>
            </div>
            <div className="h-1.5 w-full bg-[#FACC15]" />

            {/* Certificate Details */}
            <div className="grid grid-cols-1 gap-8 p-6 sm:p-8 md:grid-cols-12">
              <div className="space-y-4 md:col-span-8">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Awarded To
                  </div>
                  <div className="mt-1 font-display text-3xl font-extrabold text-[#0033CC]">
                    {certificate.student_name}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Program Completed
                  </div>
                  <div className="mt-1 font-display text-xl font-extrabold text-[#0B1F51]">
                    {certificate.course_title}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <span className="rounded-md bg-[#D32F2F] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                      {certificate.course_code}
                    </span>
                    <span className="rounded-md bg-[#EBF0FF] px-2.5 py-0.5 text-xs font-bold text-[#0033CC]">
                      {certificate.duration_label}
                    </span>
                    <span className="rounded-md bg-[#F8FAFC] px-2.5 py-0.5 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
                      Issued:{' '}
                      {new Date(certificate.issued_at).toLocaleDateString('en-KE', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
                    Cryptographic SHA-256 Verification Hash
                  </div>
                  <div className="mt-1 break-all font-mono text-xs text-[#0033CC]">
                    {certificate.verification_hash}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => downloadCertificatePdf(certificate)}
                    className="btn-crimson text-sm font-bold"
                  >
                    <Download className="h-4 w-4" />
                    Download Branded PDF Certificate
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`/courses/${certificate.course_slug}`)}
                    className="btn-outline-royal text-sm"
                  >
                    <ExternalLink className="h-4 w-4" />
                    View Course Syllabus
                  </button>
                </div>
              </div>

              {/* QR Seal Panel */}
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 text-center md:col-span-4">
                {qrImage && (
                  <img
                    src={qrImage}
                    alt={`QR code for ${certificate.certificate_code}`}
                    className="h-40 w-40 rounded-xl border-2 border-[#0033CC] bg-white p-1.5 shadow-sm"
                  />
                )}
                <div className="mt-3 font-mono text-sm font-extrabold text-[#0B1F51]">
                  {certificate.certificate_code}
                </div>
                <div className="mt-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Scan to Re-Verify Registry
                </div>
                <div className="mt-3 text-[11px] font-bold text-[#D32F2F]">
                  Powered by SkySoft Systems
                </div>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
