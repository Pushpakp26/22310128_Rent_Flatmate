import nodemailer from 'nodemailer';

let transporter = null;

// Initialize mail transporter
async function initTransporter() {
  if (transporter) return transporter;

  const host = process.env.SMTP_HOST;
  const port = process.env.SMTP_PORT || 587;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (host && user && pass) {
    console.log(`[Email] Configuring SMTP server: ${host}:${port}`);
    transporter = nodemailer.createTransport({
      host,
      port: parseInt(port),
      secure: port == 465, // true for 465, false for other ports
      auth: { user, pass }
    });
  } else {
    console.log('[Email] No SMTP credentials provided. Creating Ethereal Test Account...');
    try {
      const testAccount = await nodemailer.createTestAccount();
      console.log(`[Email] Ethereal Test Account Created!`);
      console.log(`[Email] User: ${testAccount.user}`);
      console.log(`[Email] Pass: ${testAccount.pass}`);
      
      transporter = nodemailer.createTransport({
        host: testAccount.smtp.host,
        port: testAccount.smtp.port,
        secure: testAccount.smtp.secure,
        auth: {
          user: testAccount.user,
          pass: testAccount.pass
        }
      });
    } catch (err) {
      console.error('[Email] Failed to create Ethereal Test Account. Email sending will be logged to console only.', err);
      transporter = {
        sendMail: async (mailOptions) => {
          console.log('\n--- EMAIL NOTIFICATION LOG ---');
          console.log(`To: ${mailOptions.to}`);
          console.log(`Subject: ${mailOptions.subject}`);
          console.log(`Body:\n${mailOptions.text || mailOptions.html}`);
          console.log('-------------------------------\n');
          return { messageId: 'console-mock-id' };
        }
      };
    }
  }

  return transporter;
}

export async function sendEmail({ to, subject, text, html }) {
  try {
    const activeTransporter = await initTransporter();
    const mailOptions = {
      from: process.env.SMTP_FROM || '"RoomRenting Platform" <noreply@roomrenting.com>',
      to,
      subject,
      text,
      html
    };

    const info = await activeTransporter.sendMail(mailOptions);
    console.log(`[Email] Sent: ${info.messageId}`);
    
    // If it's an Ethereal email, get the preview URL
    const previewUrl = nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log(`[Email] Preview URL: ${previewUrl}`);
      return { success: true, previewUrl, messageId: info.messageId };
    }
    
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[Email] Error sending email:', error);
    return { success: false, error: error.message };
  }
}
