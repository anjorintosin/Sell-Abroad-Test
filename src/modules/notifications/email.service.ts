import nodemailer, { Transporter } from 'nodemailer';
import env from '@config/env';
import logger from '@shared/utils/logger';

class EmailService {
  private transporter: Transporter | null = null;

  constructor() {
    if (env.smtp.auth.user && env.smtp.auth.pass) {
      const config: any = {
        host: env.smtp.host,
        port: env.smtp.port,
        secure: env.smtp.secure,
        auth: {
          user: env.smtp.auth.user,
          pass: env.smtp.auth.pass,
        },
      };

      if (!env.smtp.secure && env.smtp.port === 587) {
        config.requireTLS = true;
      }

      this.transporter = nodemailer.createTransport(config);
    } else {
      logger.warn('[EMAIL] smtp_credentials_missing', {
        message: 'SMTP credentials not configured',
      });
    }
  }

  async sendEmail(
    to: string | string[],
    subject: string,
    htmlBody: string,
    textBody?: string
  ): Promise<boolean> {
    try {
      if (!this.transporter) {
        logger.warn('[EMAIL] smtp_not_configured', {
          message: 'SMTP not configured, email sending skipped',
        });
        return false;
      }

      const isVerified = await this.verifyConnection();
      if (!isVerified) {
        logger.error('[EMAIL] smtp_connection_failed', {
          message: 'SMTP connection verification failed, email not sent',
        });
        return false;
      }

      if (env.node_env === 'development') {
        logger.info('[EMAIL] dev_mode_skipped', {
          to: Array.isArray(to) ? to.join(', ') : to,
          subject,
        });
        return true;
      }

      const recipients = Array.isArray(to) ? to : [to];

      const mailOptions = {
        from: `"${env.smtp.from.name}" <${env.smtp.from.email}>`,
        to: recipients.join(', '),
        subject,
        html: htmlBody,
        text: textBody || this.htmlToText(htmlBody),
      };

      const info = await this.transporter.sendMail(mailOptions);

      logger.info('[EMAIL] sent_successfully', {
        messageId: info.messageId,
        recipients: recipients.join(', '),
        subject,
      });

      return true;
    } catch (error: any) {
      logger.error('[EMAIL] send_error', {
        error: error.message,
        stack: error.stack,
        recipients: Array.isArray(to) ? to.join(', ') : to,
        subject,
      });
      return false;
    }
  }

  private htmlToText(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .trim();
  }

  async verifyConnection(): Promise<boolean> {
    if (!this.transporter) {
      return false;
    }

    try {
      await this.transporter.verify();
      return true;
    } catch (error: any) {
      logger.error('[EMAIL] smtp_connection_failed', {
        error: error.message,
      });
      return false;
    }
  }
}

export default new EmailService();
