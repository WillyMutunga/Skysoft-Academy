import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';

let cachedLogoDataUrl = null;
async function loadAcademyLogoDataUrl() {
  if (cachedLogoDataUrl) return cachedLogoDataUrl;
  try {
    const resp = await fetch('/logo.jpg');
    const blob = await resp.blob();
    cachedLogoDataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    return cachedLogoDataUrl;
  } catch {
    return null;
  }
}

/**
 * Generates and downloads a publication-grade SkySoft Academy Certificate of Competence PDF
 * styled in Royal Blue (#0033CC), Deep Navy (#0B1F51), Crimson Red (#D32F2F), Vibrant Gold (#FACC15), and White,
 * stamped with a unique SHA-256 verification hash and scannable QR code linked to /verify/:certificateCode.
 */
export async function downloadCertificatePdf(cert) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
  });

  const width = 297;
  const height = 210;
  const verifyUrl = `${window.location.origin}/verify/${cert.certificate_code}`;
  const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
    width: 240,
    margin: 1,
    color: { dark: '#0B1F51', light: '#FFFFFF' },
  });

  // Pure White Canvas
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, width, height, 'F');

  // Outer Royal Blue Frame (#0033CC)
  doc.setDrawColor(0, 51, 204);
  doc.setLineWidth(4.5);
  doc.rect(8, 8, width - 16, height - 16);

  // Inner Gold Accent Frame (#FACC15)
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(1.2);
  doc.rect(13, 13, width - 26, height - 26);

  // Top Royal Blue Institutional Banner
  doc.setFillColor(0, 51, 204);
  doc.rect(14, 14, width - 28, 34, 'F');

  // Gold Accent Strip beneath Banner
  doc.setFillColor(250, 204, 21);
  doc.rect(14, 48, width - 28, 2.5, 'F');

  // Crimson Red Crest Ribbon on top right (#D32F2F)
  doc.setFillColor(211, 47, 47);
  doc.rect(width - 72, 14, 58, 34, 'F');

  // Exact Uncropped SkySoft Academy Crest Logo on White Frame
  const logoDataUrl = await loadAcademyLogoDataUrl();
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(17, 17, 28, 28, 2, 2, 'F');
  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'JPEG', 18, 18, 26, 26);
  }

  // Academy Header Typography
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('SKYSOFT ACADEMY', 50, 29);

  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SCHOOL OF TECHNOLOGY & INNOVATION  •  POWERED BY SKYSOFT SYSTEMS', 50, 37.5);

  // Crest Ribbon Text
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('OFFICIAL CREDENTIAL', width - 43, 25, { align: 'center' });
  doc.setTextColor(250, 204, 21);
  doc.setFontSize(8);
  doc.text('VERIFIED BY REGISTRY', width - 43, 31, { align: 'center' });
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9.5);
  doc.text(cert.certificate_code || 'SSA-2026', width - 43, 39, { align: 'center' });

  // Main Certificate Heading
  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(26);
  doc.text('CERTIFICATE OF COMPETENCE', width / 2, 68, { align: 'center' });

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text('THIS IS TO PROUDLY CERTIFY THAT', width / 2, 79, { align: 'center' });

  // Student Name in Royal Blue
  doc.setTextColor(0, 51, 204);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(25);
  doc.text((cert.student_name || 'SkySoft Scholar').toUpperCase(), width / 2, 95, { align: 'center' });

  // Gold Underline under student name
  doc.setDrawColor(250, 204, 21);
  doc.setLineWidth(1);
  doc.line(75, 99, width - 75, 99);

  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  doc.text(
    'has successfully completed all hands-on coursework, practical modules, and competency assessments for',
    width / 2,
    110,
    { align: 'center' }
  );

  // Course Title in Deep Navy
  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text(cert.course_title || 'Technology Short Course', width / 2, 122, { align: 'center' });

  // Crimson Red Course Detail Pill
  const issuedFormatted = new Date(cert.issued_at || Date.now()).toLocaleDateString('en-KE', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  doc.setFillColor(211, 47, 47);
  doc.roundedRect(78, 128, 141, 10, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text(
    `${cert.course_code || 'SSA-TECH'}   |   ${cert.duration_label || 'Short Course'}   |   Issued ${issuedFormatted}`,
    width / 2,
    134.5,
    { align: 'center' }
  );

  // Signatures
  doc.setDrawColor(11, 31, 81);
  doc.setLineWidth(0.5);
  doc.line(35, 158, 100, 158);
  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Eng. Samuel Kariuki', 67.5, 164, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Academic Registrar, SkySoft Academy', 67.5, 169, { align: 'center' });

  doc.line(132, 158, 197, 158);
  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Director of Innovation', 164.5, 164, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('SkySoft Systems Accreditation Board', 164.5, 169, { align: 'center' });

  // QR Code Box (Right side above footer)
  doc.setDrawColor(0, 51, 204);
  doc.setLineWidth(0.6);
  doc.rect(240, 134, 34, 34);
  doc.addImage(qrDataUrl, 'PNG', 241.5, 135.5, 31, 31);
  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('SCAN TO VERIFY', 257, 172.5, { align: 'center' });

  // Deep Navy Verification Footer Strip
  doc.setFillColor(11, 31, 81);
  doc.rect(14, 176, width - 28, 20, 'F');
  doc.setTextColor(250, 204, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CRYPTOGRAPHIC SHA-256 VERIFICATION FINGERPRINT', 20, 183);

  doc.setTextColor(255, 255, 255);
  doc.setFont('courier', 'normal');
  doc.setFontSize(8);
  doc.text(`SHA-256: ${cert.verification_hash || ''}`, 20, 188.5);

  doc.setFont('helvetica', 'normal');
  doc.setTextColor(219, 234, 254);
  doc.setFontSize(7.8);
  doc.text(`Public Registry URL: ${verifyUrl}`, 20, 193.5);

  doc.save(`SkySoft-Academy-Certificate-${cert.certificate_code}.pdf`);
}

/**
 * Generates and downloads an official SkySoft Academy M-Pesa Payment Receipt PDF.
 */
export async function downloadMpesaReceiptPdf(receipt, student) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const logoDataUrl = await loadAcademyLogoDataUrl();

  // Header Banner
  doc.setFillColor(0, 51, 204);
  doc.rect(0, 0, 210, 40, 'F');
  doc.setFillColor(250, 204, 21);
  doc.rect(0, 40, 210, 2.5, 'F');

  if (logoDataUrl) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(14, 6, 28, 28, 2, 2, 'F');
    doc.addImage(logoDataUrl, 'JPEG', 15, 7, 26, 26);
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  doc.text('SKYSOFT ACADEMY', 47, 19);
  doc.setFontSize(8.5);
  doc.setTextColor(250, 204, 21);
  doc.text('SCHOOL OF TECHNOLOGY & INNOVATION • POWERED BY SKYSOFT SYSTEMS', 47, 27);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(10);
  doc.text('OFFICIAL M-PESA TUITION RECEIPT', 196, 19, { align: 'right' });

  // Status Badge
  const isPaid = receipt.status === 'completed';
  doc.setFillColor(isPaid ? 22 : 211, isPaid ? 163 : 47, isPaid ? 74 : 47);
  doc.roundedRect(150, 48, 42, 9, 2, 2, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text((receipt.status || 'CONFIRMED').toUpperCase(), 171, 54, { align: 'center' });

  doc.setTextColor(11, 31, 81);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`M-Pesa Receipt: ${receipt.mpesa_receipt_number || 'PENDING'}`, 18, 55);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date Issued: ${new Date(receipt.created_at || Date.now()).toLocaleString('en-KE')}`, 18, 63);

  // Details Table
  const rows = [
    ['Student Name', student?.full_name || receipt.student_name || 'Registered Learner'],
    ['Student Email', student?.email || receipt.student_email || '—'],
    ['Course Enrolled', `${receipt.course_title} (${receipt.course_code})`],
    ['Study Mode', receipt.study_mode || 'Evening (Online)'],
    ['M-Pesa Phone Number', receipt.phone_number || '—'],
    ['Payment Channel', receipt.payment_method === 'manual_paybill' ? 'M-Pesa Paybill (522533)' : 'Safaricom Daraja STK Push'],
    ['Account Reference', receipt.account_reference || 'SKYSOFT'],
    ['Checkout Request ID', receipt.checkout_request_id || '—'],
    ['Amount Paid (KES)', `KES ${Number(receipt.amount_kes || 0).toLocaleString()}.00`],
  ];

  let y = 78;
  rows.forEach(([label, value], idx) => {
    doc.setFillColor(idx % 2 === 0 ? 248 : 255, idx % 2 === 0 ? 250 : 255, idx % 2 === 0 ? 252 : 255);
    doc.rect(18, y - 6, 174, 11, 'F');
    doc.setDrawColor(226, 232, 240);
    doc.line(18, y + 5, 192, y + 5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(11, 31, 81);
    doc.text(label, 22, y + 1);

    doc.setFont('helvetica', idx === rows.length - 1 ? 'bold' : 'normal');
    doc.setTextColor(idx === rows.length - 1 ? 0 : 51, idx === rows.length - 1 ? 51 : 65, idx === rows.length - 1 ? 204 : 85);
    doc.text(String(value), 85, y + 1);
    y += 11;
  });

  // Footer
  doc.setFillColor(211, 47, 47);
  doc.rect(0, 272, 210, 25, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('SkySoft Academy — School of Technology & Innovation  |  Powered by SkySoft Systems', 105, 282, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text('admissions@skysoftacademy.ac.ke  •  +254 700 123 456  •  www.skysoftacademy.ac.ke', 105, 289, { align: 'center' });

  doc.save(`SkySoft-Mpesa-Receipt-${receipt.mpesa_receipt_number || receipt.id}.pdf`);
}
