const nodemailer = require('nodemailer');

// Configure email transport
const transporter = nodemailer.createTransport({
    service: process.env.EMAIL_SERVICE || 'gmail',
    auth: {
        user: process.env.EMAIL_USER || '',
        pass: process.env.EMAIL_PASSWORD || '',
    },
});

const sendInvoiceEmail = async (customerEmail, billNumber, pdfBuffer, pharmacyName) => {
    try {
        if (!process.env.EMAIL_USER) {
            console.log('Email service not configured. Set EMAIL_USER and EMAIL_PASSWORD in .env');
            return { success: false, message: 'Email service not configured' };
        }

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: customerEmail,
            subject: `Invoice ${billNumber} - ${pharmacyName}`,
            html: `
        <h2>Thank you for your purchase!</h2>
        <p>Dear Customer,</p>
        <p>Please find your invoice (${billNumber}) attached below.</p>
        <p>Best Regards,<br/>${pharmacyName}</p>
      `,
            attachments: [
                {
                    filename: `Invoice_${billNumber}.pdf`,
                    content: pdfBuffer,
                    contentType: 'application/pdf',
                },
            ],
        };

        const info = await transporter.sendMail(mailOptions);
        console.log('Email sent:', info.response);
        return { success: true, message: 'Invoice sent to email' };
    } catch (error) {
        console.error('Email service error:', error.message);
        return { success: false, message: error.message };
    }
};

const sendNotificationEmail = async (email, subject, message) => {
    try {
        if (!process.env.EMAIL_USER) {
            return { success: false, message: 'Email service not configured' };
        }

        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: subject,
            html: message,
        };

        await transporter.sendMail(mailOptions);
        return { success: true };
    } catch (error) {
        console.error('Error sending email:', error.message);
        return { success: false, message: error.message };
    }
};

const sendPasswordResetEmail = async ({
    email,
    name,
    resetUrl,
    resetCode,
    pharmacyName = 'Pharmacy POS',
    expiresMinutes = 15,
}) => {
    try {
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
            return { success: false, message: 'Email service not configured' };
        }

        const safeName = String(name || 'Team Member');
        const mailOptions = {
            from: process.env.EMAIL_USER,
            to: email,
            subject: `Password Reset - ${pharmacyName}`,
            html: `
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #0f172a;">
          <h2 style="color: #0f766e; margin-bottom: 8px;">${pharmacyName}</h2>
          <p>Hi ${safeName},</p>
          <p>We received a request to reset your pharmacy workspace password. Use the 6-digit verification code below or click the reset button:</p>
          <div style="background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 8px; padding: 14px; text-align: center; margin: 16px 0;">
            <span style="font-size: 24px; font-weight: bold; letter-spacing: 6px; color: #0f766e; font-family: monospace;">${resetCode}</span>
          </div>
          <p style="text-align: center; margin: 18px 0;">
            <a href="${resetUrl}" style="display: inline-block; background: #0f766e; color: #ffffff; text-decoration: none; padding: 10px 20px; border-radius: 8px; font-weight: bold;">Reset Password</a>
          </p>
          <p style="font-size: 12px; color: #64748b;">This code and link will expire in ${expiresMinutes} minutes. If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
        };

        await transporter.sendMail(mailOptions);
        return { success: true };
    } catch (error) {
        console.error('Error sending password reset email:', error.message);
        return { success: false, message: error.message };
    }
};

module.exports = {
    sendInvoiceEmail,
    sendNotificationEmail,
    sendPasswordResetEmail,
};
