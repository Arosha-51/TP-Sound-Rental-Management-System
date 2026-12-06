const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Equipment = require('../models/Equipment');
const User = require('../models/User');
const PDFDocument = require('pdfkit');
const path = require('path');
const Notification = require('../models/Notification');
const { sendBookingStatusEmail, sendProprietorAlert } = require('../config/mailer');

// ===== BUSINESS CONSTANTS =====
const BUSINESS_NAME = 'T.P. Sound & Musical Gear Rentals';
const BUSINESS_NAME_SHORT = 'T.P. Sound & Musical Gear';
const BUSINESS_LOCATION = 'Kuruwita, Sri Lanka';
const BUSINESS_PHONE = '0715519846';
const BUSINESS_WEBSITE = 'https://tpsound-portal.vercel.app';

// Printable brand palette kept minimal for ink-friendly contract output
const BRAND = {
  accent: '#2e7d42',
  ink: '#111111',
  inkMuted: '#444444',
  line: '#cccccc',
  lineLight: '#e8e8e8',
  bgFill: '#f2f2f2',
  paper: '#ffffff',
  watermark: '#e0e0e0',
};

// A4 page geometry shared by all PDF drawing helpers
const PAGE_MARGIN = 40;
const PAGE_WIDTH = 595.28;
const CONTENT_W = PAGE_WIDTH - PAGE_MARGIN * 2;

// ===== HELPERS =====

// Generates a sequential, unique Booking ID for the current year.
// Counts existing IDs to find the next number, falls back to a timestamp
// suffix if retries are exhausted. Race-safe via follow-up uniqueness checks.
const generateUniqueBookingId = async (maxRetries = 25) => {
  const currentYear = new Date().getFullYear();
  const prefix = `#TP-${currentYear}-`;

  const countThisYear = await Booking.countDocuments({
    bookingId: { $regex: `^${prefix}\\d+$` },
  });

  let nextNum = countThisYear + 1;

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const candidate = prefix + String(nextNum).padStart(3, '0');
    const exists = await Booking.findOne({ bookingId: candidate }).lean();
    if (!exists) return candidate;
    nextNum += 1;
  }

  return `#TP-${currentYear}-${Date.now().toString().slice(-5)}`;
};

// Shared overlap query so availability checks and booking creation
// use identical conflict criteria (Pending, Approved and Active block dates).
const buildOverlapQuery = (equipmentId, start, end) => ({
  equipmentId,
  status: { $in: ['Pending', 'Approved', 'Active'] },
  startDate: { $lte: end },
  endDate: { $gte: start },
});

// Single source of truth for every money display and refund calculation.
// Handles old bookings that are missing rentalFee/securityDeposit fields.
// Old bug: falling back to (totalFee - 5000) with a hardcoded 5000 deposit
// ignored the equipment's real values, so PDFs showed wrong amounts.
// Resolution order:
//   deposit   -> booking.securityDeposit ?? equipment.securityDeposit ?? 5000
//   rentalFee -> booking.rentalFee ?? (equipment.dailyRate * days) ?? (totalFee - deposit)
//   totalFee  -> booking.totalFee ?? (rentalFee + deposit)
const resolveBookingMoney = (booking) => {
  const start = new Date(booking.startDate);
  const end = new Date(booking.endDate);
  const days = !isNaN(start.getTime()) && !isNaN(end.getTime())
    ? Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)))
    : 1;

  const eqDailyRate = booking.equipmentId?.dailyRate || null;
  const eqDeposit = booking.equipmentId?.securityDeposit || null;

  const deposit = booking.securityDeposit
    ?? eqDeposit
    ?? 5000;

  const rentalFee = booking.rentalFee
    ?? (eqDailyRate != null ? eqDailyRate * days : null)
    ?? (booking.totalFee != null ? booking.totalFee - deposit : 0);

  const totalFee = booking.totalFee ?? (rentalFee + deposit);

  return { days, deposit, rentalFee, totalFee };
};

// ===== NOTIFICATION HELPERS (CUSTOMER + ADMIN) =====

// Creates a customer notification without ever breaking the main flow.
const safeCreateNotification = async (data) => {
  try {
    await Notification.create(data);
  } catch (err) {
    console.error('Customer notification failed (non-blocking):', err.message);
  }
};

// Creates a proprietor-facing notification (no user bound to it).
const notifyAdmin = async (data) => {
  try {
    await Notification.create({
      user: null,
      targetRole: 'proprietor',
      type: data.type,
      title: data.title,
      message: data.message,
      bookingId: data.bookingId,
    });
  } catch (err) {
    console.error('Admin notification failed (non-blocking):', err.message);
  }
};

// Wraps the proprietor email sender so failures never break a transaction.
const emailProprietor = async (purpose, data) => {
  try {
    await sendProprietorAlert(purpose, data);
    console.log(`Proprietor email sent -> ${purpose} | ${data.bookingId}`);
  } catch (err) {
    console.error('Proprietor email failed (non-blocking):', err.message);
  }
};

// Checks the customer's email preference; defaults to no-send on any error.
const shouldSendCustomerEmail = async (customerId) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(customerId)) return false;
    const customer = await User.findById(customerId).select('notificationPrefs');
    return customer?.notificationPrefs?.emailAlerts !== false;
  } catch (err) {
    console.error('emailAlerts pref check failed, defaulting to no-send:', err.message);
    return false;
  }
};

// Sends the customer a status email (if allowed) plus an in-app notification.
// Used for approval, rejection, checkout and completion events.
const notifyCustomerStatus = async (
  booking,
  status,
  { customerId, customerName, equipmentName, title, message, extra = {} } = {}
) => {
  const custId = customerId || booking.customerId?._id || booking.customerId;
  const eqName = equipmentName || booking.equipmentId?.name || 'your equipment';
  const name = customerName || booking.customerId?.name || 'Customer';

  try {
    if (await shouldSendCustomerEmail(custId)) {
      const user = await User.findById(custId).select('email');
      if (user?.email) {
        await sendBookingStatusEmail(user.email, name, status, booking.bookingId, eqName, extra);
        console.log(`Status email sent -> ${status} | ${booking.bookingId}`);
      }
    }
  } catch (err) {
    console.error('Status email failed (non-blocking):', err.message);
  }

  await safeCreateNotification({
    user: custId,
    targetRole: 'customer',
    type: status === 'Approved' ? 'booking_approved'
        : status === 'Rejected' ? 'booking_rejected'
        : status === 'Completed' ? 'booking_completed'
        : 'system',
    title,
    message,
    bookingId: booking._id,
  });
};

