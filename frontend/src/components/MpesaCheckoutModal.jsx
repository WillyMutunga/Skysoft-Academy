import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  Phone,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { api, normalizeKenyanPhone } from '../services/api';
import { useAuth } from '../context/AuthContext';

/**
 * Safaricom Daraja M-Pesa STK Push Checkout Modal
 * - Server-side & preview MSISDN normalization (2547XXXXXXXX / 2541XXXXXXXX)
 * - Live 5-second polling against /api/payments/mpesa/status/:checkoutRequestId
 * - Automatic Manual Paybill Fallback if STK Push times out or user prefers manual Paybill
 */
export default function MpesaCheckoutModal({ course, isOpen, onClose, onEnrolled }) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState('stk'); // 'stk' | 'paybill'
  const [phone, setPhone] = useState(user?.phone || '07');
  const [studyMode, setStudyMode] = useState(course?.study_modes?.[0] || 'Evening (Online)');
  const [manualReceipt, setManualReceipt] = useState('');

  const [phase, setPhase] = useState('idle'); // idle | sending | polling | confirmed | timeout | failed | manual_submitted
  const [statusMessage, setStatusMessage] = useState('');
  const [error, setError] = useState('');
  const [checkoutRequestId, setCheckoutRequestId] = useState('');
  const [confirmedReceipt, setConfirmedReceipt] = useState('');
  const [paybillInfo, setPaybillInfo] = useState({
    paybill_number: import.meta.env.VITE_PAYBILL_NUMBER || '522533',
    account_number: `SKYSOFT-${(course?.code || 'COURSE').replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 20),
    amount_kes: course?.fee_kes || 0,
  });
  const [pollElapsed, setPollElapsed] = useState(0);

  const pollIntervalRef = useRef(null);
  const timerIntervalRef = useRef(null);

  useEffect(() => {
    if (isOpen && course) {
      setStudyMode(course.study_modes?.[0] || 'Evening (Online)');
      setPhone(user?.phone || '');
      setPhase('idle');
      setError('');
      setStatusMessage('');
      setCheckoutRequestId('');
      setConfirmedReceipt('');
      setPollElapsed(0);
      setTab('stk');
      setPaybillInfo({
        paybill_number: import.meta.env.VITE_PAYBILL_NUMBER || '522533',
        account_number: `SKYSOFT-${(course.code || 'COURSE').replace(/[^A-Za-z0-9]/g, '')}`.slice(0, 20),
        amount_kes: course.fee_kes,
      });
    }
    return () => stopPolling();
  }, [isOpen, course, user]);

  const stopPolling = () => {
    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    pollIntervalRef.current = null;
    timerIntervalRef.current = null;
  };

  if (!isOpen || !course) return null;

  let normalizedPreview = '';
  try {
    if (phone.trim().length >= 9) {
      normalizedPreview = normalizeKenyanPhone(phone);
    }
  } catch {
    normalizedPreview = '';
  }

  const startPolling = (checkoutId) => {
    stopPolling();
    const startTime = Date.now();
    setPollElapsed(0);

    timerIntervalRef.current = setInterval(() => {
      const secs = Math.floor((Date.now() - startTime) / 1000);
      setPollElapsed(secs);
      if (secs >= 60) {
        stopPolling();
        setPhase('timeout');
        setStatusMessage(
          'STK Push prompt timed out before confirmation. Use the Manual M-Pesa Paybill option below so you do not lose your seat.'
        );
        setTab('paybill');
      }
    }, 1000);

    // Poll every 5 seconds against /api/payments/mpesa/status/:checkoutRequestId
    pollIntervalRef.current = setInterval(async () => {
      try {
        const res = await api.queryStkStatus(checkoutId);
        const tx = res.transaction;
        if (!tx) return;

        if (tx.status === 'completed') {
          stopPolling();
          setConfirmedReceipt(tx.mpesa_receipt_number || 'CONFIRMED');
          setPhase('confirmed');
          setStatusMessage('M-Pesa payment confirmed! Your enrollment is now active.');
          if (onEnrolled) onEnrolled(tx);
        } else if (['failed', 'cancelled', 'timeout'].includes(tx.status)) {
          stopPolling();
          setPhase(tx.status === 'timeout' ? 'timeout' : 'failed');
          setError(tx.result_desc || 'M-Pesa payment was cancelled or failed.');
          if (tx.status === 'timeout') setTab('paybill');
        }
      } catch {
        // Keep polling transiently until 60s timeout
      }
    }, 5000);
  };

  const handleStkSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!user) {
      onClose();
      navigate('/login', { state: { from: `/courses/${course.slug}` } });
      return;
    }

    try {
      normalizeKenyanPhone(phone);
    } catch (err) {
      setError(err.message);
      return;
    }

    setPhase('sending');
    try {
      const res = await api.initiateStkPush({
        course_id: course.id,
        phone,
        study_mode: studyMode,
      });
      const data = res.data;
      setCheckoutRequestId(data.checkout_request_id);
      if (data.paybill_fallback) {
        setPaybillInfo(data.paybill_fallback);
      }
      setStatusMessage(
        data.customer_message || 'M-Pesa prompt sent to your phone. Enter your M-Pesa PIN to complete enrollment.'
      );
      setPhase('polling');
      startPolling(data.checkout_request_id);
    } catch (err) {
      setPhase('failed');
      setError(err.message || 'Could not initiate M-Pesa STK Push.');
    }
  };

  const handleManualPaybillSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!user) {
      onClose();
      navigate('/login', { state: { from: `/courses/${course.slug}` } });
      return;
    }
    setPhase('sending');
    try {
      const res = await api.submitManualPaybill({
        course_id: course.id,
        phone,
        mpesa_receipt_number: manualReceipt,
        study_mode: studyMode,
      });
      setStatusMessage(res.message || 'Manual Paybill code recorded for verification.');
      setPhase('manual_submitted');
    } catch (err) {
      setPhase('idle');
      setError(err.message || 'Could not submit Paybill receipt.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1F51]/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Royal Blue Institutional Modal Header */}
        <div className="bg-[#0033CC] px-6 py-5 text-white">
          <button
            type="button"
            onClick={() => {
              stopPolling();
              onClose();
            }}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-blue-100 hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0B1F51]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Safaricom Daraja M-Pesa Checkout
          </div>
          <h3 className="mt-2 font-display text-xl font-extrabold">{course.title}</h3>
          <div className="mt-1 flex items-center justify-between text-sm text-blue-100">
            <span>{course.code} &bull; {course.duration_label}</span>
            <span className="font-display text-lg font-extrabold text-[#FACC15]">
              KES {Number(course.fee_kes).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Payment Method Tabs */}
        {phase !== 'confirmed' && phase !== 'manual_submitted' && (
          <div className="grid grid-cols-2 border-b border-slate-200 bg-[#F8FAFC]">
            <button
              type="button"
              onClick={() => {
                setTab('stk');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                tab === 'stk'
                  ? 'border-b-2 border-[#0033CC] bg-white text-[#0033CC]'
                  : 'text-slate-500 hover:text-[#0B1F51]'
              }`}
            >
              <Smartphone className="h-4 w-4" />
              M-Pesa STK Push
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('paybill');
                setError('');
              }}
              className={`flex items-center justify-center gap-2 py-3 text-xs font-bold uppercase tracking-wider transition-colors ${
                tab === 'paybill'
                  ? 'border-b-2 border-[#D32F2F] bg-white text-[#D32F2F]'
                  : 'text-slate-500 hover:text-[#0B1F51]'
              }`}
            >
              <CreditCard className="h-4 w-4" />
              Manual Paybill Fallback
            </button>
          </div>
        )}

        <div className="p-6">
          {/* Error Alert */}
          {error && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-[#C62828]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* CONFIRMED STATE */}
          {phase === 'confirmed' && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h4 className="font-display text-xl font-extrabold text-[#0B1F51]">
                Enrollment Confirmed!
              </h4>
              <p className="text-sm text-slate-600">{statusMessage}</p>
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-left text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">M-Pesa Receipt:</span>
                  <span className="font-mono font-bold text-[#0033CC]">{confirmedReceipt}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Amount Paid:</span>
                  <span className="font-bold text-[#0B1F51]">KES {Number(course.fee_kes).toLocaleString()}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-slate-500">Study Mode:</span>
                  <span className="font-semibold text-[#0B1F51]">{studyMode}</span>
                </div>
              </div>
              <div className="flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate(`/learn/${course.slug}`);
                  }}
                  className="btn-royal flex-1"
                >
                  Start Learning Now
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/dashboard');
                  }}
                  className="btn-outline-royal flex-1"
                >
                  Student Dashboard
                </button>
              </div>
            </div>
          )}

          {/* MANUAL SUBMITTED STATE */}
          {phase === 'manual_submitted' && (
            <div className="space-y-4 py-4 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FEF9C3] text-[#0B1F51]">
                <Clock className="h-8 w-8" />
              </div>
              <h4 className="font-display text-xl font-extrabold text-[#0B1F51]">
                Manual Paybill Submitted
              </h4>
              <p className="text-sm text-slate-600">{statusMessage}</p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/dashboard');
                }}
                className="btn-royal w-full"
              >
                Go to Student Dashboard
              </button>
            </div>
          )}

          {/* POLLING STATE */}
          {phase === 'polling' && (
            <div className="space-y-4 py-3 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EBF0FF] text-[#0033CC]">
                <Loader2 className="h-9 w-9 animate-spin" />
              </div>
              <h4 className="font-display text-lg font-extrabold text-[#0B1F51]">
                Waiting for M-Pesa PIN Confirmation
              </h4>
              <p className="text-sm text-slate-600">{statusMessage}</p>
              <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-3.5 text-xs text-slate-600">
                <div className="font-semibold text-[#0B1F51]">
                  Polling Daraja Status every 5 seconds ({pollElapsed}s / 60s)
                </div>
                <div className="mt-1 font-mono text-[11px] text-slate-500">
                  CheckoutRequestID: {checkoutRequestId}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopPolling();
                  setTab('paybill');
                  setPhase('idle');
                }}
                className="text-xs font-bold text-[#D32F2F] underline hover:text-[#C62828]"
              >
                Didn’t receive the M-Pesa prompt? Switch to Manual Paybill Fallback
              </button>
            </div>
          )}

          {/* STK PUSH FORM */}
          {tab === 'stk' && !['polling', 'confirmed', 'manual_submitted'].includes(phase) && (
            <form onSubmit={handleStkSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B1F51]">
                  Preferred Study Mode
                </label>
                <select
                  value={studyMode}
                  onChange={(e) => setStudyMode(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-[#0B1F51] focus:border-[#0033CC] focus:outline-none focus:ring-2 focus:ring-[#0033CC]/20"
                >
                  {(course.study_modes || ['Day (Physical)', 'Evening (Online)', 'Weekend (Hybrid)']).map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0B1F51]">
                  Safaricom M-Pesa Phone Number
                </label>
                <div className="relative mt-1.5">
                  <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712 345 678 or 0112 345 678"
                    className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm font-semibold text-[#0B1F51] focus:border-[#0033CC] focus:outline-none focus:ring-2 focus:ring-[#0033CC]/20"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs">
                  <span className="text-slate-500">Accepts 07XX, 01XX, or +2547XX formats</span>
                  {normalizedPreview && (
                    <span className="font-mono font-bold text-[#0033CC]">
                      Normalized: {normalizedPreview}
                    </span>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={phase === 'sending'}
                className="btn-crimson w-full py-3.5 text-sm font-bold uppercase tracking-wider"
              >
                {phase === 'sending' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Sending M-Pesa STK Prompt...
                  </>
                ) : (
                  <>
                    <Smartphone className="h-4 w-4" />
                    Pay KES {Number(course.fee_kes).toLocaleString()} via M-Pesa
                  </>
                )}
              </button>
            </form>
          )}

          {/* MANUAL PAYBILL FALLBACK FORM */}
          {tab === 'paybill' && !['confirmed', 'manual_submitted'].includes(phase) && (
            <form onSubmit={handleManualPaybillSubmit} className="space-y-4">
              {statusMessage && phase === 'timeout' && (
                <div className="rounded-xl border border-[#FACC15] bg-[#FEF9C3] p-3 text-xs font-medium text-[#0B1F51]">
                  {statusMessage}
                </div>
              )}

              <div className="rounded-xl border border-blue-100 bg-[#F8FAFC] p-4 text-sm">
                <div className="font-display text-xs font-extrabold uppercase tracking-wider text-[#0033CC]">
                  Manual M-Pesa Paybill Instructions
                </div>
                <ol className="mt-2 space-y-1.5 text-xs text-slate-700">
                  <li>1. Open M-Pesa &rarr; <strong>Lipa na M-Pesa</strong> &rarr; <strong>Pay Bill</strong></li>
                  <li>
                    2. Business Number:{' '}
                    <strong className="font-mono text-[#0B1F51]">{paybillInfo.paybill_number}</strong>
                  </li>
                  <li>
                    3. Account Number:{' '}
                    <strong className="font-mono text-[#0B1F51]">{paybillInfo.account_number}</strong>
                  </li>
                  <li>
                    4. Amount:{' '}
                    <strong className="font-bold text-[#D32F2F]">
                      KES {Number(paybillInfo.amount_kes).toLocaleString()}
                    </strong>
                  </li>
                </ol>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                    M-Pesa Phone
                  </label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0712345678"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-[#0B1F51]">
                    M-Pesa Receipt Code
                  </label>
                  <input
                    type="text"
                    required
                    value={manualReceipt}
                    onChange={(e) => setManualReceipt(e.target.value.toUpperCase())}
                    placeholder="e.g. TLQ8K9P2M1"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-sm uppercase text-[#0B1F51] focus:border-[#0033CC] focus:outline-none"
                  />
                </div>
              </div>

              <button type="submit" disabled={phase === 'sending'} className="btn-royal w-full py-3 text-sm">
                Submit M-Pesa Reference for Verification
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
