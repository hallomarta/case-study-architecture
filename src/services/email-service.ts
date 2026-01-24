import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { injectable } from 'inversify';
import type { Transporter } from 'nodemailer';
import nodemailer from 'nodemailer';
import { logger } from '../lib/logger';

// ESM-compatible __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

export interface EmailService {
    sendPasswordResetEmail(email: string, token: string): Promise<void>;
}

/**
 * Renders a template by replacing {{variable}} placeholders with values.
 */
function renderTemplate(
    template: string,
    variables: Record<string, string>
): string {
    return Object.entries(variables).reduce(
        (result, [key, value]) =>
            result.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value),
        template
    );
}

/**
 * Loads an email template from the templates/emails directory.
 */
function loadTemplate(templateName: string, format: 'html' | 'txt'): string {
    const templatePath = join(
        __dirname,
        '..',
        'templates',
        'emails',
        `${templateName}.${format}`
    );
    return readFileSync(templatePath, 'utf-8');
}

@injectable()
export class EmailServiceImpl implements EmailService {
    private transporter: Transporter;
    private readonly fromAddress: string;
    private readonly appUrl: string;

    // Cache templates to avoid reading files on every email
    private readonly templates: Map<string, string> = new Map();

    constructor() {
        this.fromAddress = process.env.SMTP_FROM || 'noreply@example.com';
        this.appUrl = process.env.APP_URL || 'http://localhost:9000';

        this.transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST || 'localhost',
            port: parseInt(process.env.SMTP_PORT || '1025', 10),
            secure: false, // Mailhog doesn't use TLS
        });

        // Pre-load templates
        this.loadTemplates();
    }

    private loadTemplates(): void {
        try {
            this.templates.set(
                'password-reset.html',
                loadTemplate('password-reset', 'html')
            );
            this.templates.set(
                'password-reset.txt',
                loadTemplate('password-reset', 'txt')
            );
            logger.debug('Email templates loaded');
        } catch (error) {
            logger.error({ error }, 'Failed to load email templates');
        }
    }

    private getTemplate(name: string): string {
        const template = this.templates.get(name);
        if (!template) {
            throw new Error(`Template not found: ${name}`);
        }
        return template;
    }

    async sendPasswordResetEmail(email: string, token: string): Promise<void> {
        const resetUrl = `${this.appUrl}/reset-password?token=${token}`;
        const variables = { resetUrl };

        const mailOptions = {
            from: this.fromAddress,
            to: email,
            subject: 'Password Reset Request',
            text: renderTemplate(
                this.getTemplate('password-reset.txt'),
                variables
            ),
            html: renderTemplate(
                this.getTemplate('password-reset.html'),
                variables
            ),
        };

        try {
            const info = await this.transporter.sendMail(mailOptions);
            logger.info(
                { messageId: info.messageId, to: email },
                'Password reset email sent'
            );
        } catch (error) {
            logger.error(
                { error, to: email },
                'Failed to send password reset email'
            );
            throw error;
        }
    }
}