const formatDateSafe = (d) => {
  const date = d instanceof Date ? d : new Date(d);
  return isNaN(date.getTime())
    ? String(d)
    : date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

// Validates and parses a booking date range. Returns null when dates are
// invalid or the end date is not after the start date.
const parseBookingDates = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime())) return null;
  if (start >= end) return null;
  return { start, end };
};

const calcDays = (start, end) =>
  Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));

// Grants access to proprietors/admins or the customer who owns the booking.
const isOwnerOrAdmin = (req, booking) => {
  if (req.user.role === 'proprietor' || req.user.role === 'admin') return true;
  const bookingCustomerId = booking.customerId?._id || booking.customerId;
  const requestUserId = req.user._id || req.user.id;
  return String(bookingCustomerId) === String(requestUserId);
};

// ===== CHECK-IN SETTLEMENT COPY ENGINE =====

// Builds the customer-facing wording for a check-in based on the outcome:
// late fees, damage, early return, or a clean on-time return.
// Keeps email, notification and UI copy consistent from a single source.
const getCheckInStatusCopy = (booking, { lateFee, overdueDays, damage, netRefund, deposit, returnedEarly, onTime }) => {
  const penaltyParts = [];
  if (lateFee > 0) {
    penaltyParts.push(`LKR ${lateFee.toLocaleString()} late fee (${overdueDays} day${overdueDays > 1 ? 's' : ''} overdue)`);
  }
  if (damage > 0) {
    penaltyParts.push(`LKR ${damage.toLocaleString()} damage charges`);
  }
  const deductionText = penaltyParts.join(' + ');

  if (lateFee > 0) {
    const heading = damage > 0
      ? 'Return Processed — Late Fee & Damage Charges'
      : 'Return Received — Late Fee Applied';
    const body = `Your booking ${booking.bookingId} was returned ${overdueDays} day${overdueDays > 1 ? 's' : ''} after the due date.`
      + (damage > 0 ? ` Damage charges were also applied.` : '')
      + ` Deductions: ${deductionText}. Net refund: LKR ${netRefund.toLocaleString()}.`;
    return {
      heading,
      headingIcon: damage > 0 ? '⚠️' : '⏰',
      body,
      plainBody: `Your booking ${booking.bookingId} has been checked in.\n${body}\nDeductions: ${deductionText}.\nNet refund: LKR ${netRefund.toLocaleString()}.`,
      notificationType: 'return_processed',
      notificationTitle: `${heading} ${damage > 0 ? '⚠️' : '⏰'}`,
      notificationMessage: `Your booking ${booking.bookingId} has been checked in. Deductions: ${deductionText}. Net refund: LKR ${netRefund.toLocaleString()}.`,
      hasPenalty: true,
      bannerText: 'Penalties applied — verify bill before refunding 💸',
    };
  }

  if (damage > 0) {
    const body = `Your booking ${booking.bookingId} was returned on time. However, damage charges of LKR ${damage.toLocaleString()}`
      + `${booking.damageDescription ? ` (${booking.damageDescription})` : ''} were applied.`
      + ` Net refund: LKR ${netRefund.toLocaleString()}.`;
    return {
      heading: 'Return Processed — Damage Charges Applied',
      body,
      plainBody: `Your booking ${booking.bookingId} has been checked in.\nReturned on time. Damage charges applied: LKR ${damage.toLocaleString()}.`
        + `${booking.damageDescription ? `\nDamage noted: ${booking.damageDescription}.` : ''}\nNet refund: LKR ${netRefund.toLocaleString()}.`,
      notificationType: 'return_processed',
      notificationTitle: 'Return Processed — Damage Charges 🛠️',
      notificationMessage: `Return on time — but LKR ${damage.toLocaleString()} damage charges were applied. Net refund: LKR ${netRefund.toLocaleString()}.`,
      hasPenalty: true,
      bannerText: 'Damage charges applied — verify bill before refunding 🛠️',
    };
  }

  if (returnedEarly) {
    const body = `Great! Your booking ${booking.bookingId} was returned BEFORE the due date — no late fees, no charges.`
      + ` Your full deposit of LKR ${deposit.toLocaleString()} will be refunded. Thank you!`;
    return {
      heading: 'Returned Early — Full Refund',
      body,
      plainBody: `Your booking ${booking.bookingId} has been checked in.\nReturned before the due date — no penalties.\nFull deposit of LKR ${deposit.toLocaleString()} will be refunded.`,
      notificationType: 'booking_completed',
      notificationTitle: 'Returned Early — Full Refund 🎉',
      notificationMessage: `Returned before the due date — no penalties. Full deposit of LKR ${deposit.toLocaleString()} will be refunded.`,
      hasPenalty: false,
      bannerText: null,
    };
  }

  const body = `Your booking ${booking.bookingId} has been returned on time — no charges applied.`
    + ` Your full deposit of LKR ${deposit.toLocaleString()} will be refunded. Thank you for choosing ${BUSINESS_NAME}!`;
  return {
    heading: 'Return Successful',
    body,
    plainBody: `Your booking ${booking.bookingId} has been returned on time.\nFull deposit of LKR ${deposit.toLocaleString()} will be refunded.\nThank you for choosing ${BUSINESS_NAME}.`,
    notificationType: 'booking_completed',
    notificationTitle: 'Return Successful ✅',
    notificationMessage: `Your booking ${booking.bookingId} was returned on time. Full deposit of LKR ${deposit.toLocaleString()} will be refunded.`,
    hasPenalty: false,
    bannerText: null,
  };
};

// ===== PRINT-FRIENDLY PDF CONTRACT (MINIMAL COLORS + WATERMARK) =====

// Draws a faint diagonal "T.P. SOUND / RENTAL CONTRACT" watermark word
// behind the document body on each page for authenticity.
const drawWatermark = (doc) => {
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const cx = pageW / 2;
  const cy = pageH / 2;

  doc.save();
  doc.opacity(0.55);
  doc.translate(cx, cy);
  doc.rotate(-35, { origin: [0, 0] });

  const wm = 'T.P. SOUND';
  doc.font('Helvetica-Bold').fontSize(70).fillColor(BRAND.watermark);
  doc.text(wm, -doc.widthOfString(wm) / 2, 0);

  doc.font('Helvetica').fontSize(22).fillColor(BRAND.watermark);
  const sub = 'RENTAL CONTRACT';
  doc.text(sub, -doc.widthOfString(sub) / 2, 62);

  doc.opacity(1);
  doc.restore();
};

