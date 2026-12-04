// Email notification module for T.P. Sound.
// Builds dark-theme responsive HTML emails (shared shell + per-purpose
// content) and sends them via Gmail SMTP. Covers OTP verification,
// password reset, customer booking status updates, and proprietor
// admin alerts for new/cancelled bookings and check-in settlements.

const nodemailer = require('nodemailer');
const https = require('https');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASS,
  },
  connectionTimeout: 3000,
  greetingTimeout: 3000,
  socketTimeout: 3000,
});

const dispatchEmail = ({ to, senderName, subject, html }) => {
  if (process.env.BREVO_API_KEY) {
    return new Promise((resolve, reject) => {
      const payload = JSON.stringify({
        sender: { name: senderName, email: process.env.EMAIL_USER },
        to: [{ email: to }],
        subject,
        htmlContent: html,
      });

      const req = https.request(
        {
          hostname: 'api' + '.brevo.com',
          path: '/v3/smtp/email',
          method: 'POST',
          family: 4,
          headers: {
            'accept': 'application/json',
            'api-key': process.env.BREVO_API_KEY,
            'content-type': 'application/json',
            'content-length': Buffer.byteLength(payload),
          },
        },
        (res) => {
          let body = '';
          res.on('data', (chunk) => (body += chunk));
          res.on('end', () => {
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve();
            } else {
              reject(new Error(`Brevo API error (${res.statusCode}): ${body}`));
            }
          });
        }
      );

      req.on('error', reject);
      req.write(payload);
      req.end();
    });
  }

  return transporter.sendMail({
    from: `"${senderName}" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    html,
  });
};

/* ===== LOGO STRATEGY (PUBLIC URL FROM .env → EMAIL_LOGO_URL) ===== */
const getLogoHtml = () => {
  const logoUrl = process.env.EMAIL_LOGO_URL;
  if (!logoUrl) return '';
  return `
    <td width="56" valign="middle" style="padding-right:14px;">
      <img src="${logoUrl}" alt="T.P. Sound Logo" width="48"
           style="width:48px;height:auto;display:block;border:0;">
    </td>`;
};

/* ===== EMAIL HEADER =====
   Brand block matching the app theme: line 1 is "TP Sound &" in the
   neon green accent, line 2 is the sub-brand in spaced gray caps.
   When EMAIL_LOGO_URL is set, the logo sits left of the brand text. */
const buildEmailHeader = (hasLogo) => `
  <tr>
    <td style="padding:28px 24px 20px 24px;
               border-bottom:1px solid #2c2c2c;">
      <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
        <tr>
          ${hasLogo ? getLogoHtml() : ''}
          <td valign="middle">
            <div style="font-size:18px;font-weight:700;color:#43B062;
                        line-height:1.3;letter-spacing:0.3px;">
              TP Sound &amp;
            </div>
            <div style="font-size:11px;font-weight:500;color:#9ca3af;
                        letter-spacing:3px;margin-top:4px;">
              MUSICAL GEAR RENTALS
            </div>
          </td>
        </tr>
      </table>
    </td>
  </tr>`;

const buildEmailFooter = () => `
  <tr>
    <td align="center"
        style="padding:20px 24px;background-color:#181818;
               border-top:1px solid #2c2c2c;">
      <div style="font-size:11px;color:#6b7280;line-height:1.6;">
        © 2026 T.P. Sound &amp; Musical Gear Rentals<br>
        Kuruwita, Sri Lanka
      </div>
    </td>
  </tr>`;

/* ===== EMAIL SHELL =====
   Wraps inner content rows in the shared dark card layout
   (header → body → footer) so every email looks consistent.
   hasLogo is threaded through so per-email logo presence matches
   the environment config at send time. */
const buildEmailShell = (innerContent, hasLogo) => `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background-color:#131313;
             font-family:'Segoe UI',Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
         style="background-color:#131313;padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="max-width:480px;background-color:#1E1E1E;
                    border:1px solid #2c2c2c;border-radius:16px;
                    overflow:hidden;">
        ${buildEmailHeader(hasLogo)}
        ${innerContent}
        ${buildEmailFooter()}
      </table>
    </td></tr>
  </table>
</body>
</html>
`;

/* ===== OTP EMAILS (register | reset) ===== */
const getPurposeCopy = (purpose) => {
  if (purpose === 'reset') {
    return {
      heading: 'Password Reset Request',
      body: `We received a request to reset the password for your account.
             Use the code below to continue.
             It expires in <span style="color:#43B062;font-weight:600;">10 minutes</span>.`,
      subject: 'Reset Your Password — T.P. Sound & Musical Gear Rentals',
    };
  }
  return {
    heading: 'Verify Your Account',
    body: `Use the verification code below to activate your account.
           It expires in <span style="color:#43B062;font-weight:600;">10 minutes</span>.`,
    subject: 'Verify Your Account — T.P. Sound & Musical Gear Rentals',
  };
};

const buildOtpEmail = (fullName, otp, purpose, hasLogo) => {
  const copy = getPurposeCopy(purpose);
  const inner = `
    <tr>
      <td style="padding:36px 40px;">
        <p style="margin:0 0 8px 0;font-size:17px;font-weight:600;color:#ffffff;">
          Hi ${fullName},
        </p>
        <p style="margin:0 0 8px 0;font-size:15px;font-weight:600;color:#43B062;">
          ${copy.heading}
        </p>
        <p style="margin:0 0 28px 0;font-size:14px;color:#9ca3af;line-height:1.6;">
          ${copy.body}
        </p>
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td align="center"
                style="background-color:#131313;border:1px solid #43B062;
                       border-radius:12px;padding:24px 16px;">
              <div style="font-size:38px;font-weight:700;color:#43B062;
                          letter-spacing:12px;">
                ${otp}
              </div>
            </td>
          </tr>
        </table>
        <p style="margin:28px 0 0 0;font-size:12px;color:#6b7280;
                  line-height:1.6;text-align:center;">
          Never share this code with anyone.<br>
          If you didn't request this, you can safely ignore this email
          ${purpose === 'reset' ? '— your password will stay unchanged.' : '.'}
        </p>
      </td>
    </tr>`;
  return buildEmailShell(inner, hasLogo);
};

/* ===== BOOKING STATUS EMAILS (CUSTOMER) =====
   Composes the heading, body, optional warning banner and subject line
   for each booking lifecycle event: Approved, Rejected, Active,
   Completed. Completed is special — check-in may pass settlement
   details and a penalty banner, which fall back to generic copy. */
const getBookingStatusCopy = (status, bookingId, equipmentName, extra = {}) => {
  const equipment = equipmentName || 'your equipment';

  switch (status) {
    case 'Approved':
      return {
        heading: 'Booking Approved! 🎉',
        body: `Great news! Your booking <span style="color:#43B062;font-weight:600;">${bookingId}</span>
               for <strong style="color:#ffffff;">${equipment}</strong> has been approved.
               Please visit our shop to collect your gear and complete the check-out.`,
        subject: `Booking Approved — ${bookingId} | T.P. Sound & Musical Gear Rentals`,
      };

    case 'Rejected':
      return {
        heading: 'Booking Rejected',
        body: `Unfortunately, your booking <span style="color:#43B062;font-weight:600;">${bookingId}</span>
               for <strong style="color:#ffffff;">${equipment}</strong> was not approved.
               ${extra.reason ? `Reason: ${extra.reason}.` : ''}
               Please contact us if you have any questions.`,
        subject: `Booking Rejected — ${bookingId} | T.P. Sound & Musical Gear Rentals`,
      };

    case 'Active':
      return {
        heading: 'Gear Checked Out 🎸',
        body: `Your rental <span style="color:#43B062;font-weight:600;">${bookingId}</span>
               is now <strong style="color:#ffffff;">Active</strong>.
               Enjoy the gear and please return it on or before the agreed end date.`,
        subject: `Gear Checked Out — ${bookingId} | T.P. Sound & Musical Gear Rentals`,
      };

    case 'Completed': {
      const hasPenalty = extra.hasPenalty === true;
      return {
        heading: extra.heading || 'Rental Completed ✅',
        body: extra.reason
          ? `<strong style="color:#ffffff;">${equipment}</strong> — ${extra.reason}`
          : `Your booking <span style="color:#43B062;font-weight:600;">${bookingId}</span>
             has been completed successfully.
             ${extra.settlement ? extra.settlement : 'Thank you for choosing T.P. Sound & Musical Gear Rentals!'}`,
        banner: hasPenalty && extra.bannerText ? extra.bannerText : null,
        subject: hasPenalty
          ? `Return Processed (Penalties Applied) — ${bookingId} | T.P. Sound & Musical Gear Rentals`
          : `Rental Completed — ${bookingId} | T.P. Sound & Musical Gear Rentals`,
      };
    }

    default:
      return {
        heading: 'Booking Update',
        body: `Your booking <span style="color:#43B062;font-weight:600;">${bookingId}</span>
               has been updated. Status: <strong style="color:#ffffff;">${status}</strong>.`,
        subject: `Booking Update — ${bookingId} | T.P. Sound & Musical Gear Rentals`,
      };
  }
};

const buildBookingStatusEmail = (fullName, statusCopy, hasLogo) => {
  const inner = `
    <tr>
      <td style="padding:36px 40px;">
        <p style="margin:0 0 8px 0;font-size:17px;font-weight:600;color:#ffffff;">
          Hi ${fullName},
        </p>
        <p style="margin:0 0 8px 0;font-size:15px;font-weight:600;color:#43B062;">
          ${statusCopy.heading}
        </p>
        <p style="margin:0 0 24px 0;font-size:14px;color:#9ca3af;line-height:1.6;">
          ${statusCopy.body}
        </p>

        ${statusCopy.banner ? `
        <p style="margin:0 0 20px 0;padding:12px 14px;font-size:12px;font-weight:600;
                  color:#f59e0b;background-color:rgba(245,158,11,0.08);
                  border:1px solid rgba(245,158,11,0.35);border-radius:10px;
                  text-align:center;">
          ${statusCopy.banner}
        </p>` : ''}

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td align="center"
                style="background-color:#131313;border:1px solid #43B062;
                       border-radius:12px;padding:20px 16px;">
              <div style="font-size:13px;font-weight:600;color:#43B062;
                          letter-spacing:1px;">
                Track your booking anytime using your Booking ID
              </div>
              <div style="font-size:12px;color:#6b7280;margin-top:8px;">
                Track My Booking → T.P. Sound &amp; Musical Gear Rentals Portal
              </div>
            </td>
          </tr>
        </table>

        <p style="margin:24px 0 0 0;font-size:12px;color:#6b7280;
                  line-height:1.6;text-align:center;">
          This is an automated notification from your Email Alerts setting.<br>
          You can manage this in your Account Settings.
        </p>
      </td>
    </tr>`;
  return buildEmailShell(inner, hasLogo);
};

/* ===== PROPRIETOR (ADMIN) ALERT EMAILS ===== */

// Admin alerts go to the dedicated proprietor inbox when configured,
// falling back to the sending Gmail account for small setups.
const getProprietorEmail = () =>
  process.env.PROPRIETOR_EMAIL || process.env.EMAIL_USER;

/* Chooses the copy (heading, body, highlight strip, subject) and the
   label/value rows rendered in the details table for each admin event:
   booking_submitted, booking_cancelled, and return_processed.
   For check-ins, settlements with deductions show a penalty warning,
   while clean returns highlight the full deposit refund. */
const getProprietorCopy = (purpose, data = {}) => {
  const {
    customerName = 'A customer',
    customerPhone = '',
    equipmentName = 'Equipment',
    bookingId = '',
    startDate = '',
    endDate = '',
    totalFee = 0,
    reason = '',
    settlementLines = [],
    hasPenalty = false,
    heading = '',
    adminCaption = '',
    netRefund = null,
    fullDeposit = null,
    deposit = null,
  } = data;

  const phoneRow = customerPhone
    ? `<tr>
         <td style="padding:6px 14px;color:#9ca3af;font-size:13px;">Phone</td>
         <td style="padding:6px 14px;text-align:right;color:#ffffff;font-size:13px;font-weight:600;">${customerPhone}</td>
       </tr>`
    : '';

  switch (purpose) {
    case 'booking_submitted':
      return {
        heading: 'New Booking Request 🛎️',
        body: `<strong style="color:#ffffff;">${customerName}</strong> has requested a rental.
               Review the request and Approve / Reject it from the Admin Dashboard.`,
        highlight: 'Action Required: Approve or Reject this request',
        subject: `New Booking Request — ${bookingId} | T.P. Sound Admin`,
        rows: [
          { label: 'Booking ID', value: bookingId },
          { label: 'Customer', value: customerName },
          { label: 'Equipment', value: equipmentName },
          { label: 'Rental Period', value: `${startDate} → ${endDate}` },
          { label: 'Advance Payable', value: `LKR ${totalFee.toLocaleString()}` },
        ],
      };

    case 'booking_cancelled':
      return {
        heading: 'Booking Cancelled ❌',
        body: `<strong style="color:#ffffff;">${customerName}</strong> cancelled booking
               <span style="color:#43B062;font-weight:600;">${bookingId}</span>.
               ${reason ? `Reason: <span style="color:#9ca3af;">${reason}.</span>` : ''}
               The selected dates are now free again.`,
        highlight: 'No action needed — dates released automatically',
        subject: `Booking Cancelled — ${bookingId} | T.P. Sound Admin`,
        rows: [
          { label: 'Booking ID', value: bookingId },
          { label: 'Customer', value: customerName },
          { label: 'Equipment', value: equipmentName },
        ],
      };

    case 'return_processed': {
      // Some controller versions push a "Net Refund" line into
      // settlementLines themselves. Filter it out here so the refund
      // row only ever comes from the netRefund field below, avoiding
      // a duplicate entry in the details table.
      const cleanedLines = settlementLines.filter(
        (l) => (l.label || '').toLowerCase() !== 'net refund'
      );

      const isPenalty = hasPenalty === true;

      return {
        heading: heading || (isPenalty ? 'Gear Returned — Penalties Applied ⚠️' : 'Gear Returned ✅'),
        body: isPenalty
          ? `<strong style="color:#ffffff;">${equipmentName}</strong> — ${adminCaption || 'was checked in with deductions. Confirm the settlement amount at the shop.'}`
          : `<strong style="color:#ffffff;">${equipmentName}</strong> — ${adminCaption || 'was returned in good condition. Full deposit is refundable.'}`,
        highlight: isPenalty
          ? 'Penalties applied — verify bill before refunding'
          : 'Clean return — full deposit refund',
        banner: isPenalty && data.bannerText ? data.bannerText : null,
        subject: isPenalty
          ? `Check-In (Penalties) — ${bookingId} | T.P. Sound Admin`
          : `Check-In — ${bookingId} | T.P. Sound Admin`,
        rows: [
          { label: 'Booking ID', value: bookingId },
          { label: 'Customer', value: customerName },
          { label: 'Equipment', value: equipmentName },
          ...(customerPhone
            ? [{ label: 'Phone', value: customerPhone }]
            : []),
          ...cleanedLines.map((l) => ({ label: l.label, value: l.value, accent: l.accent })),
          ...(netRefund !== null && netRefund !== undefined
            ? [{ label: 'Net Refund', value: `LKR ${Number(netRefund).toLocaleString()}` }]
            : []),
          ...(!isPenalty && fullDeposit
            ? [{ label: 'Full Deposit Refund', value: `LKR ${Number(fullDeposit).toLocaleString()}` }]
            : []),
        ],
      };
    }

    default:
      return {
        heading: 'System Alert',
        body: 'An event occurred in the booking system. Check the dashboard for details.',
        highlight: '',
        subject: 'System Alert | T.P. Sound Admin',
        rows: [],
      };
  }
};

const buildProprietorEmail = (copy, hasLogo) => {
  const detailRows = copy.rows.length
    ? copy.rows
      .map(
        (r) => `
        <tr>
          <td style="padding:6px 14px;color:#9ca3af;font-size:13px;white-space:nowrap;">${r.label}</td>
          <td style="padding:6px 14px;text-align:right;color:${r.accent ? '#43B062' : '#ffffff'};
                     font-size:13px;font-weight:600;">${r.value}</td>
        </tr>`
      )
      .join('')
    : '';

  const inner = `
    <tr>
      <td style="padding:32px 32px 8px 32px;">
        <p style="margin:0 0 8px 0;font-size:16px;font-weight:600;color:#43B062;">
          ${copy.heading}
        </p>
        <p style="margin:0 0 20px 0;font-size:14px;color:#9ca3af;line-height:1.6;">
          ${copy.body}
        </p>

        ${copy.banner ? `
        <p style="margin:0 0 20px 0;padding:12px 14px;font-size:12px;font-weight:600;
                  color:#f59e0b;background-color:rgba(245,158,11,0.08);
                  border:1px solid rgba(245,158,11,0.35);border-radius:10px;
                  text-align:center;">
          ${copy.banner}
        </p>` : ''}

        ${detailRows ? `
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
               style="background-color:#131313;border:1px solid #2c2c2c;
                      border-radius:12px;">
          ${detailRows}
        </table>` : ''}

        ${copy.highlight ? `
        <p style="margin:20px 0 0 0;padding:12px 14px;font-size:12px;font-weight:600;
                  color:#43B062;background-color:rgba(67,176,98,0.08);
                  border:1px solid rgba(67,176,98,0.35);border-radius:10px;
                  text-align:center;">
          ${copy.highlight}
        </p>` : ''}
      </td>
    </tr>`;

  return buildEmailShell(inner, hasLogo);
};


/* ===== SENDER HELPERS ===== */

const sendProprietorAlert = async (purpose, data = {}) => {
  try {
    const copy = getProprietorCopy(purpose, data);
    await dispatchEmail({
      to: getProprietorEmail(),
      senderName: 'T.P. Sound & Musical Gear Rentals — Admin Alerts',
      subject: copy.subject,
      html: buildProprietorEmail(copy, !!process.env.EMAIL_LOGO_URL),
    });
  } catch (err) {
    console.warn('[Mailer] Proprietor alert skipped:', err.message);
  }
};

const sendOtpEmail = async (email, otp, fullName, purpose = 'register') => {
  try {
    const copy = getPurposeCopy(purpose);
    await dispatchEmail({
      to: email,
      senderName: 'T.P. Sound & Musical Gear Rentals',
      subject: copy.subject,
      html: buildOtpEmail(fullName, otp, purpose, !!process.env.EMAIL_LOGO_URL),
    });
  } catch (err) {
    console.warn('[Mailer] OTP email skipped:', err.message);
  }
};

const sendBookingStatusEmail = async (
  email,
  fullName,
  status,
  bookingId,
  equipmentName,
  extra = {}
) => {
  try {
    const statusCopy = getBookingStatusCopy(status, bookingId, equipmentName, extra);
    await dispatchEmail({
      to: email,
      senderName: 'T.P. Sound & Musical Gear Rentals',
      subject: statusCopy.subject,
      html: buildBookingStatusEmail(fullName, statusCopy, !!process.env.EMAIL_LOGO_URL),
    });
  } catch (err) {
    console.warn('[Mailer] Booking status email skipped:', err.message);
  }
};

module.exports = sendOtpEmail;
module.exports.sendBookingStatusEmail = sendBookingStatusEmail;
module.exports.sendProprietorAlert = sendProprietorAlert;
