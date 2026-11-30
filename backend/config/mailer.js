const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_APP_PASS,
  },
});

/* ------------------------------------------------------------------
   LOGO STRATEGY:
   ✅ FIX EKA: cid attachment eka Gmail inbox list eke "attachment chip"
      ekak widiha pennanawa (contentDisposition:inline wenuwatawath).
      Ekka nithuruma fix eka — logo eka PUBLIC URL ekak widiha host
      karala (deployed site eken) <img src="https://..."> widihatama
      dala toganna. Email ekaka attachment nathi wela inbox list eka
      kocis hari. (.env ekata: EMAIL_LOGO_URL=https://yourdomain.com/logo.png)
------------------------------------------------------------------- */
const getLogoHtml = () => {
  const logoUrl = process.env.EMAIL_LOGO_URL;
  if (!logoUrl) return ''; // URL nathnam text-only header ekak

  return `
    <td width="56" valign="middle" style="padding-right:14px;">
      <img src="${logoUrl}" alt="T.P. Sound Logo" width="48"
           style="width:48px;height:auto;display:block;border:0;">
    </td>`;
};

const buildOtpEmail = (fullName, otp, hasLogo) => `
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

        <!-- ── Header ── -->
        <tr>
          <td style="padding:28px 28px 20px 28px;
                     border-bottom:1px solid #2c2c2c;">
            <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
              <tr>
                ${hasLogo ? getLogoHtml() : ''}
                <td valign="middle">
                  <div style="font-size:20px;font-weight:700;color:#43B062;
                              letter-spacing:0.5px;line-height:1.2;">
                    TP Sound &amp;
                  </div>
                  <div style="font-size:11px;font-weight:500;color:#9ca3af;
                              letter-spacing:3px;margin-top:3px;">
                    MUSICAL GEAR RENTALS
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- ── Body ── -->
        <tr>
          <td style="padding:36px 40px;">
            <p style="margin:0 0 8px 0;font-size:17px;font-weight:600;color:#ffffff;">
              Hi ${fullName},
            </p>
            <p style="margin:0 0 28px 0;font-size:14px;color:#9ca3af;line-height:1.6;">
              Use the verification code below to activate your account.
              It expires in <span style="color:#43B062;font-weight:600;">10 minutes</span>.
            </p>

            <!-- ── OTP Block ── -->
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
              If you didn't request this, you can safely ignore this email.
            </p>
          </td>
        </tr>

        <!-- ── Footer ── -->
        <tr>
          <td align="center"
              style="padding:20px 24px;background-color:#181818;
                     border-top:1px solid #2c2c2c;">
            <div style="font-size:11px;color:#6b7280;line-height:1.6;">
              © 2026 T.P. Sound &amp; Musical Gear Rentals<br>
              Kuruwita, Sri Lanka
            </div>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
`;

const sendOtpEmail = async (email, otp, fullName) => {
  await transporter.sendMail({
    from: `"T.P. Sound & Musical Gear Rentals" <${process.env.EMAIL_USER}>`,
    to: email,
    subject: 'Verify Your Account — T.P. Sound & Musical Gear Rentals',
    html: buildOtpEmail(fullName, otp, !!process.env.EMAIL_LOGO_URL),
    // ❌ attachments — MAIL EKE IN (Gmail chip eka pennanna berai)
  });
};

module.exports = sendOtpEmail;