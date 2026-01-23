import { injectable } from 'inversify';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { logger } from '../lib/logger';

export interface EmailService {
    sendPasswordResetEmail(email: string, token: string): Promise<void>;
}

@injectable()
export class EmailServiceImpl implements EmailService {
    private transporter: Transporter;
    private readonly fromAddress: string;
    private readonly appUrl: string;

    constructor() {
        this.fromAddress = process.env.SMTP_FROM || 'noreply@example.com';
        this.appUrl = process.env.APP_URL || 'http://localhost:9000';

        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'localhost',
            port: parseInt(process.env.SMTP_PORT || '1025', 10),
            secure: false, // Mailhog doesn't use TLS
        });
    }

    async sendPasswordResetEmail(email: string, token: string): Promise<void> {
        const resetUrl = `${this.appUrl}/reset-password?token=${token}`;

        const mailOptions = {
            from: this.fromAddress,
            to: email,
            subject: 'Password Reset Request',
            text: `
You have requested to reset your password.

Click the following link to reset your password:
${resetUrl}

This link will expire in 1 hour.

If you did not request this, please ignore this email.
            `.trim(),
            html: `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Password Reset</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
    <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #2563eb;">Password Reset Request</h2>
        <p>You have requested to reset your password.</p>
        <p>Click the button below to reset your password:</p>
        <p style="text-align: center; margin: 30px 0;">
            <a href="${resetUrl}" 
               style="background-color: #2563eb; color: white; padding: 12px 24px; 
                      text-decoration: none; border-radius: 4px; display: inline-block;">
                Reset Password
            </a>
        </p>
        <p style="color: #666; font-size: 14px;">
            Or copy and paste this link into your browser:<br>
            <a href="${resetUrl}" style="color: #2563eb;">${resetUrl}</a>
        </p>
        <p style="color: #666; font-size: 14px;">
            This link will expire in 1 hour.
        </p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
        <p style="color: #999; font-size: 12px;">
            If you did not request this password reset, please ignore this email.
        </p>
    </div>
</body>
</html>
            `.trim(),
        };

        try {
            const info = await this.transporter.sendMail(mailOptions);
            logger.info(
                { messageId: info.messageId, to: email },
                'Password reset email sent'
            );
        } catch (error) {
            logger.error({ error, to: email }, 'Failed to send password reset email');
            throw error;
        }
    }
}