// Renders the letterhead: accent bar, logo (if the asset exists), business
// info, issue date, booking ID strip, and returns the next Y cursor position.
const drawHeader = (doc, booking) => {
  const M = PAGE_MARGIN;
  const W = CONTENT_W;

  doc.save();
  doc.rect(M, M, W, 3).fill(BRAND.accent);
  doc.restore();

  const logoPath = path.join(__dirname, '../assets/logo.png');
  let logoDrawn = false;
  try {
    doc.image(logoPath, M, M + 14, { fit: [50, 50] });
    logoDrawn = true;
  } catch (err) {
    console.warn('Logo asset missing — header renders without logo:', err.message);
  }

  const textX = logoDrawn ? M + 62 : M;

  doc.fontSize(16).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text('T.P. SOUND & MUSICAL GEAR RENTALS', textX, M + 20, { width: W - (textX - M) - 140 });

  doc.fontSize(8.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text(`${BUSINESS_LOCATION}   •   ${BUSINESS_PHONE}`, textX, M + 40);

  doc.fontSize(8).font('Helvetica-Bold').fillColor(BRAND.accent)
    .text('RENTAL AGREEMENT', M + W - 130, M + 6, { width: 130, align: 'right' });
  doc.fontSize(7.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text(`Issued: ${formatDateSafe(new Date())}`, M + W - 130, M + 20, { width: 130, align: 'right' });

  const y1 = M + 74;
  doc.moveTo(M, y1).lineTo(M + W, y1).lineWidth(1).strokeColor(BRAND.line).stroke();

  doc.fontSize(9).font('Helvetica-Bold').fillColor(BRAND.inkMuted)
    .text('BOOKING ID', M, y1 + 10);
  doc.fontSize(11).font('Helvetica-Bold').fillColor(BRAND.accent)
    .text(booking.bookingId || '—', M + 70, y1 + 9);

  doc.fontSize(8.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text('This document is a legally binding rental agreement.', M + W - 280, y1 + 10, {
      width: 280, align: 'right',
    });

  return y1 + 34;
};

// Small-accent section heading helper for the terms block.
const drawSectionHeading = (doc, text, x, y) => {
  doc.fontSize(10).font('Helvetica-Bold').fillColor(BRAND.ink).text(text.toUpperCase(), x, y);
  const w = doc.widthOfString(text.toUpperCase());
  doc.save();
  doc.rect(x, y + 12, Math.min(w, 200), 2).fill(BRAND.accent);
  doc.restore();
  return y + 22;
};

// Renders a bordered info card (customer or rental details) as label rows.
const drawInfoCard = (doc, title, rows, x, y, w, h) => {
  doc.save();
  doc.roundedRect(x, y, w, h, 6).fill(BRAND.bgFill);
  doc.roundedRect(x, y, w, h, 6).lineWidth(0.8).stroke(BRAND.line);
  doc.restore();

  doc.fontSize(8.5).font('Helvetica-Bold').fillColor(BRAND.accent)
    .text(title.toUpperCase(), x + 12, y + 9);

  let cy = y + 27;
  rows.forEach(([label, value], idx) => {
    doc.fontSize(8).font('Helvetica-Bold').fillColor(BRAND.inkMuted)
      .text(label, x + 12, cy);
    doc.fontSize(9).font('Helvetica').fillColor(BRAND.ink)
      .text(value || 'N/A', x + 58, cy - 1, { width: w - 70 });
    if (idx < rows.length - 1) {
      doc.save();
      doc.moveTo(x + 12, cy + 13).lineTo(x + w - 12, cy + 13)
        .lineWidth(0.5).strokeColor(BRAND.lineLight).stroke();
      doc.restore();
    }
    cy += 19;
  });
};

// Draws the single-row equipment line-item table.
// Uses resolveBookingMoney so the AMOUNT column stays correct even for
// legacy bookings missing financial fields.
const drawEquipmentTable = (doc, booking, startY) => {
  const M = PAGE_MARGIN;
  const W = CONTENT_W;
  const PAD = 12;

  const cols = [
    { label: 'DESCRIPTION', x: M + PAD,                        width: 185, align: 'left'  },
    { label: 'CODE',        x: M + PAD + 185 + 10,             width: 70,  align: 'left'  },
    { label: 'RATE/DAY',    x: M + PAD + 185 + 10 + 70 + 10,   width: 85,  align: 'right' },
    { label: 'DAYS',        x: M + PAD + 185 + 10 + 70 + 10 + 85 + 10, width: 40, align: 'right' },
    { label: 'AMOUNT',      x: M + W - PAD - 85,               width: 85,  align: 'right' },
  ];
  const headH = 22;
  const rowH = 30;

  doc.save();
  doc.rect(M, startY, W, headH).fill(BRAND.bgFill);
  doc.rect(M, startY, W, headH).lineWidth(0.8).stroke(BRAND.line);
  doc.moveTo(M, startY + headH).lineTo(M + W, startY + headH).lineWidth(1).strokeColor(BRAND.ink).stroke();
  doc.restore();

  cols.forEach((c) => {
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor(BRAND.ink)
      .text(c.label, c.x, startY + 8, { width: c.width, align: c.align === 'right' ? 'right' : 'left' });
  });

  const rowY = startY + headH;

  const { days, rentalFee } = resolveBookingMoney(booking);

  doc.save();
  doc.rect(M, rowY, W, rowH).fill('#ffffff');
  doc.moveTo(M, rowY + rowH).lineTo(M + W, rowY + rowH).lineWidth(0.8).strokeColor(BRAND.line).stroke();
  doc.moveTo(M, rowY).lineTo(M, rowY + rowH).lineWidth(0.8).strokeColor(BRAND.line).stroke();
  doc.moveTo(M + W, rowY).lineTo(M + W, rowY + rowH).lineWidth(0.8).strokeColor(BRAND.line).stroke();
  doc.restore();

  doc.fontSize(9).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text(booking.equipmentId?.name || 'N/A', cols[0].x, rowY + 9, { width: cols[0].width });
  doc.fontSize(7.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text(`Category: ${booking.equipmentId?.category || '—'}`, cols[0].x, rowY + 20, { width: cols[0].width });

  doc.fontSize(9).font('Helvetica').fillColor(BRAND.ink)
    .text(booking.equipmentId?.equipmentCode || 'N/A', cols[1].x, rowY + 11, { width: cols[1].width });

  doc.fontSize(9).font('Helvetica').fillColor(BRAND.ink)
    .text(`LKR ${(booking.equipmentId?.dailyRate || 0).toLocaleString()}`, cols[2].x, rowY + 11, { width: cols[2].width, align: 'right' });

  doc.fontSize(9).font('Helvetica').fillColor(BRAND.ink)
    .text(String(days), cols[3].x, rowY + 11, { width: cols[3].width, align: 'right' });

  doc.fontSize(9.5).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text(`LKR ${rentalFee.toLocaleString()}`, cols[4].x, rowY + 11, { width: cols[4].width, align: 'right' });

  return rowY + rowH + 8;
};

// Renders the financial summary card (rental fee + deposit + total advance),
// consistent with the money values shown in the equipment table.
const drawSummaryCard = (doc, booking, startY) => {
  const M = PAGE_MARGIN;
  const W = CONTENT_W;
  const cardW = 290;
  const cardX = M + W - cardW;
  const lineH = 17;
  const padT = 12;
  const cardH = padT + 20 + lineH * 2 + 10 + 28 + 12;

  const { rentalFee, deposit, totalFee } = resolveBookingMoney(booking);

  doc.save();
  doc.roundedRect(cardX, startY, cardW, cardH, 6).fill(BRAND.bgFill);
  doc.roundedRect(cardX, startY, cardW, cardH, 6).lineWidth(0.8).stroke(BRAND.line);
  doc.restore();

  let y = startY + padT;

  doc.fontSize(8.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text('Total Rental Fee', cardX + 14, y);
  doc.fontSize(9).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text(`LKR ${rentalFee.toLocaleString()}`, cardX + 14, y, { width: cardW - 28, align: 'right' });
  y += lineH;

  doc.fontSize(8.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text('Refundable Security Deposit', cardX + 14, y);
  doc.fontSize(9).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text(`LKR ${deposit.toLocaleString()}`, cardX + 14, y, { width: cardW - 28, align: 'right' });
  y += lineH + 8;

  doc.save();
  doc.moveTo(cardX + 14, y).lineTo(cardX + cardW - 14, y).lineWidth(0.8).strokeColor(BRAND.ink).stroke();
  doc.restore();

  y += 8;
  doc.fontSize(9.5).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text('TOTAL ADVANCE PAYABLE', cardX + 14, y);
  doc.fontSize(11).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text(`LKR ${totalFee.toLocaleString()}`, cardX + 14, y - 1, { width: cardW - 28, align: 'right' });

  return startY + cardH;
};

// Numbered terms and conditions block for the contract.
const drawTerms = (doc, startY) => {
  const M = PAGE_MARGIN;
  const textW = CONTENT_W - 16;
  let y = drawSectionHeading(doc, 'Terms & Conditions', M, startY);

  const terms = [
    'The equipment must be returned on or before the agreed end date stated in this agreement.',
    'Late returns are subject to a penalty calculated at the daily rental rate per overdue day.',
    'The customer is liable for any damage, loss, or missing components of the rented equipment.',
    'The security deposit will be refunded after deducting any applicable penalties or damage charges.',
    'This agreement is governed by the rental policies of T.P. Sound & Musical Gear Rentals.',
  ];

  terms.forEach((t, i) => {
    const numY = y + i * 16;
    doc.fontSize(8).font('Helvetica-Bold').fillColor(BRAND.accent)
      .text(`${i + 1}.`, M, numY);
    doc.fontSize(8.5).font('Helvetica').fillColor(BRAND.inkMuted)
      .text(t, M + 16, numY, { width: textW });
  });

  return y + terms.length * 16;
};

// Signature lines anchored near the bottom of the page.
const drawSignatures = (doc, startY) => {
  const M = PAGE_MARGIN;
  const W = CONTENT_W;
  const y = Math.max(startY + 30, 680);

  doc.save();
  doc.moveTo(M, y).lineTo(M + 200, y).lineWidth(1).strokeColor(BRAND.ink).stroke();
  doc.restore();
  doc.fontSize(8.5).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text('PROPRIETOR SIGNATURE', M, y + 6);
  doc.fontSize(7.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text(BUSINESS_NAME_SHORT, M, y + 17);

  const x2 = M + W - 200;
  doc.save();
  doc.moveTo(x2, y).lineTo(x2 + 200, y).lineWidth(1).strokeColor(BRAND.ink).stroke();
  doc.restore();
  doc.fontSize(8.5).font('Helvetica-Bold').fillColor(BRAND.ink)
    .text('CUSTOMER SIGNATURE', x2, y + 6);
  doc.fontSize(7.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text('Name / NIC verification required', x2, y + 17);
};

const drawFooter = (doc, booking) => {
  const M = PAGE_MARGIN;
  const W = CONTENT_W;
  const y = doc.page.height - 55;

  doc.moveTo(M, y - 10).lineTo(M + W, y - 10).lineWidth(1).strokeColor(BRAND.line).stroke();

  doc.fontSize(7.5).font('Helvetica').fillColor(BRAND.inkMuted)
    .text(`Questions? Contact us at ${BUSINESS_PHONE}  •  ${booking.bookingId}`, M, y, { width: W, align: 'center' });
};

// ===== CHECK AVAILABILITY =====

// Public endpoint for the booking form: validates the input and date range,
// blocks maintenance items, and reports any conflicting booking.
const checkAvailability = async (req, res) => {
  try {
    const { equipmentId, startDate, endDate } = req.body;

    if (!equipmentId || !startDate || !endDate) {
      return res.status(400).json({
        available: false,
        message: 'Equipment ID, Start date and End date are required',
      });
    }

    if (!mongoose.Types.ObjectId.isValid(equipmentId)) {
      return res.status(400).json({
        available: false,
        message: 'Invalid Equipment ID format',
      });
    }

    const dates = parseBookingDates(startDate, endDate);
    if (!dates) {
      return res.status(400).json({
        available: false,
        message: 'Invalid date range (check format / start < end)',
      });
    }

    const equipment = await Equipment.findById(equipmentId);
    if (!equipment) {
      return res.status(404).json({ available: false, message: 'Equipment not found' });
    }

    if (equipment.status === 'Under Maintenance') {
      return res.status(200).json({
        available: false,
        message: 'This equipment is currently under maintenance.',
      });
    }

    const conflict = await Booking.findOne(
      buildOverlapQuery(equipmentId, dates.start, dates.end)
    );

    if (conflict) {
      return res.status(200).json({
        available: false,
        message: 'This equipment is already booked for the selected dates.',
        conflict: conflict.bookingId,
      });
    }

    res.status(200).json({
      available: true,
      message: 'Equipment is available for the selected dates.',
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ available: false, message: error.message });
  }
};

// ===== CREATE BOOKING =====

// Creates a booking with retry logic: if a concurrent insert wins the
// unique bookingId race, regenerate and retry until success or maxRetries.
const createBookingWithIdSafe = async (payload, maxRetries = 3) => {
  for (let i = 0; i < maxRetries; i++) {
    try {
      const bookingId = await generateUniqueBookingId();
      return await Booking.create({ ...payload, bookingId });
    } catch (err) {
      if (err.code === 11000 && err.message?.includes('bookingId')) continue;
      throw err;
    }
  }
  throw new Error('Could not generate a unique Booking ID. Please try again.');
};

// Core booking creation flow: validates dates and IDs, prevents double
// bookings, computes rentalFee/deposit/totalFee, persists the booking,
// then fires customer, admin and email notifications (all non-blocking).
const createBooking = async (req, res) => {
  try {
    const { customerId, equipmentId, startDate, endDate } = req.body;

    if (!startDate || !endDate) {
      return res.status(400).json({ message: 'Start date and End date are required' });
    }
    if (!customerId || !equipmentId) {
      return res.status(400).json({ message: 'Customer ID and Equipment ID are required' });
    }

    if (!mongoose.Types.ObjectId.isValid(equipmentId)) {
      return res.status(400).json({ message: 'Invalid Equipment ID format' });
    }
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      return res.status(400).json({ message: 'Invalid Customer ID format' });
    }

    const dates = parseBookingDates(startDate, endDate);
    if (!dates) {
      return res.status(400).json({
        message: isNaN(new Date(startDate).getTime()) || isNaN(new Date(endDate).getTime())
          ? 'Invalid date format'
          : 'End date must be after Start date',
      });
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (dates.start < today) {
      return res.status(400).json({ message: 'Start date cannot be a past date' });
    }

    const [equipment, customer] = await Promise.all([
      Equipment.findById(equipmentId),
      User.findById(customerId),
    ]);

    if (!equipment) return res.status(404).json({ message: 'Equipment not found' });
    if (!customer) return res.status(404).json({ message: 'Customer not found' });
    if (equipment.status === 'Under Maintenance') {
      return res.status(400).json({
        message: 'This equipment is under maintenance and cannot be booked',
      });
    }

    const conflict = await Booking.findOne(
      buildOverlapQuery(equipmentId, dates.start, dates.end)
    );
    if (conflict) {
      return res.status(400).json({
        message: 'Equipment is already booked for these dates!',
        conflict: conflict.bookingId,
      });
    }

    const days = calcDays(dates.start, dates.end);
    const rentalFee = equipment.dailyRate * days;
    const deposit = equipment.securityDeposit || 5000;
    const totalFee = rentalFee + deposit;

    const booking = await createBookingWithIdSafe({
      customerId,
      equipmentId,
      startDate: dates.start,
      endDate: dates.end,
      rentalFee,
      securityDeposit: deposit,
      totalFee,
    });

    const customerName = customer.name || 'A customer';

    await safeCreateNotification({
      user: customer._id,
      targetRole: 'customer',
      type: 'booking_submitted',
      title: 'Booking Request Submitted 📝',
      message: `Your booking ${booking.bookingId} has been received and is pending approval. We'll notify you once it's reviewed.`,
      bookingId: booking._id,
    });

    await Promise.all([
      notifyAdmin({
        type: 'booking_submitted',
        title: 'New Booking Request 🛎️',
        message: `${customerName} requested "${equipment.name}" (${booking.bookingId}) for ${startDate} → ${endDate}. LKR ${totalFee.toLocaleString()} advance payable. Approve/Reject from the dashboard.`,
        bookingId: booking._id,
      }),
      emailProprietor('booking_submitted', {
        businessName: BUSINESS_NAME_SHORT,
        customerName,
        customerPhone: customer.phone || '',
        equipmentName: equipment.name,
        bookingId: booking.bookingId,
        startDate: formatDateSafe(dates.start),
        endDate: formatDateSafe(dates.end),
        totalFee,
        bannerText: 'Action Required: Approve or Reject this request',
        website: BUSINESS_WEBSITE,
      }),
    ]);

    res.status(201).json(booking);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
};

// ===== GET ALL BOOKINGS (ADMIN) =====

// Owner: fixed NIC missing in admin booking details.
// Fixed NIC missing from the customer populate select — the admin details
// modal showed "N/A" while the PDF (full populate) showed it correctly.
// Populates securityDeposit as well so money fallbacks have real data.
const getBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({})
      .sort({ createdAt: -1 })
      .populate('customerId', 'name email phone nic')
      .populate('equipmentId', 'name dailyRate category securityDeposit');
    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== UPDATE BOOKING STATUS =====

// Status transition engine with an explicit state machine map, a
// re-validation of date conflicts on approval, equipment status side
// effects, and customer/admin/email notifications for each transition.
const updateBookingStatus = async (req, res) => {
  try {
    const { status, reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid Booking ID format' });
    }

    const validStatuses = ['Pending', 'Approved', 'Rejected', 'Active', 'Completed'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: 'Invalid status value' });
    }

    const booking = await Booking.findById(req.params.id)
      .populate('customerId', 'name phone')
      .populate('equipmentId', 'name');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const allowedTransitions = {
      Pending: ['Approved', 'Rejected'],
      Approved: ['Active', 'Rejected'],
      Active: ['Completed'],
      Rejected: [],
      Completed: [],
      Cancelled: [],
    };

    if (!allowedTransitions[booking.status]?.includes(status)) {
      return res.status(400).json({
        message: `Cannot change status from '${booking.status}' to '${status}'`,
      });
    }

    if (status === 'Approved' && booking.status === 'Pending') {
      const conflict = await Booking.findOne({
        _id: { $ne: booking._id },
        equipmentId: booking.equipmentId?._id || booking.equipmentId,
        status: { $in: ['Approved', 'Active'] },
        startDate: { $lte: booking.endDate },
        endDate: { $gte: booking.startDate },
      });
      if (conflict) {
        return res.status(400).json({
          message: 'Cannot approve — another booking already confirmed for these dates!',
          conflict: conflict.bookingId,
        });
      }
    }

    booking.status = status;
    if (status === 'Rejected' && reason) booking.rejectionReason = reason;
    await booking.save();

    const eqId = booking.equipmentId?._id || booking.equipmentId;

    if (status === 'Active') {
      await Equipment.findByIdAndUpdate(eqId, { status: 'Rented' });
    }
    if (status === 'Completed') {
      await Equipment.findByIdAndUpdate(eqId, { status: 'Available' });
    }

    if (status === 'Approved') {
      await notifyCustomerStatus(booking, 'Approved', {
        title: 'Booking Approved! 🎉',
        message: `Great news! Your booking ${booking.bookingId} (${booking.equipmentId?.name || 'equipment'}) has been approved. Please visit our shop to collect your gear.`,
        extra: { hasPenalty: false },
      });
    } else if (status === 'Rejected') {
      await notifyCustomerStatus(booking, 'Rejected', {
        title: 'Booking Rejected',
        message: `Unfortunately, your booking ${booking.bookingId} was rejected.${reason ? ` Reason: ${reason}.` : ''} Please contact us for more details.`,
        extra: { reason, hasPenalty: false },
      });
    } else if (status === 'Active') {
      await notifyCustomerStatus(booking, 'Active', {
        title: 'Gear Checked Out 🎸',
        message: `Your rental ${booking.bookingId} is now active. Enjoy the gear and return it on time!`,
        extra: { hasPenalty: false },
      });
    } else if (status === 'Completed') {
      await notifyCustomerStatus(booking, 'Completed', {
        title: 'Rental Completed ✅',
        message: `Your rental ${booking.bookingId} has been completed. Thank you for choosing ${BUSINESS_NAME}!`,
        extra: { hasPenalty: false },
      });
      await emailProprietor('return_processed', {
        businessName: BUSINESS_NAME_SHORT,
        adminCaption: 'Status manually marked as Completed (no penalty calculation was run).',
        customerName: booking.customerId?.name || 'Customer',
        customerPhone: booking.customerId?.phone || '',
        equipmentName: booking.equipmentId?.name || 'Equipment',
        bookingId: booking.bookingId,
        settlementLines: [],
        hasPenalty: false,
        bannerText: null,
        netRefund: null,
        fullDeposit: null,
        website: BUSINESS_WEBSITE,
      });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error(error);
    res.status(400).json({ message: error.message });
  }
};

// ===== GENERATE PDF CONTRACT (PRINT-FRIENDLY + WATERMARK) =====

// Streams a PDF rental agreement for a booking. Access is restricted to
// admins or the owning customer. Tracks whether the PDF stream already
// started so errors before streaming return JSON, and after just terminate.
const generatePdfContract = async (req, res) => {
  let docStarted = false;

  try {
    const booking = await Booking.findById(req.params.id)
      .populate('customerId')
      .populate('equipmentId');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (!isOwnerOrAdmin(req, booking)) {
      return res.status(403).json({
        message: 'You can only download contracts for your own bookings.',
      });
    }

    const doc = new PDFDocument({ margin: PAGE_MARGIN, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=Contract-${encodeURIComponent(booking.bookingId)}.pdf`
    );
    doc.pipe(res);
    docStarted = true;

    drawWatermark(doc);

    const cursor = drawHeader(doc, booking);

    doc.fontSize(18).font('Helvetica-Bold').fillColor(BRAND.ink)
      .text('EQUIPMENT RENTAL AGREEMENT', PAGE_MARGIN, cursor, { width: CONTENT_W, align: 'center' });
    doc.fontSize(8).font('Helvetica').fillColor(BRAND.inkMuted)
      .text('— OFFICIAL CONTRACT DOCUMENT —', PAGE_MARGIN, cursor + 21, { width: CONTENT_W, align: 'center' });

    const cardsY = cursor + 46;
    const outerW = CONTENT_W - 20;
    const cardW = outerW / 2;

    drawInfoCard(doc, 'Customer Details', [
      ['Name', booking.customerId?.name],
      ['NIC', booking.customerId?.nic],
      ['Phone', booking.customerId?.phone],
    ], PAGE_MARGIN, cardsY, cardW, 90);

    drawInfoCard(doc, 'Rental Details', [
      ['Booking ID', booking.bookingId],
      ['Start Date', formatDateSafe(booking.startDate)],
      ['End Date', formatDateSafe(booking.endDate)],
    ], PAGE_MARGIN + cardW + 20, cardsY, cardW, 90);

    const tableY = cardsY + 110;
    const afterTable = drawEquipmentTable(doc, booking, tableY);

    drawSummaryCard(doc, booking, afterTable + 8);

    const termsY = afterTable + 150;
    const afterTerms = drawTerms(doc, termsY);

    drawSignatures(doc, afterTerms);
    drawFooter(doc, booking);

    doc.end();

    await safeCreateNotification({
      user: booking.customerId?._id || booking.customerId,
      targetRole: 'customer',
      type: 'contract_generated',
      title: 'Contract Generated 📄',
      message: `Rental contract for your booking ${booking.bookingId} is ready. You can view it from My Bookings.`,
      bookingId: booking._id,
    });
  } catch (error) {
    console.error(error);
    if (!docStarted) {
      return res.status(500).json({ message: 'Error generating PDF' });
    }
    if (!res.writableEnded) res.end();
  }
};

// ===== PROCESS CHECK-IN (LATE FEE + NET REFUND) =====

// Handles equipment returns for Active rentals: computes overdue days and
// late fees from the equipment's daily rate, applies optional damage
// charges, nets them against the deposit, marks the booking Completed,
// frees the equipment, and notifies customer and admin (email + in-app).
const checkInBooking = async (req, res) => {
  try {
    const { damageCharges, damageDescription } = req.body;
    const bookingId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid Booking ID format' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('equipmentId')
      .populate('customerId', 'name phone email');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status !== 'Active') {
      return res.status(400).json({
        message: `Only Active rentals can be checked in. This booking is '${booking.status}'.`,
      });
    }

    const endDate = new Date(booking.endDate);
    endDate.setHours(23, 59, 59, 999);
    const actualReturnDate = new Date();
    const timeDiff = actualReturnDate.getTime() - endDate.getTime();
    const overdueDays = timeDiff > 0 ? Math.ceil(timeDiff / (1000 * 3600 * 24)) : 0;
    const returnedEarly = actualReturnDate < new Date(booking.endDate);
    const onTime = !returnedEarly && overdueDays === 0;

    // Same money resolution helper as the PDF, so the refund is based on
    // the deposit the customer actually paid, never a silent 5000 fallback.
    const { deposit } = resolveBookingMoney(booking);

    const dailyRate = booking.equipmentId?.dailyRate || 0;
    const lateFee = overdueDays * dailyRate;
    const damage = Math.max(0, Number(damageCharges) || 0);
    const netRefund = Math.max(0, deposit - lateFee - damage);

    const hasPenalty = lateFee > 0 || damage > 0;

    booking.actualReturnDate = actualReturnDate;
    booking.overdueDays = overdueDays;
    booking.lateFee = lateFee;
    booking.damageCharges = damage;
    booking.damageDescription = damageDescription || '';
    booking.netRefund = netRefund;
    booking.status = 'Completed';
    await booking.save();

    await Equipment.findByIdAndUpdate(booking.equipmentId._id, { status: 'Available' });

    const copy = getCheckInStatusCopy(booking, {
      lateFee, overdueDays, damage, netRefund, deposit, returnedEarly, onTime,
    });
    const customerId = booking.customerId?._id || booking.customerId;

    // Customer email settlement notice
    try {
      if (await shouldSendCustomerEmail(customerId)) {
        const user = await User.findById(customerId).select('email name');
        if (user?.email) {
          await sendBookingStatusEmail(
            user.email,
            user.name || 'Customer',
            'Completed',
            booking.bookingId,
            booking.equipmentId?.name || 'your equipment',
            {
              heading: copy.heading,
              reason: copy.plainBody,
              bannerText: copy.bannerText,
              hasPenalty,
              businessName: BUSINESS_NAME_SHORT,
              website: BUSINESS_WEBSITE,
            }
          );
          console.log(`Check-In email sent -> ${copy.heading} | ${booking.bookingId}`);
        } else {
          console.warn(`Check-In email skipped — no email for booking ${booking.bookingId}`);
        }
      } else {
        console.log(`Check-In email skipped (Email Alerts off) -> ${booking.bookingId}`);
      }
    } catch (err) {
      console.error('Check-In email failed (non-blocking):', err.message);
    }

    // Customer in-app notification
    await safeCreateNotification({
      user: customerId,
      targetRole: 'customer',
      type: copy.notificationType,
      title: copy.notificationTitle,
      message: copy.notificationMessage,
      bookingId: booking._id,
    });

    // Admin in-app notification + settlement alert email
    const settlementLines = [];
    if (lateFee > 0) {
      settlementLines.push({
        label: 'Late Fee',
        value: `LKR ${lateFee.toLocaleString()} (${overdueDays}d overdue)`,
        accent: true,
      });
    }
    if (damage > 0) {
      settlementLines.push({
        label: 'Damage Charges',
        value: `LKR ${damage.toLocaleString()}${booking.damageDescription ? ` — ${booking.damageDescription}` : ''}`,
        accent: true,
      });
    }
    if (netRefund > 0) {
      settlementLines.push({
        label: 'Net Refund',
        value: `LKR ${netRefund.toLocaleString()}`,
        accent: false,
      });
    }

    let adminInAppTitle;
    let adminCaption;
    if (lateFee > 0) {
      adminInAppTitle = damage > 0 ? 'Late Return + Damage ⚠️' : 'Late Return ⏰';
      adminCaption = `Staff confirmed return processed with deductions. Confirm the settlement amount at the shop.`;
    } else if (damage > 0) {
      adminInAppTitle = 'Return Processed — Damage Charges 🛠️';
      adminCaption = `Return was processed on time but damage charges were applied. Confirm the settlement amount at the shop.`;
    } else if (returnedEarly) {
      adminInAppTitle = 'Returned Early 🎉';
      adminCaption = `Great! Customer returned EARLY and no charges applied. Full deposit to be refunded.`;
    } else {
      adminInAppTitle = 'Gear Returned On Time ✅';
      adminCaption = `Smooth return — no charges. Full deposit to be refunded at the shop.`;
    }

    await Promise.all([
      notifyAdmin({
        type: 'return_processed',
        title: adminInAppTitle,
        message: `${booking.equipmentId?.name || 'Equipment'} returned for ${booking.bookingId}. ` +
          (hasPenalty
            ? `Deductions applied. Net refund: LKR ${netRefund.toLocaleString()}.`
            : `No penalties. Full deposit LKR ${deposit.toLocaleString()} to be refunded.`),
        bookingId: booking._id,
      }),
      emailProprietor('return_processed', {
        businessName: BUSINESS_NAME_SHORT,
        adminCaption,
        customerName: booking.customerId?.name || 'Customer',
        customerPhone: booking.customerId?.phone || '',
        equipmentName: booking.equipmentId?.name || 'Equipment',
        bookingId: booking.bookingId,
        settlementLines,
        hasPenalty,
        bannerText: hasPenalty ? copy.bannerText : null,
        netRefund,
        fullDeposit: !hasPenalty ? deposit : null,
        deposit,
        website: BUSINESS_WEBSITE,
      }),
    ]);

    res.status(200).json({
      message: 'Check-In successful',
      data: {
        bookingId: booking.bookingId,
        overdueDays,
        lateFee,
        damage,
        netRefund,
        status: booking.status,
        returnedEarly,
        onTime,
        hasPenalty,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== TRACK BOOKING =====

// Public lookup by either a Mongo ObjectId or a human booking ID like
// "#TP-2026-045". A missing "#" prefix is tolerated.
const trackBooking = async (req, res) => {
  try {
    let searchId = req.params.bookingId || '';

    if (!searchId.startsWith('#')) searchId = '#' + searchId;

    if (mongoose.Types.ObjectId.isValid(req.params.bookingId)) {
      const byId = await Booking.findById(req.params.bookingId)
        .populate('customerId', 'name email phone')
        .populate('equipmentId', 'name dailyRate category imageUrl equipmentCode securityDeposit');
      if (byId) return res.status(200).json(byId);
    }

    const booking = await Booking.findOne({ bookingId: searchId })
      .populate('customerId', 'name email phone')
      .populate('equipmentId', 'name dailyRate category imageUrl equipmentCode securityDeposit');

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found. Please check your ID.' });
    }

    res.status(200).json(booking);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== GET DASHBOARD STATS =====

// Aggregated dashboard metrics: counts for active rentals, pending
// approvals and overdue returns, plus revenue computed as totalFee minus
// the security deposit (deposit is refundable, so it is excluded).
const getDashboardStats = async (req, res) => {
  try {
    const [activeRentals, pendingApprovals] = await Promise.all([
      Booking.countDocuments({ status: 'Active' }),
      Booking.countDocuments({ status: 'Pending' }),
    ]);

    const today = new Date();
    const overdueReturns = await Booking.countDocuments({
      status: 'Active',
      endDate: { $lt: today },
    });

    const revenueData = await Booking.aggregate([
      { $match: { status: { $in: ['Active', 'Completed'] } } },
      {
        $group: {
          _id: null,
          total: {
            $sum: {
              $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
            },
          },
        },
      },
    ]);

    const totalRevenue = revenueData.length > 0 ? revenueData[0].total : 0;

    res.status(200).json({ activeRentals, pendingApprovals, overdueReturns, totalRevenue });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== GET UPCOMING RETURNS =====

// Next five active rentals sorted by end date, for the admin return queue.
const getUpcomingReturns = async (req, res) => {
  try {
    const upcomingReturns = await Booking.find({
      status: 'Active',
      endDate: { $gte: new Date() },
    })
      .sort({ endDate: 1 })
      .limit(5)
      .populate('customerId', 'name phone')
      .populate('equipmentId', 'name equipmentCode');

    res.status(200).json(upcomingReturns);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== GET CHART DATA =====

// Feeds the analytics charts: revenue by equipment category, monthly revenue,
// status counts (Active, Completed, Pending), top rented equipment, and month-over-month growth.
const getChartData = async (req, res) => {
  try {
    const [revenueByCategory, monthlyRevenue, statusAgg, topRented] = await Promise.all([
      Booking.aggregate([
        { $match: { status: { $in: ['Active', 'Completed'] } } },
        {
          $lookup: {
            from: 'equipment',
            localField: 'equipmentId',
            foreignField: '_id',
            as: 'equipmentInfo',
          },
        },
        { $unwind: '$equipmentInfo' },
        {
          $group: {
            _id: '$equipmentInfo.category',
            revenue: {
              $sum: {
                $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
              },
            },
            count: { $sum: 1 },
          },
        },
        { $project: { name: '$_id', value: '$revenue', count: 1, _id: 0 } },
      ]),

      Booking.aggregate([
        { $match: { status: { $in: ['Active', 'Completed'] } } },
        {
          $group: {
            _id: { $month: '$createdAt' },
            revenue: {
              $sum: {
                $subtract: ['$totalFee', { $ifNull: ['$securityDeposit', 0] }],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        { $project: { month: '$_id', revenue: 1, _id: 0 } },
      ]),

      Booking.aggregate([
        {
          $group: {
            _id: '$status',
            count: { $sum: 1 },
          },
        },
      ]),

      Booking.aggregate([
        { $match: { status: { $in: ['Approved', 'Active', 'Completed'] } } },
        {
          $group: {
            _id: '$equipmentId',
            rentals: { $sum: 1 },
          },
        },
        { $sort: { rentals: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: 'equipment',
            localField: '_id',
            foreignField: '_id',
            as: 'equipmentInfo',
          },
        },
        { $unwind: '$equipmentInfo' },
        {
          $project: {
            _id: 0,
            name: '$equipmentInfo.name',
            rate: '$equipmentInfo.dailyRate',
            rentals: 1,
          },
        },
      ]),
    ]);

    const statusCounts = { Active: 0, Completed: 0, Pending: 0, Approved: 0, Rejected: 0 };
    statusAgg.forEach((item) => {
      if (item._id) {
        statusCounts[item._id] = item.count;
      }
    });

    let growth = null;
    if (monthlyRevenue.length >= 2) {
      const prev = monthlyRevenue[monthlyRevenue.length - 2].revenue || 0;
      const curr = monthlyRevenue[monthlyRevenue.length - 1].revenue || 0;
      if (prev > 0) {
        growth = Math.round(((curr - prev) / prev) * 100);
      }
    }

    res.status(200).json({
      revenueByCategory,
      monthlyRevenue,
      statusCounts,
      topRented,
      growth,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== SEARCH BOOKING FOR CHECK-IN =====

// Admin search for active/approved bookings by booking ID fragment or
// customer phone. Regex input is escaped to prevent ReDoS/injection.
const searchBookingForCheckIn = async (req, res) => {
  try {
    const { query } = req.query;

    if (!query) {
      return res.status(400).json({ message: 'Search query is required' });
    }

    const users = await User.find({ phone: { $regex: query, $options: 'i' } });
    const userIds = users.map((u) => u._id);

    const bookings = await Booking.find({
      status: { $in: ['Active', 'Approved'] },
      $or: [
        { bookingId: { $regex: query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' } },
        { customerId: { $in: userIds } },
      ],
    })
      .populate('customerId', 'name phone nic email')
      .populate('equipmentId', 'name dailyRate equipmentCode');

    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== GET MY BOOKINGS =====

// Returns the signed-in customer's own bookings, newest first.
const getMyBookings = async (req, res) => {
  try {
    const bookings = await Booking.find({ customerId: req.user._id })
      .sort({ createdAt: -1 })
      .populate(
        'equipmentId',
        'name dailyRate category imageUrl equipmentCode securityDeposit'
      );

    res.status(200).json(bookings);
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== CANCEL BOOKING (CUSTOMER, PENDING ONLY) =====

// Lets a customer cancel their own booking while it is still Pending.
// Owner check prevents cancelling other users' bookings; the transition
// rules block cancellation once the booking has progressed further.
const cancelBooking = async (req, res) => {
  try {
    const bookingId = req.params.id;

    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      return res.status(400).json({ message: 'Invalid Booking ID format' });
    }

    const booking = await Booking.findById(bookingId)
      .populate('customerId', 'name phone')
      .populate('equipmentId', 'name');

    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const requestUserId = req.user._id || req.user.id;
    const bookingCustId = booking.customerId?._id || booking.customerId;
    if (String(bookingCustId) !== String(requestUserId)) {
      return res.status(403).json({ message: 'You can only cancel your own bookings.' });
    }

    if (booking.status !== 'Pending') {
      return res.status(409).json({
        message: `Booking is already '${booking.status}' and cannot be cancelled. Only Pending requests can be cancelled.`,
      });
    }

    booking.status = 'Cancelled';
    booking.cancelledAt = new Date();
    await booking.save();

    await safeCreateNotification({
      user: bookingCustId,
      targetRole: 'customer',
      type: 'system',
      title: 'Booking Cancelled ❌',
      message: `Your booking ${booking.bookingId} has been cancelled successfully. The selected dates have been released. You can book again anytime.`,
      bookingId: booking._id,
    });

    await Promise.all([
      notifyAdmin({
        type: 'booking_cancelled',
        title: 'Booking Cancelled by Customer',
        message: `${booking.customerId?.name || 'A customer'} cancelled booking ${booking.bookingId}. The dates are now free.`,
        bookingId: booking._id,
      }),
      emailProprietor('booking_cancelled', {
        businessName: BUSINESS_NAME_SHORT,
        customerName: booking.customerId?.name || 'A customer',
        customerPhone: booking.customerId?.phone || '',
        equipmentName: booking.equipmentId?.name || 'Equipment',
        bookingId: booking.bookingId,
        website: BUSINESS_WEBSITE,
      }),
    ]);

    res.status(200).json({
      message: 'Booking cancelled successfully',
      data: {
        bookingId: booking.bookingId,
        status: booking.status,
        cancelledAt: booking.cancelledAt,
      },
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: error.message });
  }
};

// ===== EXPORTS =====

module.exports = {
  checkAvailability,
  createBooking,
  getBookings,
  updateBookingStatus,
  generatePdfContract,
  checkInBooking,
  trackBooking,
  getDashboardStats,
  getUpcomingReturns,
  getChartData,
  searchBookingForCheckIn,
  getMyBookings,
  cancelBooking,
};